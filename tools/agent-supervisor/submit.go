package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"strings"
	"time"
)

/*===== Submitting a Request's Code =====*/
// What happens to a request's code when the admin submits it (docs/future-plan/cms/cms-plan.md → How a Submitted
// Change Goes Live): the box formats what the agent changed and runs our checks on it; the supervisor fetches the
// branch, scores the diff (score.go) and makes one commit of it on the box's base, under the studio's own name. Under
// the threshold, with every check passed and `main` where the box started, that commit is pushed to `main`; otherwise
// it's pushed to `studio/<box id>` and opened as a PR for our review. The GitHub token is only ever here: the box never
// sees it.

// errNoRemote is a submit with code before pushing is set up.
var errNoRemote = errors.New("pushing isn't set up: CODE_REMOTE or GITHUB_REPO is missing")

// errNothingToSubmit is a submit whose branch changed no file.
var errNothingToSubmit = errors.New("the request changed no code")

// The checks a direct commit must pass, in order, as `pnpm <name>` in the box: the bar our own commits meet. A failure
// doesn't stop the submit, it makes it a PR.
var boxChecks = []string{"lint", "typecheck", "build"}

// checkResult is one check's outcome, with the end of its output when it failed.
type checkResult struct {
	Name   string `json:"name"`
	Passed bool   `json:"passed"`
	Output string `json:"output,omitempty"`
}

// submitted is what `POST /boxes/{id}/submit` answers.
type submitted struct {
	// "commit" (pushed to main) or "pr".
	Route  string `json:"route"`
	Sha    string `json:"sha"`
	Branch string `json:"branch"`
	// The PR's page, or the commit's on GitHub; empty when the remote isn't GitHub.
	URL     string        `json:"url"`
	Checks  []checkResult `json:"checks"`
	Changes changes       `json:"changes"`
	// Why it's a PR, for the PR's text and the log; empty for a commit.
	Reasons []string `json:"reasons"`
}

type submitInput struct {
	// The request's title, the commit's subject.
	Title string `json:"title"`
	// The app's id for the request, named in the commit.
	Request string `json:"request"`
	// OtherRoutes: new routes the request wasn't for, as the app read them from the changes' `routes`; any makes it a PR.
	OtherRoutes []string `json:"otherRoutes"`
}

/*------ The Remote ------*/

// remoteURL is where commits and PR branches are pushed: CODE_REMOTE, or GitHub's address of GITHUB_REPO.
func (s *supervisor) remoteURL() string {
	if s.cfg.CodeRemote != "" {
		return s.cfg.CodeRemote
	}
	if s.cfg.GitHubRepo != "" {
		return "https://github.com/" + s.cfg.GitHubRepo + ".git"
	}
	return ""
}

// remoteGit runs git on the supervisor's repository against the remote, with the token in the environment (never on
// a command line, where any process on the host could read it) and no prompt for a password.
func (s *supervisor) remoteGit(ctx context.Context, args ...string) (string, error) {
	full := append([]string{"--git-dir", s.codeRepoDir(), "-c", "core.hooksPath=/dev/null"}, args...)
	cmd := exec.CommandContext(ctx, "git", full...)
	cmd.Env = append(os.Environ(), "GIT_TERMINAL_PROMPT=0")
	if s.cfg.GitHubToken != "" {
		basic := base64.StdEncoding.EncodeToString([]byte("x-access-token:" + s.cfg.GitHubToken))
		cmd.Env = append(cmd.Env, "GIT_CONFIG_COUNT=1", "GIT_CONFIG_KEY_0=http.extraHeader",
			"GIT_CONFIG_VALUE_0=Authorization: Basic "+basic)
	}
	var stdout, stderr bytes.Buffer
	cmd.Stdout, cmd.Stderr = &stdout, &stderr
	if err := cmd.Run(); err != nil {
		return "", fmt.Errorf("git %s: %s", args[0], strings.TrimSpace(stderr.String()))
	}
	return strings.TrimSpace(stdout.String()), nil
}

/*------ Submit ------*/

// submitCode runs the box's checks, then commits the request's code to `main` or opens it as a PR. One submit runs at
// a time: the checks build the site, and two builds at once don't fit beside the boxes.
func (s *supervisor) submitCode(ctx context.Context, id string, input submitInput) (submitted, error) {
	remote := s.remoteURL()
	if remote == "" {
		return submitted{}, errNoRemote
	}
	s.submitting.Lock()
	defer s.submitting.Unlock()

	b, err := s.getBox(ctx, id)
	if err != nil {
		return submitted{}, err
	}
	if !shaPattern.MatchString(b.base) {
		return submitted{}, errNoBase
	}
	if b.State == "stopped" {
		if _, err := s.startBox(ctx, id); err != nil {
			return submitted{}, err
		}
	}

	/*------ Format and Check, in the Box ------*/
	checks := s.runChecks(ctx, id, b.base)

	/*------ The Branch, Scored ------*/
	found, err := s.boxChanges(ctx, id)
	if err != nil {
		return submitted{}, err
	}
	if len(found.Files) == 0 {
		return submitted{}, errNothingToSubmit
	}
	result := submitted{Changes: found, Checks: checks, Reasons: []string{}}
	if found.Score.PR {
		result.Reasons = append(result.Reasons, found.Score.Reasons...)
	}
	for _, check := range checks {
		if !check.Passed {
			result.Reasons = append(result.Reasons, "a check failed: "+check.Name)
		}
	}
	if reason := otherRoutesReason(input.OtherRoutes); reason != "" {
		result.Reasons = append(result.Reasons, reason)
	}

	/*------ One Commit on the Base ------*/
	sha, err := s.squash(ctx, found, input)
	if err != nil {
		return submitted{}, err
	}
	result.Sha = sha

	// `main` must be where the box started: a rebase would need the checks again, so a moved `main` is a PR for now.
	heads, err := s.remoteGit(ctx, "ls-remote", remote, "refs/heads/main")
	if err != nil {
		return submitted{}, err
	}
	remoteMain, _, _ := strings.Cut(heads, "\t")
	if remoteMain == "" {
		return submitted{}, errors.New("the remote has no main branch")
	}
	if remoteMain != found.Base {
		result.Reasons = append(result.Reasons, "main moved since the request started")
	}

	/*------ Commit to main, or a PR ------*/
	if len(result.Reasons) == 0 {
		if _, err := s.remoteGit(ctx, "push", "-q", remote, sha+":refs/heads/main"); err != nil {
			return submitted{}, err
		}
		result.Route, result.Branch = "commit", "main"
		if s.cfg.GitHubRepo != "" {
			result.URL = "https://github.com/" + s.cfg.GitHubRepo + "/commit/" + sha
		}
		return result, nil
	}
	result.Route, result.Branch = "pr", "studio/"+id
	// The branch is the studio's own, one per box: a submit after a failed one replaces it.
	if _, err := s.remoteGit(ctx, "push", "-q", remote, "+"+sha+":refs/heads/"+result.Branch); err != nil {
		return submitted{}, err
	}
	if s.cfg.GitHubRepo != "" {
		url, err := s.openPR(ctx, result, input)
		if err != nil {
			return submitted{}, err
		}
		result.URL = url
	}
	return result, nil
}

// otherRoutesReason is why a request that made routes it wasn't for waits for review: a request is held to its page
// (docs/future-plan/cms/studio-rework.md → 6). Empty when it made none.
func otherRoutesReason(routes []string) string {
	if len(routes) == 0 {
		return ""
	}
	return "routes the request wasn't for: " + strings.Join(routes, ", ")
}

// runChecks drops the attachments nothing uses and formats the files the request changed (the hooks' Prettier,
// committed in the box as one more commit), then runs each check. A check's own failure is its result; the agent's code can't stop the submit.
func (s *supervisor) runChecks(ctx context.Context, id, base string) []checkResult {
	inBox := func(script string, args ...string) (string, error) {
		full := append([]string{"exec", "-u", "box", "-e", "HOME=/home/box", "-e", "CI=1", "-w", "/work/repo",
			boxName(id), "sh", "-c", script, "sh"}, args...)
		cmd := exec.CommandContext(ctx, "docker", full...)
		out, err := cmd.CombinedOutput()
		return string(out), err
	}
	results := []checkResult{}
	// The base is passed as an argument, never spliced into the script. First the admin's attachments no other file
	// names are taken out (the bridge saves every one in `public/uploads/`; a photo for a page is media, not code), then
	// the rest is formatted.
	format := `git diff --name-only --diff-filter=A "$1" HEAD -- public/uploads | while IFS= read -r f; do
			git grep -qF "uploads/${f#public/uploads/}" HEAD -- . ':(exclude)public/uploads' || git rm -q -- "$f" || exit 1
		done \
		&& git diff --name-only -z --diff-filter=d "$1" HEAD | xargs -0 -r pnpm exec prettier --write --ignore-unknown -- \
		&& git add -A && { git diff --cached --quiet || git -c core.hooksPath=/dev/null commit -qm "format"; }`
	out, err := inBox(format, base)
	results = append(results, checkOutcome("format", out, err))
	for _, name := range boxChecks {
		out, err := inBox(`pnpm -s "$1"`, name)
		results = append(results, checkOutcome(name, out, err))
	}
	return results
}

// checkOutcome keeps the end of a failed check's output: enough to see why, short enough for a PR's text.
func checkOutcome(name, out string, err error) checkResult {
	if err == nil {
		return checkResult{Name: name, Passed: true}
	}
	const keep = 3000
	if len(out) > keep {
		out = "…" + out[len(out)-keep:]
	}
	if strings.TrimSpace(out) == "" {
		out = err.Error()
	}
	return checkResult{Name: name, Passed: false, Output: out}
}

// squash makes one commit of the branch's tree on its base, under the studio's name: what's pushed is that commit,
// whatever the agent's own commits say.
func (s *supervisor) squash(ctx context.Context, found changes, input submitInput) (string, error) {
	tree, err := s.hostGit(ctx, "rev-parse", "--verify", found.Head+"^{tree}")
	if err != nil {
		return "", err
	}
	message := commitMessage(input, found)
	cmd := exec.CommandContext(ctx, "git", "--git-dir", s.codeRepoDir(), "commit-tree", strings.TrimSpace(tree),
		"-p", found.Base, "-F", "-")
	cmd.Stdin = strings.NewReader(message)
	cmd.Env = append(os.Environ(),
		"GIT_AUTHOR_NAME="+s.cfg.AuthorName, "GIT_AUTHOR_EMAIL="+s.cfg.AuthorEmail,
		"GIT_COMMITTER_NAME="+s.cfg.AuthorName, "GIT_COMMITTER_EMAIL="+s.cfg.AuthorEmail)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	out, err := cmd.Output()
	if err != nil {
		return "", fmt.Errorf("git commit-tree: %s", strings.TrimSpace(stderr.String()))
	}
	return strings.TrimSpace(string(out)), nil
}

// commitMessage is a Conventional Commit, as our hooks require: the request's title as its subject, on one line.
func commitMessage(input submitInput, found changes) string {
	title := strings.Join(strings.Fields(input.Title), " ")
	if title == "" {
		title = "a studio request"
	}
	if runes := []rune(title); len(runes) > 72 {
		title = string(runes[:72]) + "…"
	}
	var body strings.Builder
	fmt.Fprintf(&body, "feat(studio): %s\n\nMade in the studio for request %s.\n", title, input.Request)
	fmt.Fprintf(&body, "Score: %d (%s).\n", found.Score.Points, strings.Join(found.Score.Reasons, ", "))
	return body.String()
}

/*------ The PR ------*/

// openPR opens the branch's PR on GitHub, or finds the one already open for it.
func (s *supervisor) openPR(ctx context.Context, result submitted, input submitInput) (string, error) {
	owner, _, _ := strings.Cut(s.cfg.GitHubRepo, "/")
	var body strings.Builder
	fmt.Fprintf(&body, "Made in the studio for request `%s`.\n\n**Why it's a PR:**\n", input.Request)
	for _, reason := range result.Reasons {
		fmt.Fprintf(&body, "- %s\n", reason)
	}
	body.WriteString("\n**Files:**\n")
	for _, file := range result.Changes.Files {
		fmt.Fprintf(&body, "- `%s` (+%d −%d)\n", file.Path, file.Added, file.Deleted)
	}
	for _, check := range result.Checks {
		if !check.Passed {
			fmt.Fprintf(&body, "\n**%s failed:**\n\n```text\n%s\n```\n", check.Name, strings.ReplaceAll(check.Output, "```", "'''"))
		}
	}
	subject, _, _ := strings.Cut(commitMessage(input, result.Changes), "\n")
	created := struct {
		URL string `json:"html_url"`
	}{}
	status, err := s.github(ctx, http.MethodPost, "/repos/"+s.cfg.GitHubRepo+"/pulls", map[string]any{
		"title": subject, "head": result.Branch, "base": "main", "body": body.String(),
	}, &created)
	if err != nil && status != http.StatusUnprocessableEntity {
		return "", err
	}
	if err == nil {
		return created.URL, nil
	}
	// 422: most likely a PR is open for the branch already (a submit after a failed one); the push updated it.
	var open []struct {
		URL string `json:"html_url"`
	}
	path := "/repos/" + s.cfg.GitHubRepo + "/pulls?state=open&head=" + owner + ":" + result.Branch
	if _, err := s.github(ctx, http.MethodGet, path, nil, &open); err != nil {
		return "", err
	}
	if len(open) == 0 {
		return "", errors.New("GitHub refused the PR and none is open for its branch")
	}
	return open[0].URL, nil
}

// github calls GitHub's REST API with the token and decodes the answer into out. It returns the status, also on error.
func (s *supervisor) github(ctx context.Context, method, path string, input, out any) (int, error) {
	var reader io.Reader
	if input != nil {
		encoded, err := json.Marshal(input)
		if err != nil {
			return 0, err
		}
		reader = bytes.NewReader(encoded)
	}
	req, err := http.NewRequestWithContext(ctx, method, s.cfg.GitHubAPI+path, reader)
	if err != nil {
		return 0, err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("Authorization", "Bearer "+s.cfg.GitHubToken)
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	client := &http.Client{Timeout: 30 * time.Second}
	res, err := client.Do(req)
	if err != nil {
		return 0, err
	}
	defer res.Body.Close()
	data, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode >= 300 {
		return res.StatusCode, fmt.Errorf("GitHub %s %s: %d %s", method, strings.SplitN(path, "?", 2)[0], res.StatusCode,
			strings.TrimSpace(string(data)))
	}
	return res.StatusCode, json.Unmarshal(data, out)
}
