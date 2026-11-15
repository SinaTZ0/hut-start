package main

import (
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"
)

/*===== Private Data Never Reaches a Box =====*/

// The tables whose rows must never be copied into a box: they hold people's details, their sign-ins, unpublished
// drafts, or the server's own state. `user` only ever in its blanked form (TestUsersAreBlanked).
var privateTables = []string{
	"user", "session", "account", "verification", "note", "article_draft", "article_draft_asset", "feedback_message",
	"consultation_request", "form_submission", "deploy_step",
}

func TestPrivateTablesAreNotCopied(t *testing.T) {
	for _, table := range copiedTables {
		name := strings.Trim(table.Table, `"`)
		for _, private := range privateTables {
			if name == private && name != "user" {
				t.Errorf("%s is private and must not be in copiedTables", name)
			}
		}
		// A query that reads another table than its own may only read it to choose rows, never copy its columns.
		for _, private := range privateTables[1:] {
			if regexp.MustCompile(`\b` + private + `\b`).MatchString(table.Query) {
				t.Errorf("%s's query reads the private table %s", name, private)
			}
		}
	}
}

func TestUsersAreBlanked(t *testing.T) {
	for _, table := range copiedTables {
		if strings.Trim(table.Table, `"`) != "user" {
			continue
		}
		if table.Query == "" {
			t.Fatal("user is copied whole: it must select only ids")
		}
		selected, _, _ := strings.Cut(strings.TrimPrefix(table.Query, "SELECT "), " FROM ")
		for _, column := range []string{"name", "email", "role", "image", "status"} {
			if regexp.MustCompile(`(^|[ ,])` + column + `($|[ ,])`).MatchString(selected) {
				t.Errorf("user's copy selects %s; only the id is kept", column)
			}
		}
		if table.Columns == "" {
			t.Error("user's copy must name the columns it fills")
		}
	}
}

func TestCopyScriptQuotesQueries(t *testing.T) {
	script := copyScript()
	// The blanked users' literals survive the shell: each query is one single-quoted argument.
	if !strings.Contains(script, `'\''Studio'\''`) {
		t.Errorf("the user query's quotes aren't escaped for the shell:\n%s", script)
	}
	if !strings.Contains(script, "--exclude-schema=pgboss") {
		t.Error("pg-boss's queue must stay out of the copy")
	}
}

/*===== API =====*/

func TestEveryRouteButHealthNeedsTheToken(t *testing.T) {
	s := newSupervisor(config{Token: strings.Repeat("t", 40)})
	handler := s.routes()
	cases := []struct{ method, path string }{
		{"GET", "/boxes"},
		{"POST", "/boxes"},
		{"GET", "/boxes/abcdefghij"},
		{"POST", "/boxes/abcdefghij/start"},
		{"POST", "/boxes/abcdefghij/stop"},
		{"DELETE", "/boxes/abcdefghij"},
	}
	for _, header := range []string{"", "Bearer wrong", "Bearer " + strings.Repeat("t", 39), strings.Repeat("t", 40)} {
		for _, c := range cases {
			request := httptest.NewRequest(c.method, c.path, nil)
			if header != "" {
				request.Header.Set("Authorization", header)
			}
			response := httptest.NewRecorder()
			handler.ServeHTTP(response, request)
			if response.Code != http.StatusUnauthorized {
				t.Errorf("%s %s with %q: got %d, want 401", c.method, c.path, header, response.Code)
			}
		}
	}
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest("GET", "/healthz", nil))
	if response.Code != http.StatusOK {
		t.Errorf("/healthz: got %d", response.Code)
	}
}

func TestOnlyBoxIDsReachDocker(t *testing.T) {
	for _, id := range []string{"", "abc", "ABCDEFGHIJ", "abcdefghij1", "abc-efghij", "../etc/pa", "abcdefgh j"} {
		if validID(id) {
			t.Errorf("%q passed as a box id", id)
		}
	}
	for range 100 {
		if id := randomID(); !validID(id) {
			t.Fatalf("randomID made %q", id)
		}
	}
}
