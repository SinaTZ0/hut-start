package main

import (
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"net/url"
	"regexp"
	"strings"
	"testing"
)

/*===== Private Data Never Reaches a Box =====*/

// The tables whose rows must never be copied into a box: they hold people's details, their sign-ins, unpublished
// drafts, or the server's own state. `user` only ever in its blanked form (TestUsersAreBlanked).
var privateTables = []string{
	"user", "session", "account", "verification", "note", "article_draft", "article_draft_asset", "feedback_message",
	"consultation_request", "form_submission", "deploy_step", "studio_chat", "studio_event", "studio_attachment",
	"studio_page_copy",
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
	script := copyScript("box_abcdefghij_agent")
	// The blanked users' literals survive the shell: each query is one single-quoted argument.
	if !strings.Contains(script, `'\''Studio'\''`) {
		t.Errorf("the user query's quotes aren't escaped for the shell:\n%s", script)
	}
	if !strings.Contains(script, "--exclude-schema=pgboss") {
		t.Error("pg-boss's queue must stay out of the copy")
	}
}

/*===== The Agent Writes Page Documents Only =====*/

func TestAgentWritesPageDocumentsOnly(t *testing.T) {
	grants := agentGrants("box_abcdefghij_agent")
	writes := regexp.MustCompile(`GRANT ([A-Z, ]+) ON ([^ ;]+) TO`).FindAllStringSubmatch(grants, -1)
	for _, grant := range writes {
		privileges, on := grant[1], grant[2]
		if privileges == "SELECT" || privileges == "USAGE" {
			continue
		}
		if on != `"page_content"` {
			t.Errorf("the agent may write %s (%s): it changes page documents only", on, privileges)
		}
	}
	if strings.Contains(grants, "ALL PRIVILEGES") || strings.Contains(grants, "TRUNCATE") {
		t.Errorf("the agent's grants go beyond reading and page documents: %s", grants)
	}
	if !strings.Contains(copyScript("box_abcdefghij_agent"), "GRANT SELECT ON ALL TABLES") {
		t.Error("the copier doesn't grant the agent's login")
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
		{"PUT", "/boxes/abcdefghij/media/00000000-0000-4000-8000-000000000000"},
		{"POST", "/tripwire"},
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

/*===== A Request's Photos =====*/

// The folder the gateway serves holds only WebP files under names the supervisor chose: whatever a caller sends.
func TestOnlyWebPVariantsAreStored(t *testing.T) {
	webp := base64.StdEncoding.EncodeToString([]byte("RIFF\x00\x00\x00\x00WEBPVP8 "))
	good := func() mediaInput {
		return mediaInput{Width: 10, Height: 10, Placeholder: "data:image/webp;base64,AA", Variants: map[string]string{"md": webp}}
	}
	if _, err := readVariants(good()); err != nil {
		t.Fatalf("a WebP variant was refused: %v", err)
	}
	bad := map[string]func(*mediaInput){
		"html":        func(m *mediaInput) { m.Variants["md"] = base64.StdEncoding.EncodeToString([]byte("<html><script>")) },
		"path name":   func(m *mediaInput) { m.Variants["../md"] = webp },
		"no variants": func(m *mediaInput) { m.Variants = map[string]string{} },
		"placeholder": func(m *mediaInput) { m.Placeholder = "javascript:alert(1)" },
		"no size":     func(m *mediaInput) { m.Width = 0 },
		"not base64":  func(m *mediaInput) { m.Variants["md"] = "%%%" },
	}
	for name, change := range bad {
		input := good()
		change(&input)
		if _, err := readVariants(input); err == nil {
			t.Errorf("%s: stored", name)
		}
	}
	for _, id := range []string{"", "../x", "00000000-0000-4000-8000-00000000000G", "00000000000040008000000000000000"} {
		if mediaIDPattern.MatchString(id) {
			t.Errorf("%q passed as a photo id", id)
		}
	}
}

/*===== The Preview's Token =====*/

func TestPreviewTokens(t *testing.T) {
	base, _ := url.Parse("https://preview.example.org")
	s := newSupervisor(config{PreviewBase: base})
	seen := map[string]bool{}
	for range 100 {
		token := randomToken()
		if !validToken(token) || seen[token] {
			t.Fatalf("randomToken made %q", token)
		}
		seen[token] = true
	}
	token := randomToken()
	if got, want := s.previewURL(token), "https://p-"+token+".preview.example.org"; got != want {
		t.Errorf("previewURL: got %s, want %s", got, want)
	}
	// A box made before tokens, or with a broken label, has no preview at all, never one by its id.
	if got := s.previewURL("abcdefghij"); got != "" {
		t.Errorf("previewURL of a box id: got %s", got)
	}
	if got, ok := s.previewToken("p-" + token + ".preview.example.org"); !ok || got != token {
		t.Errorf("previewToken missed the token in its own host name")
	}
}

// Caddy's `ask` gets no token, so a name that isn't exactly a preview's is refused before Docker is asked.
func TestAskRefusesOtherNames(t *testing.T) {
	base, _ := url.Parse("https://preview.example.org")
	handler := newSupervisor(config{Token: strings.Repeat("t", 40), PreviewBase: base}).routes()
	token := randomToken()
	for _, domain := range []string{
		"", "preview.example.org", "example.org", "p-abcdefghij.preview.example.org",
		"p-" + token + ".example.org", "p-" + token + ".preview.example.org.evil.org",
		"x.p-" + token + ".preview.example.org", "p-" + strings.ToUpper(token) + ".preview.example.org",
		"p-" + token[:25] + ".preview.example.org", token + ".preview.example.org",
	} {
		request := httptest.NewRequest("GET", "/preview-hosts?domain="+url.QueryEscape(domain), nil)
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, request)
		if response.Code != http.StatusNotFound {
			t.Errorf("%q: got %d, want 404", domain, response.Code)
		}
	}
}

/*===== Tripwire =====*/

func TestTripwireFindsAnyPartOfTheKey(t *testing.T) {
	key := "sk-0123456789abcdef0123456789abcdef"
	s := newSupervisor(config{Token: strings.Repeat("t", 40), DeepSeekKey: key})
	handler := s.routes()
	// A part split across the scanner's chunks is still found.
	long := strings.Repeat("x", 64<<10-5) + "789abcdef0123" + "y"
	cases := []struct {
		body string
		leak bool
	}{
		{`{"text":"the key is ` + key + `"}`, true},
		{`{"text":"` + key[10:22] + `"}`, true},
		{long, true},
		{`{"text":"sk-and some other key sk-ffffffffffffffff"}`, false},
		{`{"text":"` + key[10:21] + `"}`, false},
	}
	for _, c := range cases {
		request := httptest.NewRequest("POST", "/tripwire", strings.NewReader(c.body))
		request.Header.Set("Authorization", "Bearer "+strings.Repeat("t", 40))
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, request)
		want := `{"leak":false}`
		if c.leak {
			want = `{"leak":true}`
		}
		if got := strings.TrimSpace(response.Body.String()); got != want {
			t.Errorf("body of %d bytes: got %s, want %s", len(c.body), got, want)
		}
		if strings.Contains(response.Body.String(), key[3:15]) {
			t.Errorf("the answer carries part of the key")
		}
	}
}

/*===== The Gate =====*/

// What decides a direct commit or a PR: the agent can't get past it by what it touches or how it's spread.
func TestScoreDecidesThePR(t *testing.T) {
	lines := func(path string, n int) fileChange { return fileChange{Path: path, Added: n} }
	cases := []struct {
		name  string
		files []fileChange
		pr    bool
	}{
		{"one page's own files", []fileChange{lines("src/routes/about/about.tsx", 20), lines("src/content/about.ts", 10)}, false},
		{"a page and its messages", []fileChange{lines("src/routes/about/about.tsx", 20), lines("messages/fa.json", 2)}, false},
		{"shared code and messages", []fileChange{lines("src/components/shared/link-row/link-row.tsx", 5), lines("messages/en.json", 1)}, true},
		{"a new page in the registry", []fileChange{lines("src/routes/labs/labs.tsx", 40), lines("src/lib/pages.ts", 8)}, true},
		{"one page, but large", []fileChange{lines("src/routes/about/about.tsx", 250)}, true},
		{"the schema, however small", []fileChange{lines("src/db/schema.ts", 1)}, true},
		{"the gate itself", []fileChange{lines("tools/agent-supervisor/score.go", 1)}, true},
		{"the lockfile", []fileChange{lines("pnpm-lock.yaml", 1)}, true},
		{"an attachment only", []fileChange{lines("public/uploads/photo.png", 0)}, false},
	}
	for _, c := range cases {
		if got := scoreChanges(c.files); got.PR != c.pr {
			t.Errorf("%s: PR %v, want %v (%d points, %v)", c.name, got.PR, c.pr, got.Points, got.Reasons)
		}
	}
	if !scoreChanges([]fileChange{lines("src/styles.css", 1)}).SharedCode {
		t.Error("the stylesheet is code other pages share")
	}
}

func TestParseNumstat(t *testing.T) {
	got := parseNumstat("3\t1\tsrc/a b.ts\x00-\t-\tpublic/x.png\x00")
	if len(got) != 2 || got[0] != (fileChange{Path: "src/a b.ts", Added: 3, Deleted: 1}) || got[1].Path != "public/x.png" {
		t.Errorf("parsed %+v", got)
	}
}

// A request is held to its page: only a path the route tree didn't have counts as new, wherever it's written.
func TestNewRoutes(t *testing.T) {
	base := "route(\"/about\", \"about/about.tsx\"),\n  route(\"/departments/ee\", \"departments_ee/departments-ee.tsx\"),\n"
	head := "route(\"/departments/ee\", \"departments_ee/departments-ee.tsx\"),\n  route(\"/about\", \"about/about.tsx\"),\n" +
		"  route(\"/departments/aero\", \"departments_aero/departments-aero.tsx\"),\n  route( '/extra', \"extra/extra.tsx\"),\n"
	got := newRoutes(base, head)
	if strings.Join(got, " ") != "/departments/aero /extra" {
		t.Errorf("new routes %v", got)
	}
	if otherRoutesReason(nil) != "" || otherRoutesReason([]string{"/extra"}) == "" {
		t.Error("only routes the request wasn't for make a reason")
	}
}
