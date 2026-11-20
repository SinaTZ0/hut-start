package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

/*===== A Request's Code =====*/
// What the agent changed in a box's clone, for a submit. The box only packs its branch (a git bundle) and hands it
// out; everything that reads it runs here, in the supervisor's own bare repository (`STATE_DIR/code.git`, borrowing
// REPO_DIR's objects), with this repository's config and never the box's: the agent can change the clone's config,
// its hooks and its refs, `main` included, but not the commit the box was made from, kept as a label (baseLabel).

const baseLabel = "hut.studio.base"

var shaPattern = regexp.MustCompile(`^[0-9a-f]{40}$`)

// fileChange is one file the request changed against its base: lines added and deleted, both 0 for a binary file.
type fileChange struct {
	Path    string `json:"path"`
	Added   int    `json:"added"`
	Deleted int    `json:"deleted"`
}

// changes is what `GET /boxes/{id}/changes` answers.
type changes struct {
	// The commit the box was made from, and the branch's head; the same when nothing was committed.
	Base  string       `json:"base"`
	Head  string       `json:"head"`
	Files []fileChange `json:"files"`
	// Routes: the paths the branch's route tree has that its base's doesn't, sorted; the app flags the ones its request
	// wasn't for (docs/future-plan/cms/studio-rework.md → 6).
	Routes []string `json:"routes"`
	Score  score    `json:"score"`
}

var errNoBase = errors.New("the box has no base commit: it was made before submits read code")

// hostGit runs git on the supervisor's own repository. Its config is the supervisor's: no hooks, no external diff.
func (s *supervisor) hostGit(ctx context.Context, args ...string) (string, error) {
	full := append([]string{"--git-dir", s.codeRepoDir(), "-c", "core.hooksPath=/dev/null"}, args...)
	out, err := exec.CommandContext(ctx, "git", full...).Output()
	if err != nil {
		var exit *exec.ExitError
		if errors.As(err, &exit) {
			return "", fmt.Errorf("git %s: %s", args[0], strings.TrimSpace(string(exit.Stderr)))
		}
		return "", err
	}
	return string(out), nil
}

func (s *supervisor) codeRepoDir() string { return filepath.Join(s.cfg.StateDir, "code.git") }

// ensureCodeRepo makes the bare repository once, borrowing REPO_DIR's objects so a box's bundle needs only what the
// agent added on top of its base.
func (s *supervisor) ensureCodeRepo(ctx context.Context) error {
	dir := s.codeRepoDir()
	if _, err := os.Stat(filepath.Join(dir, "HEAD")); err == nil {
		return nil
	}
	if out, err := exec.CommandContext(ctx, "git", "init", "-q", "--bare", dir).CombinedOutput(); err != nil {
		return fmt.Errorf("git init: %s", strings.TrimSpace(string(out)))
	}
	objects, err := exec.CommandContext(ctx, "git", "-C", s.cfg.RepoDir, "rev-parse", "--path-format=absolute", "--git-common-dir").Output()
	if err != nil {
		return fmt.Errorf("finding REPO_DIR's git directory: %w", err)
	}
	alternates := filepath.Join(strings.TrimSpace(string(objects)), "objects") + "\n"
	return os.WriteFile(filepath.Join(dir, "objects", "info", "alternates"), []byte(alternates), 0o644)
}

// boxChanges brings the box's branch out and compares it with its base. A stopped box is started first: packing the
// branch runs in it.
func (s *supervisor) boxChanges(ctx context.Context, id string) (changes, error) {
	b, err := s.getBox(ctx, id)
	if err != nil {
		return changes{}, err
	}
	base := b.base
	if !shaPattern.MatchString(base) {
		return changes{}, errNoBase
	}
	if b.State == "stopped" {
		if _, err := s.startBox(ctx, id); err != nil {
			return changes{}, err
		}
	}
	if err := s.ensureCodeRepo(ctx); err != nil {
		return changes{}, err
	}

	/*------ The Branch, Out of the Box ------*/
	head, err := docker(ctx, "exec", "-u", "box", boxName(id), "git", "-C", "/work/repo", "rev-parse", "HEAD")
	if err != nil {
		return changes{}, fmt.Errorf("reading the box's head: %w", err)
	}
	result := changes{Base: base, Head: base, Files: []fileChange{}, Routes: []string{}}
	if head == base {
		result.Score = scoreChanges(nil)
		return result, nil
	}
	ref := "refs/studio/" + id
	if err := s.fetchBranch(ctx, id, base, ref); err != nil {
		return changes{}, err
	}
	// The head as fetched, not as the box said it: what's compared and later pushed is what came out.
	fetched, err := s.hostGit(ctx, "rev-parse", "--verify", ref+"^{commit}")
	if err != nil {
		return changes{}, err
	}
	result.Head = strings.TrimSpace(fetched)

	/*------ The Diff ------*/
	out, err := s.hostGit(ctx, "diff", "--numstat", "-z", "--no-renames", "--no-ext-diff", "--no-textconv", base, result.Head)
	if err != nil {
		return changes{}, err
	}
	result.Files = parseNumstat(out)
	result.Score = scoreChanges(result.Files)
	result.Routes = newRoutes(s.routeTree(ctx, base), s.routeTree(ctx, result.Head))
	return result, nil
}

/*------ New Routes ------*/

// routeTreeFile declares every route the site has, one `route("<path>", "<file>")` each (CLAUDE.md → Route Slices).
const routeTreeFile = "src/routes.ts"

// routePattern is a route's path as the route tree writes it: the first argument of `route(`, a plain string.
var routePattern = regexp.MustCompile("route\\(\\s*[\"'`]([^\"'`$]+)[\"'`]")

// routeTree is the route tree at a commit; empty when the commit has none.
func (s *supervisor) routeTree(ctx context.Context, sha string) string {
	out, err := s.hostGit(ctx, "show", sha+":"+routeTreeFile)
	if err != nil {
		return ""
	}
	return out
}

// newRoutes is the paths `head` declares that `base` doesn't, sorted. Each file is read whole, so a route moved to
// another line isn't new.
func newRoutes(base, head string) []string {
	had := map[string]bool{}
	for _, match := range routePattern.FindAllStringSubmatch(base, -1) {
		had[match[1]] = true
	}
	found := map[string]bool{}
	for _, match := range routePattern.FindAllStringSubmatch(head, -1) {
		if !had[match[1]] {
			found[match[1]] = true
		}
	}
	return sortedKeys(found)
}

// fetchBranch has the box pack what its branch added on top of base, copies the bundle out and fetches it into ref.
// git checks the bundle's objects as it fetches them; a bundle that doesn't build on base is refused.
func (s *supervisor) fetchBranch(ctx context.Context, id, base, ref string) error {
	const inBox = "/tmp/studio-branch.bundle"
	if _, err := docker(ctx, "exec", "-u", "box", boxName(id), "git", "-C", "/work/repo",
		"bundle", "create", "-q", inBox, "HEAD", "^"+base); err != nil {
		return fmt.Errorf("packing the branch: %w", err)
	}
	dir, err := os.MkdirTemp("", "hut-branch-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(dir)
	bundle := filepath.Join(dir, "branch.bundle")
	if _, err := docker(ctx, "cp", boxName(id)+":"+inBox, bundle); err != nil {
		return fmt.Errorf("copying the branch out: %w", err)
	}
	_, err = s.hostGit(ctx, "fetch", "-q", "--no-write-fetch-head", bundle, "+HEAD:"+ref)
	return err
}

// parseNumstat reads `git diff --numstat -z` without renames: `added\tdeleted\tpath\0` per file, `-` for a binary
// file's counts.
func parseNumstat(out string) []fileChange {
	files := []fileChange{}
	for _, record := range strings.Split(out, "\x00") {
		parts := strings.SplitN(record, "\t", 3)
		if len(parts) != 3 || parts[2] == "" {
			continue
		}
		added, _ := strconv.Atoi(parts[0])
		deleted, _ := strconv.Atoi(parts[1])
		files = append(files, fileChange{Path: parts[2], Added: added, Deleted: deleted})
	}
	return files
}
