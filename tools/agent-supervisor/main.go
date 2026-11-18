// Command agent-supervisor makes and removes the studio's boxes: one container per chat, with a clone of the
// repository, a database of its own and the agent, behind limits. The app calls its small API; only it talks to Docker.
// See README.md.
package main

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"syscall"
	"time"
)

/*===== Configuration =====*/

type config struct {
	ListenAddr string
	// The bearer token the app sends with every call.
	Token string
	// The repository whose `main` a box's code is.
	RepoDir string
	// The supervisor's own files: the bare repository requests' branches are fetched into (changes.go).
	StateDir string
	// The model key, for the gateway only: it never enters a box.
	DeepSeekKey string
	// The live database, read once per box, and the Docker network its host is reached on.
	SourceDatabaseURL string
	SourceNetwork     string
	// The Docker network the app and the public Caddy are on, when they run in containers (a server's Compose stack).
	// The gateway joins it, so they reach the bridges and the previews by its name; empty when they run on the host,
	// which reaches the gateway on 127.0.0.1:GATEWAY_PORT.
	AppNetwork string
	// The studio's own Postgres superuser.
	StudioDBPassword string
	// Where the live site's photos are served, which a box's pages read as they are.
	MediaPublicURL string
	// Where a request's code is pushed (submit.go): CODE_REMOTE, or GitHub's address of GITHUB_REPO (`owner/name`),
	// whose API opens the PRs. The token stays here; a box never sees it. Without a remote, code can't be submitted.
	CodeRemote  string
	GitHubRepo  string
	GitHubToken string
	GitHubAPI   string
	// The name and address the studio's commits are made under: the agent's GitHub account.
	AuthorName  string
	AuthorEmail string

	BoxImage    string
	GatewayPort int
	// Where previews are reached: a box's is this with `p-<token>.` before the host (`PREVIEW_BASE_URL`).
	PreviewBase *url.URL
	MaxRunning  int
	BoxCPUs     string
	BoxMemory   string
	BoxPids     int
	// How long a box's bridge waits idle, with nobody reading its events, before it stops the box.
	IdleMinutes int
	// How long a stopped box is kept before it's deleted with its database.
	DeleteAfter time.Duration
}

var githubRepoPattern = regexp.MustCompile(`^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$`)

// loadConfig reads the environment. Every problem is collected, so one start shows all of them.
func loadConfig() (config, error) {
	var problems []error
	required := func(name string, minLength int) string {
		value := os.Getenv(name)
		if len(value) < minLength || value == "" {
			if minLength > 1 {
				problems = append(problems, fmt.Errorf("%s is required, at least %d characters", name, minLength))
			} else {
				problems = append(problems, fmt.Errorf("%s is required", name))
			}
		}
		return value
	}
	optional := func(name, fallback string) string {
		if value := os.Getenv(name); value != "" {
			return value
		}
		return fallback
	}
	intIn := func(name string, fallback, low, high int) int {
		value := os.Getenv(name)
		if value == "" {
			return fallback
		}
		n, err := strconv.Atoi(value)
		if err != nil || n < low || n > high {
			problems = append(problems, fmt.Errorf("%s must be a whole number from %d to %d", name, low, high))
		}
		return n
	}

	cfg := config{
		ListenAddr:        optional("LISTEN_ADDR", "127.0.0.1:7420"),
		Token:             required("SUPERVISOR_TOKEN", 32),
		RepoDir:           required("REPO_DIR", 1),
		StateDir:          optional("STATE_DIR", "state"),
		DeepSeekKey:       required("DEEPSEEK_API_KEY", 1),
		SourceDatabaseURL: required("SOURCE_DATABASE_URL", 1),
		SourceNetwork:     os.Getenv("SOURCE_NETWORK"),
		AppNetwork:        os.Getenv("APP_NETWORK"),
		StudioDBPassword:  required("STUDIO_DB_PASSWORD", 16),
		MediaPublicURL:    required("MEDIA_PUBLIC_URL", 1),
		CodeRemote:        os.Getenv("CODE_REMOTE"),
		GitHubRepo:        os.Getenv("GITHUB_REPO"),
		GitHubToken:       os.Getenv("GITHUB_TOKEN"),
		GitHubAPI:         strings.TrimSuffix(optional("GITHUB_API_URL", "https://api.github.com"), "/"),
		AuthorName:        optional("GIT_AUTHOR_NAME", "HUT Studio"),
		AuthorEmail:       optional("GIT_AUTHOR_EMAIL", "studio@hut.ac.ir"),
		BoxImage:          optional("BOX_IMAGE", "hut-box:dev"),
		GatewayPort:       intIn("GATEWAY_PORT", 3421, 1, 65535),
		MaxRunning:        intIn("MAX_RUNNING", 3, 1, 50),
		BoxCPUs:           optional("BOX_CPUS", "4"),
		BoxMemory:         optional("BOX_MEMORY", "6g"),
		BoxPids:           intIn("BOX_PIDS", 1024, 64, math.MaxInt32),
		IdleMinutes:       intIn("BOX_IDLE_MINUTES", 30, 1, 24*60),
		DeleteAfter:       time.Duration(intIn("DELETE_AFTER_HOURS", 24, 1, 24*30)) * time.Hour,
	}
	if u, err := url.Parse(cfg.SourceDatabaseURL); cfg.SourceDatabaseURL != "" &&
		(err != nil || (u.Scheme != "postgres" && u.Scheme != "postgresql") || u.Host == "") {
		problems = append(problems, errors.New("SOURCE_DATABASE_URL must be a postgres:// URL"))
	}
	previewBase := optional("PREVIEW_BASE_URL", fmt.Sprintf("http://localhost:%d", cfg.GatewayPort))
	if u, err := url.Parse(previewBase); err != nil || (u.Scheme != "http" && u.Scheme != "https") ||
		u.Hostname() == "" || strings.Trim(u.Path, "/") != "" || u.RawQuery != "" || u.User != nil {
		problems = append(problems, errors.New("PREVIEW_BASE_URL must be an http(s) URL with a host name only, such as https://preview.example.org"))
	} else {
		cfg.PreviewBase = u
	}
	if u, err := url.Parse(cfg.MediaPublicURL); cfg.MediaPublicURL != "" &&
		(err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "") {
		problems = append(problems, errors.New("MEDIA_PUBLIC_URL must be an http(s) URL"))
	}
	if cfg.GitHubRepo != "" && (!githubRepoPattern.MatchString(cfg.GitHubRepo) || cfg.GitHubToken == "") {
		problems = append(problems, errors.New("GITHUB_REPO must be owner/name, with GITHUB_TOKEN set"))
	}
	if cfg.RepoDir != "" {
		abs, err := filepath.Abs(cfg.RepoDir)
		if err != nil {
			problems = append(problems, fmt.Errorf("REPO_DIR: %w", err))
		}
		cfg.RepoDir = abs
	}
	if abs, err := filepath.Abs(cfg.StateDir); err != nil {
		problems = append(problems, fmt.Errorf("STATE_DIR: %w", err))
	} else {
		cfg.StateDir = abs
	}
	return cfg, errors.Join(problems...)
}

// loadEnvFile sets the variables in `path` (KEY=VALUE lines, `#` comments) that the environment doesn't set already.
// A missing file is fine: on a server the environment comes from Compose.
func loadEnvFile(path string) error {
	file, err := os.Open(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	defer file.Close()
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		name, value, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		name = strings.TrimSpace(name)
		if _, set := os.LookupEnv(name); !set {
			os.Setenv(name, strings.Trim(strings.TrimSpace(value), `"'`))
		}
	}
	return scanner.Err()
}

/*===== Main =====*/

func main() {
	// The container's health check: the image may have no wget or curl.
	if len(os.Args) == 2 && os.Args[1] == "healthcheck" {
		os.Exit(healthcheck())
	}
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	slog.SetDefault(logger)

	if err := loadEnvFile(".env"); err != nil {
		logger.Error("couldn't read .env", "err", err)
		os.Exit(1)
	}
	cfg, err := loadConfig()
	if err != nil {
		fmt.Fprintf(os.Stderr, "agent-supervisor: invalid configuration:\n%v\n", err)
		os.Exit(1)
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	s := newSupervisor(cfg)
	// The network, the gateway and the studio's Postgres, then what a crash left behind.
	if err := s.ensureInfrastructure(ctx); err != nil {
		logger.Error("couldn't set up the studio's containers", "err", err)
		os.Exit(1)
	}
	go s.runReaper(ctx)

	server := &http.Server{
		Addr:              cfg.ListenAddr,
		Handler:           s.routes(),
		ReadHeaderTimeout: 10 * time.Second,
		// Making a box copies a database and starts a container: tens of seconds.
		WriteTimeout: 5 * time.Minute,
	}
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = server.Shutdown(shutdown)
	}()
	logger.Info("listening", "addr", cfg.ListenAddr)
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		logger.Error("server stopped", "err", err)
		os.Exit(1)
	}
}

// healthcheck asks this process's own `/healthz` on LISTEN_ADDR's port and returns the exit code: 0 when it answers.
func healthcheck() int {
	_, port, err := net.SplitHostPort(os.Getenv("LISTEN_ADDR"))
	if err != nil {
		port = "7420"
	}
	client := &http.Client{Timeout: 3 * time.Second}
	resp, err := client.Get("http://127.0.0.1:" + port + "/healthz")
	if err != nil {
		return 1
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return 1
	}
	return 0
}
