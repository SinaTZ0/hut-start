package main

import (
	"context"
	"crypto/rand"
	"encoding/base32"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

/*===== Supervisor =====*/

type supervisor struct {
	cfg config
	// Held while a box is made or started, so the count of running boxes can't be passed by two calls at once.
	mu sync.Mutex
	// Boxes being made: the reaper leaves their database alone until their container exists.
	making sync.Map
	// The model key's runs the tripwire looks for (tripwire.go).
	keyWindows []string
	// Held while a request's code is checked and pushed (submit.go): one build at a time.
	submitting sync.Mutex
}

func newSupervisor(cfg config) *supervisor {
	return &supervisor{cfg: cfg, keyWindows: keyWindows(cfg.DeepSeekKey)}
}

/*===== Boxes =====*/
// A box is a container named `hut-box-<id>`, with the labels below. Its id and its preview's token are labels, its
// database's password and its bridge's secret are in its environment; Docker is the only record (README.md → The
// Rules).

const (
	boxLabel     = studioLabel + "=box"
	boxIDLabel   = "hut.studio.box"
	previewLabel = "hut.studio.preview"
	boxNameBase  = "hut-box-"
	idAlphabet   = "abcdefghijklmnopqrstuvwxyz0123456789"
	// The gateway's routes match exactly this shape (gateway/Caddyfile).
	idLength = 10
)

var idPattern = regexp.MustCompile(`^[a-z0-9]{10}$`)

func validID(id string) bool { return idPattern.MatchString(id) }

func boxName(id string) string { return boxNameBase + id }

/*------ The Preview's Token ------*/
// A box's preview is reached at `p-<token>.<preview domain>` and nowhere else (README.md → The Rules). The token is
// 128 random bits in lowercase base32, a valid DNS label; the box carries it as a label and as its network alias
// `p-<token>`, which is what the gateway proxies to.

var (
	tokenEncoding = base32.StdEncoding.WithPadding(base32.NoPadding)
	// The gateway's preview route matches exactly this shape (gateway/Caddyfile).
	tokenPattern = regexp.MustCompile(`^[a-z2-7]{26}$`)
)

func validToken(token string) bool { return tokenPattern.MatchString(token) }

func randomToken() string {
	bytes := make([]byte, 16)
	_, _ = rand.Read(bytes)
	return strings.ToLower(tokenEncoding.EncodeToString(bytes))
}

func previewAlias(token string) string { return "p-" + token }

// box is what the API tells about one box.
type box struct {
	ID        string     `json:"id"`
	State     string     `json:"state"`
	CreatedAt time.Time  `json:"createdAt"`
	StoppedAt *time.Time `json:"stoppedAt,omitempty"`
	// The site as the box runs it, at its token's host name, and the bridge's base address, both through the gateway.
	PreviewURL string `json:"previewUrl"`
	BridgeURL  string `json:"bridgeUrl"`
	// Sent as `x-bridge-secret` with every call to the bridge.
	BridgeSecret string `json:"bridgeSecret"`
	// The commit of `main` the box was made from (baseLabel); never sent.
	base string
	// The preview's token (previewLabel), which names its photos' folder (media.go); never sent but in PreviewURL.
	token string
}

// errNotFound is a box that doesn't exist; errTooMany is one more running box than MAX_RUNNING allows.
var (
	errNotFound = errors.New("no such box")
	errTooMany  = errors.New("too many boxes are running; stop one first")
)

/*------ Reading ------*/

// inspected is the part of `docker inspect` the supervisor reads.
type inspected struct {
	Created time.Time
	Config  struct {
		Labels map[string]string
		Env    []string
	}
	State struct {
		Running    bool
		Status     string
		FinishedAt time.Time
	}
}

// listBoxes reads every box from Docker.
func (s *supervisor) listBoxes(ctx context.Context) ([]box, error) {
	ids, err := docker(ctx, "ps", "-aq", "--no-trunc", "--filter", "label="+boxLabel)
	if err != nil {
		return nil, err
	}
	if ids == "" {
		return []box{}, nil
	}
	out, err := docker(ctx, append([]string{"inspect"}, strings.Fields(ids)...)...)
	if err != nil {
		return nil, err
	}
	var containers []inspected
	if err := json.Unmarshal([]byte(out), &containers); err != nil {
		return nil, err
	}
	boxes := make([]box, 0, len(containers))
	for _, c := range containers {
		if b, ok := s.boxFrom(c); ok {
			boxes = append(boxes, b)
		}
	}
	return boxes, nil
}

// getBox reads one box from Docker.
func (s *supervisor) getBox(ctx context.Context, id string) (box, error) {
	out, err := docker(ctx, "inspect", "--type", "container", boxName(id))
	if err != nil {
		return box{}, errNotFound
	}
	var containers []inspected
	if err := json.Unmarshal([]byte(out), &containers); err != nil || len(containers) != 1 {
		return box{}, fmt.Errorf("reading the box: %w", err)
	}
	b, ok := s.boxFrom(containers[0])
	if !ok {
		return box{}, errNotFound
	}
	return b, nil
}

func (s *supervisor) boxFrom(c inspected) (box, bool) {
	id := c.Config.Labels[boxIDLabel]
	if c.Config.Labels[studioLabel] != "box" || !validID(id) {
		return box{}, false
	}
	b := box{
		ID:           id,
		State:        "stopped",
		CreatedAt:    c.Created,
		PreviewURL:   s.previewURL(c.Config.Labels[previewLabel]),
		BridgeURL:    s.bridgeBase() + "/bridge/" + id,
		BridgeSecret: envValue(c.Config.Env, "BRIDGE_SECRET"),
		base:         c.Config.Labels[baseLabel],
		token:        c.Config.Labels[previewLabel],
	}
	switch {
	case c.State.Running:
		b.State = "running"
	case c.State.Status == "created":
		b.State = "starting"
	default:
		finished := c.State.FinishedAt
		b.StoppedAt = &finished
	}
	return b, true
}

// bridgeBase is where the app reaches the gateway's bridge routes: by the gateway's name on the app's network, or on
// the host's 127.0.0.1.
func (s *supervisor) bridgeBase() string {
	if s.cfg.AppNetwork != "" {
		return "http://" + gatewayContainer
	}
	return fmt.Sprintf("http://127.0.0.1:%d", s.cfg.GatewayPort)
}

// previewURL is the preview's address for a token: `PREVIEW_BASE_URL` with `p-<token>.` before its host. Empty for a
// box without a valid token, which the app shows as no preview.
func (s *supervisor) previewURL(token string) string {
	if !validToken(token) {
		return ""
	}
	return fmt.Sprintf("%s://%s.%s", s.cfg.PreviewBase.Scheme, previewAlias(token), s.cfg.PreviewBase.Host)
}

// previewToken reads the token from a preview's host name, `p-<token>.<preview domain>` exactly.
func (s *supervisor) previewToken(domain string) (string, bool) {
	label, ok := strings.CutSuffix(domain, "."+s.cfg.PreviewBase.Hostname())
	token, isPreview := strings.CutPrefix(label, "p-")
	return token, ok && isPreview && validToken(token)
}

// previewHostIsLive answers Caddy's `ask` before it gets a certificate for a host name (README.md → The API): only the
// exact name of a box that exists, running or stopped. Anything else, a deleted box's name included, is refused, so
// nobody can make Caddy ask Let's Encrypt for names of their own.
func (s *supervisor) previewHostIsLive(ctx context.Context, domain string) (bool, error) {
	token, ok := s.previewToken(domain)
	if !ok {
		return false, nil
	}
	out, err := docker(ctx, "ps", "-aq", "--filter", "label="+boxLabel, "--filter", "label="+previewLabel+"="+token)
	if err != nil {
		return false, err
	}
	return out != "", nil
}

func envValue(env []string, name string) string {
	for _, entry := range env {
		if value, ok := strings.CutPrefix(entry, name+"="); ok {
			return value
		}
	}
	return ""
}

// runningCount is how many boxes run now.
func (s *supervisor) runningCount(ctx context.Context) (int, error) {
	out, err := docker(ctx, "ps", "-q", "--filter", "label="+boxLabel)
	if err != nil {
		return 0, err
	}
	return len(strings.Fields(out)), nil
}

/*------ Making ------*/

// createBox makes a box: its database copied from the live one, its container, `main` copied in as a git bundle, then
// started. It returns once the container runs; the bridge then checks the code out and starts the dev server
// (`/health` says when the preview is ready). Anything made before a failure is removed.
func (s *supervisor) createBox(ctx context.Context) (box, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if running, err := s.runningCount(ctx); err != nil {
		return box{}, err
	} else if running >= s.cfg.MaxRunning {
		return box{}, errTooMany
	}
	if !exists(ctx, "image", s.cfg.BoxImage) {
		return box{}, fmt.Errorf("the box image %s isn't built: run tools/agent-supervisor/box/build.sh", s.cfg.BoxImage)
	}

	id, token := randomID(), randomToken()
	s.making.Store(id, true)
	defer s.making.Delete(id)
	started := time.Now()
	fail := func(step string, err error) (box, error) {
		slog.Error("making a box failed", "id", id, "step", step, "err", err)
		s.removeBox(context.WithoutCancel(ctx), id)
		return box{}, fmt.Errorf("%s: %w", step, err)
	}

	/*------ Database ------*/
	dbPassword, agentPassword := randomHex(24), randomHex(24)
	if err := s.createDatabase(ctx, id, dbPassword, agentPassword); err != nil {
		return fail("database", err)
	}

	/*------ Code ------*/
	// Packed before the container is made: the commit it holds is the box's base, kept as a label.
	codeDir, err := os.MkdirTemp("", "hut-box-")
	if err != nil {
		return fail("code", err)
	}
	defer os.RemoveAll(codeDir)
	bundle, base, err := s.bundleMain(ctx, codeDir)
	if err != nil {
		return fail("code", err)
	}

	/*------ Container ------*/
	secrets := map[string]string{
		"BRIDGE_SECRET": randomHex(24),
		"DATABASE_URL":  boxDatabaseURL(id, dbPassword),
		// The bridge gives the agent this one as its DATABASE_URL (agentWritableTables).
		"AGENT_DATABASE_URL": agentDatabaseURL(id, agentPassword),
		"BETTER_AUTH_SECRET": randomHex(32),
		"ALTCHA_HMAC_KEY":    randomHex(32),
	}
	if _, err := dockerWith(ctx, dockerRun{Args: s.boxCreateArgs(id, token, base), Env: secrets}); err != nil {
		return fail("container", err)
	}
	if _, err := docker(ctx, "cp", bundle, boxName(id)+":/work/code.bundle"); err != nil {
		return fail("code", err)
	}

	if _, err := docker(ctx, "start", boxName(id)); err != nil {
		return fail("start", err)
	}
	slog.Info("box made", "id", id, "took", time.Since(started).Round(time.Millisecond).String())
	return s.getBox(ctx, id)
}

// boxCreateArgs is `docker create` for a box (README.md → The Rules; the prototype's container settings). The
// secrets' values come from the CLI's environment.
func (s *supervisor) boxCreateArgs(id, token, base string) []string {
	args := []string{
		"create", "--name", boxName(id), "--hostname", "box",
		"--label", boxLabel, "--label", boxIDLabel + "=" + id, "--label", previewLabel + "=" + token,
		"--label", baseLabel + "=" + base,
		// The gateway reaches the preview by this name only: a host name without a box's token resolves to nothing.
		"--network", boxesNetwork, "--network-alias", previewAlias(token),
		"--restart", "no",
		"--cpus", s.cfg.BoxCPUs, "--memory", s.cfg.BoxMemory, "--pids-limit", itoa(s.cfg.BoxPids),
		// Only what start.sh needs to set the firewall (NET_ADMIN, NET_RAW) and switch to `box` (SETUID, SETGID,
		// SETPCAP to empty the bounding set). The bridge and the agent run with none.
		"--cap-drop", "ALL",
		"--cap-add", "NET_ADMIN", "--cap-add", "NET_RAW",
		"--cap-add", "SETUID", "--cap-add", "SETGID", "--cap-add", "SETPCAP",
		"--security-opt", "no-new-privileges",
		"-e", "BRIDGE_SECRET", "-e", "DATABASE_URL", "-e", "AGENT_DATABASE_URL", "-e", "BETTER_AUTH_SECRET",
		"-e", "ALTCHA_HMAC_KEY",
	}
	public := []string{
		"CHAT_ID=" + id,
		// The model key is a dummy: the gateway adds the real one.
		fmt.Sprintf("DEEPSEEK_BASE_URL=http://%s:8080/anthropic", gatewayContainer),
		"DEEPSEEK_API_KEY=box",
		"BOX_IDLE_MINUTES=" + itoa(s.cfg.IdleMinutes),
		/*------ The app's environment (src/env.server.ts) ------*/
		"NODE_ENV=development",
		"LOG_LEVEL=warn",
		"BETTER_AUTH_URL=" + s.previewURL(token),
		// Vite answers only host names it knows; `*.localhost` it does already, the server's preview domain it doesn't.
		"__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=" + previewAlias(token) + "." + s.cfg.PreviewBase.Hostname(),
		// No image store the box can write: its own uploads fail. Photos load from the preview's own `/media`, where
		// the gateway serves the request's photos (media.go) and sends the rest on to the live store.
		"S3_ENDPOINT=http://127.0.0.1:9",
		"S3_BUCKET_NAME=studio",
		"S3_ACCESS_KEY=none",
		"S3_SECRET_KEY=none",
		"MEDIA_PUBLIC_URL=" + s.previewURL(token) + "/media",
		// The home feed's crawler stays off: the box's articles are the copy's.
		"HOME_FEED_SYNC_MINUTES=0",
	}
	for _, entry := range public {
		args = append(args, "-e", entry)
	}
	return append(args, s.cfg.BoxImage)
}

// bundleMain packs `main` as a git bundle in dir, which the box checks out on first boot (it never sees the
// repository's remote), and returns the commit it holds: read from the bundle, so a `main` that moves meanwhile
// can't make the two differ.
func (s *supervisor) bundleMain(ctx context.Context, dir string) (bundle, base string, err error) {
	bundle = filepath.Join(dir, "code.bundle")
	if out, err := exec.CommandContext(ctx, "git", "-C", s.cfg.RepoDir, "bundle", "create", "-q", bundle, "main").CombinedOutput(); err != nil {
		return "", "", fmt.Errorf("git bundle: %s", strings.TrimSpace(string(out)))
	}
	heads, err := exec.CommandContext(ctx, "git", "-C", s.cfg.RepoDir, "bundle", "list-heads", bundle, "refs/heads/main").Output()
	if err != nil {
		return "", "", fmt.Errorf("git bundle list-heads: %w", err)
	}
	base, _, _ = strings.Cut(strings.TrimSpace(string(heads)), " ")
	if !shaPattern.MatchString(base) {
		return "", "", fmt.Errorf("the bundle's main is %q", base)
	}
	return bundle, base, nil
}

/*------ Starting and Stopping ------*/

// startBox starts a stopped box, as it was left.
func (s *supervisor) startBox(ctx context.Context, id string) (box, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	b, err := s.getBox(ctx, id)
	if err != nil {
		return box{}, err
	}
	if b.State == "running" {
		return b, nil
	}
	if running, err := s.runningCount(ctx); err != nil {
		return box{}, err
	} else if running >= s.cfg.MaxRunning {
		return box{}, errTooMany
	}
	if _, err := docker(ctx, "start", boxName(id)); err != nil {
		return box{}, err
	}
	return s.getBox(ctx, id)
}

// stopBox stops a box; its files stay in its container.
func (s *supervisor) stopBox(ctx context.Context, id string) (box, error) {
	if _, err := s.getBox(ctx, id); err != nil {
		return box{}, err
	}
	// The bridge closes dsh on SIGTERM so its session log is flushed; ten seconds is plenty.
	if _, err := docker(ctx, "stop", "-t", "10", boxName(id)); err != nil {
		return box{}, err
	}
	return s.getBox(ctx, id)
}

// removeBox deletes the box's container and its database. What's already gone is skipped.
func (s *supervisor) removeBox(ctx context.Context, id string) {
	if b, err := s.getBox(ctx, id); err == nil {
		defer s.removeMedia(b.token)
	}
	if _, err := docker(ctx, "rm", "-f", boxName(id)); err != nil && !strings.Contains(err.Error(), "No such container") {
		slog.Error("couldn't remove a box's container", "id", id, "err", err)
	}
	if err := s.dropDatabase(ctx, id); err != nil {
		slog.Error("couldn't drop a box's database", "id", id, "err", err)
	}
	slog.Info("box removed", "id", id)
}

/*===== Random Values =====*/

func randomID() string {
	bytes := make([]byte, idLength)
	_, _ = rand.Read(bytes)
	for i, b := range bytes {
		// 256 isn't a multiple of 36, so the first letters come up a little more often; fine for a name.
		bytes[i] = idAlphabet[int(b)%len(idAlphabet)]
	}
	return string(bytes)
}

func randomHex(n int) string {
	bytes := make([]byte, n)
	_, _ = rand.Read(bytes)
	return hex.EncodeToString(bytes)
}
