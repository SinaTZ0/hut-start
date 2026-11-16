package main

import (
	"path"
	"sort"
	"strings"
)

/*===== Scoring a Request's Code =====*/
// How a submitted code change reaches the site is decided by what it touches, never by the agent
// (docs/future-plan/cms/cms-plan.md → How a Submitted Change Goes Live): under prThreshold points it may go to `main`
// as one commit after its checks; at or over it, or touching anything in alwaysPR, it waits for our review as a PR.
// The table is a first guess, to tune on real requests. This file is the gate itself, so it's in alwaysPR (under
// `tools/`) and CODEOWNERS: the agent can't change its own gate.

const prThreshold = 3

// uploadsDir holds the files the admin attached to messages, which the bridge saves in the clone: not code. Slice 6
// turns the ones a page uses into media.
const uploadsDir = "public/uploads/"

// alwaysPR are the paths that make any change a PR, whatever its points: the data's shape, the API and auth, the
// server and its deploy, packages, secrets, the hooks and CI, the agents' own instructions, and this gate.
var alwaysPR = []string{
	"src/db/", "drizzle/", "drizzle.config.ts", "src/orpc/", "src/lib/auth", "src/env", "src/server.ts",
	"deploy/", "Dockerfile", "compose.", "tools/", "scripts/", "vite.config.ts", "vite-plugins/", "tsconfig.json",
	"package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", ".env", ".gitignore",
	"lefthook.yml", "commitlint.config.js", ".oxlintrc.json", ".github/", "CODEOWNERS",
	"CLAUDE.md", "AGENTS.md", ".agents/", ".claude/",
}

// siteWide are the files every page shares by name: the registry, the menu, the footer, the route tree.
var siteWide = []string{
	"src/lib/pages.ts", "src/routes.ts", "src/content/pages.ts", "src/lib/university/navigation.ts",
	"src/lib/university/services.ts", "src/components/shared/site-header/", "src/components/shared/site-footer/",
}

// score is what the gate decided, with why, for the log and for us; the admin sees the outcome.
type score struct {
	Points int  `json:"points"`
	PR     bool `json:"pr"`
	// SharedCode: the change touches code other pages use too (components, styles, the registry, the menu), which the
	// admin is told about.
	SharedCode bool     `json:"sharedCode"`
	Reasons    []string `json:"reasons"`
}

func hasPrefix(file string, prefixes []string) (string, bool) {
	for _, prefix := range prefixes {
		if strings.HasPrefix(file, prefix) {
			return prefix, true
		}
	}
	return "", false
}

// scoreChanges scores a diff's files. Uploads are left out; docs and other public files add only their size.
func scoreChanges(files []fileChange) score {
	var s score
	routes, contents := map[string]bool{}, map[string]bool{}
	var messages, shared, wide bool
	lines := 0
	forced := map[string]bool{}

	for _, file := range files {
		name := file.Path
		if strings.HasPrefix(name, uploadsDir) {
			continue
		}
		lines += file.Added + file.Deleted
		if prefix, ok := hasPrefix(name, alwaysPR); ok {
			forced[prefix] = true
			continue
		}
		switch {
		case strings.HasPrefix(name, "src/routes/") && strings.Count(name, "/") >= 3:
			routes[strings.Split(name, "/")[2]] = true
		case strings.HasPrefix(name, "src/content/") && strings.Count(name, "/") == 2:
			contents[strings.TrimSuffix(path.Base(name), path.Ext(name))] = true
		case strings.HasPrefix(name, "messages/"):
			messages = true
		case isPrefixed(name, siteWide):
			wide = true
		case strings.HasPrefix(name, "src/"):
			shared = true
		}
	}

	// A page's route slice and its document's declaration are one page: count whichever names more.
	pages := max(len(routes), len(contents))
	if pages > 0 {
		s.Points += pages
		s.Reasons = append(s.Reasons, itoa(pages)+" page(s)")
	}
	if messages {
		s.Points++
		s.Reasons = append(s.Reasons, "messages")
	}
	if shared {
		s.Points += 2
		s.Reasons = append(s.Reasons, "shared code")
	}
	if wide {
		s.Points += 2
		s.Reasons = append(s.Reasons, "registry, menu or routes")
	}
	if lines >= 100 {
		s.Points += lines / 100
		s.Reasons = append(s.Reasons, itoa(lines)+" lines")
	}
	s.SharedCode = shared || wide
	for _, prefix := range sortedKeys(forced) {
		s.Reasons = append(s.Reasons, "always a PR: "+prefix)
	}
	s.PR = len(forced) > 0 || s.Points >= prThreshold
	return s
}

func isPrefixed(file string, prefixes []string) bool {
	_, ok := hasPrefix(file, prefixes)
	return ok
}

func sortedKeys(set map[string]bool) []string {
	keys := make([]string, 0, len(set))
	for key := range set {
		keys = append(keys, key)
	}
	sort.Strings(keys)
	return keys
}
