package main

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"mime"
	"mime/quotedprintable"
	"net/http"
	"net/http/httptest"
	"net/mail"
	"net/url"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func testStore(t *testing.T) *store {
	t.Helper()
	st, err := openStore(filepath.Join(t.TempDir(), "errors.db"), slog.New(slog.NewTextHandler(io.Discard, nil)))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = st.close() })
	return st
}

func testRow(id byte, receivedAt int64, payloadBytes int) eventRow {
	return eventRow{ID: strings.Repeat(string([]byte{'a' + id}), 32), ReceivedAt: receivedAt, Kind: "error", Level: "error",
		Title: "boom", Payload: make([]byte, payloadBytes)}
}

/*===== Retention =====*/

func TestPruneKeepsByAgeCountAndSize(t *testing.T) {
	st := testStore(t)
	ctx := context.Background()
	now := time.UnixMilli(1_000_000_000)
	day := 24 * time.Hour
	stored := func() []string {
		events, _, err := st.list(ctx, eventFilter{}, nil, 100)
		if err != nil {
			t.Fatal(err)
		}
		ids := make([]string, len(events))
		for i, event := range events {
			ids[i] = event.ID[:1]
		}
		return ids
	}

	// a is too old; b to e are an hour apart, newest last.
	rows := []eventRow{testRow(0, now.Add(-40*day).UnixMilli(), 10)}
	for i := byte(1); i <= 4; i++ {
		rows = append(rows, testRow(i, now.Add(time.Duration(i)*time.Hour-day).UnixMilli(), 10))
	}
	if err := st.insert(rows); err != nil {
		t.Fatal(err)
	}

	if _, err := st.prune(ctx, retention{MaxAge: 30 * day, MaxEvents: 3}, now); err != nil {
		t.Fatal(err)
	}
	if got := strings.Join(stored(), ""); got != "edc" {
		t.Errorf("after age and count: %q, want the newest three (edc)", got)
	}

	/*------ Size ------*/
	// Incompressible to SQLite (it stores the blob as given), so the file must grow by about this much.
	big := make([]eventRow, 0, 20)
	for i := byte(5); i < 25; i++ {
		big = append(big, testRow(i, now.Add(time.Duration(i)*time.Minute).UnixMilli(), 256<<10))
	}
	if err := st.insert(big); err != nil {
		t.Fatal(err)
	}
	const limit = 2 << 20
	if _, err := st.prune(ctx, retention{MaxAge: 30 * day, MaxEvents: 1000, MaxBytes: limit}, now); err != nil {
		t.Fatal(err)
	}
	used, err := st.usedBytes(ctx)
	if err != nil {
		t.Fatal(err)
	}
	left := stored()
	if used > limit || len(left) == 0 || left[0] != "y" {
		t.Errorf("after the size cap: %d bytes used (limit %d), stored %v; want under the limit with the newest kept", used, limit, left)
	}
}

// One row SQLite refuses must not take the rest of its batch with it: the events were already accepted.
func TestInsertAllKeepsTheRowsThatCanBeStored(t *testing.T) {
	st := testStore(t)
	refused := testRow(1, 2, 0)
	refused.Payload = nil // `payload` is not null
	st.insertAll([]eventRow{testRow(0, 1, 10), refused, testRow(2, 3, 10)})

	events, _, err := st.list(context.Background(), eventFilter{}, nil, 10)
	if err != nil {
		t.Fatal(err)
	}
	if len(events) != 2 {
		t.Errorf("stored %d events, want the 2 that can be stored", len(events))
	}
}

/*===== Size Cap =====*/

func TestTrimPayloadDropsTheLargestFields(t *testing.T) {
	small := []byte(`{"message":"boom"}`)
	if string(trimPayload(small)) != string(small) {
		t.Error("an event under the cap was changed")
	}

	huge := `{"message":"boom","extra":{"dump":"` + strings.Repeat("x", maxEventBytes) + `"},"tags":{"path":"/notes"}}`
	trimmed := trimPayload([]byte(huge))
	ev, err := decodeEvent(trimmed)
	if err != nil {
		t.Fatal(err)
	}
	if len(trimmed) > maxEventBytes || ev.message() != "boom" || ev.tags()["path"] != "/notes" {
		t.Errorf("trimmed to %d bytes, message %q, tags %v", len(trimmed), ev.message(), ev.tags())
	}
	if ev.Trimmed == nil || ev.Trimmed.Bytes != len(huge) || len(ev.Trimmed.Dropped) != 1 || ev.Trimmed.Dropped[0] != "extra" {
		t.Errorf("trimmed note = %+v", ev.Trimmed)
	}
}

/*===== Groups =====*/

func TestGroupedListCountsAlikeEvents(t *testing.T) {
	st := testStore(t)
	rows := []eventRow{testRow(0, 1, 1), testRow(1, 2, 1), testRow(2, 3, 1), testRow(3, 4, 1)}
	rows[0].GroupKey, rows[1].GroupKey, rows[3].GroupKey = strings.Repeat("1", 32), strings.Repeat("2", 32), strings.Repeat("1", 32)
	rows[3].Title = "newest of group 1"
	if err := st.insert(rows); err != nil {
		t.Fatal(err)
	}

	groups, more, err := st.groups(context.Background(), eventFilter{}, nil, 10)
	if err != nil {
		t.Fatal(err)
	}
	// Group 1 (two events, newest last seen), the event without a group, then group 2.
	if more || len(groups) != 3 {
		t.Fatalf("groups = %+v", groups)
	}
	first := groups[0]
	if first.Count != 2 || first.Title != "newest of group 1" || first.ReceivedAt != 4 || first.FirstAt != 1 {
		t.Errorf("first group = %+v", first)
	}
	if groups[1].Count != 1 || groups[1].ID != rows[2].ID || groups[2].GroupKey != rows[1].GroupKey {
		t.Errorf("other groups = %+v", groups[1:])
	}

	// Paging continues after the last group shown.
	page, more, err := st.groups(context.Background(), eventFilter{}, nil, 1)
	if err != nil || !more || len(page) != 1 {
		t.Fatalf("first page = %+v, more %v, err %v", page, more, err)
	}
	next, _, err := st.groups(context.Background(), eventFilter{}, &cursor{At: page[0].ReceivedAt, ID: page[0].Key()}, 10)
	if err != nil || len(next) != 2 {
		t.Errorf("second page = %+v, err %v", next, err)
	}
}

/*===== Source Maps =====*/

// Built line 1: column 0 is source line 1; from column 5 on is source line 3, column 2, the identifier `saveNote`.
const testSourceMap = `{"version":3,"sources":["../../src/routes/notes/notes.tsx"],
	"sourcesContent":["line one\nline two\n  throw new Error('x')\nline four"],
	"names":["saveNote"],"mappings":"AAAA,KAECA"}`

func TestSymbolicatorMapsBrowserFrames(t *testing.T) {
	var mu sync.Mutex
	var asked []string
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		asked = append(asked, r.URL.Path)
		mu.Unlock()
		if r.URL.Path != "/assets/index-abc123.js.map" {
			http.NotFound(w, r)
			return
		}
		_, _ = w.Write([]byte(testSourceMap))
	}))
	defer app.Close()
	origin, _ := url.Parse(app.URL)
	maps := newSymbolicator(origin, slog.New(slog.NewTextHandler(io.Discard, nil)))

	payload := `{"platform":"javascript","timestamp":1760522400.5,"exception":{"values":[{"type":"Error","value":"x",
		"stacktrace":{"frames":[
			{"filename":"https://example.com/rpc/note/list?secret=1","function":"q","lineno":1,"colno":1},
			{"filename":"https://example.com/assets/index-abc123.js","function":"a","lineno":1,"colno":8},
			{"filename":"https://example.com/assets/index-abc123.js","function":"b","lineno":1,"colno":8}]}}]}}`
	mapped := maps.apply([]byte(payload))

	ev, err := decodeEvent(mapped)
	if err != nil {
		t.Fatal(err)
	}
	frames := ev.exceptions()[0].Stacktrace.Frames
	inner := frames[2]
	if inner.Filename != "src/routes/notes/notes.tsx" || *inner.Lineno != 3 || *inner.Colno != 2 ||
		inner.ContextLine == nil || *inner.ContextLine != "  throw new Error('x')" || len(inner.PreContext) != 2 {
		t.Errorf("mapped frame = %+v", inner)
	}
	// The identifier at the caller's position names the frame it called.
	if inner.Function != "saveNote" {
		t.Errorf("function = %q, want saveNote", inner.Function)
	}
	if ev.occurredAt() != 1760522400500 {
		t.Errorf("the rest of the event changed: timestamp %d", ev.occurredAt())
	}

	// A frame can't make the viewer ask the app for anything but a `.js.map`.
	mu.Lock()
	defer mu.Unlock()
	for _, path := range asked {
		if !strings.HasSuffix(path, ".js.map") {
			t.Errorf("the viewer asked the app for %s", path)
		}
	}

	if untouched := maps.apply([]byte(`{"platform":"node","message":"javascript"}`)); string(untouched) != `{"platform":"node","message":"javascript"}` {
		t.Error("a server event was rewritten")
	}
}

/*===== Watching =====*/

// newTestWatcher is a watcher on a temporary database that mails the fake server. Its disk limits can't be reached, so
// only the checks a test sets up find anything.
func newTestWatcher(t *testing.T, st *store, smtpServer *fakeSMTP, configure func(*watchConfig)) *watcher {
	t.Helper()
	base, _ := url.Parse("http://localhost:8000")
	cfg := config{
		DataDir:       t.TempDir(),
		AllowedOrigin: "https://site.example",
		BaseURL:       base,
		Mail:          smtpServer.config(),
		Watch:         watchConfig{Errors: 10, Slow: 20, DiskWarn: 100, DiskSevere: 100, SummaryHour: 8},
	}
	configure(&cfg.Watch)
	return newWatcher(st, cfg, slog.New(slog.NewTextHandler(io.Discard, nil)))
}

func subjects(t *testing.T, mails []string) []string {
	t.Helper()
	var out []string
	for _, raw := range mails {
		m, err := mail.ReadMessage(strings.NewReader(raw))
		if err != nil {
			t.Fatal(err)
		}
		subject, _ := new(mime.WordDecoder).DecodeHeader(m.Header.Get("Subject"))
		out = append(out, subject)
	}
	return out
}

// A site that stops answering is mailed once, after three minutes, and once more when it's back, even across a
// restart of the viewer in between.
func TestWatcherMailsADownSiteOnceAndWhenItIsOver(t *testing.T) {
	var status atomic.Int32
	status.Store(http.StatusServiceUnavailable)
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(int(status.Load()))
	}))
	t.Cleanup(app.Close)
	healthURL, _ := url.Parse(app.URL + "/healthz")
	smtpServer := newFakeSMTP(t)
	st := testStore(t)
	watch := func(w *watchConfig) { w.HealthURL = healthURL }
	ctx := context.Background()
	now := time.Now()

	w := newTestWatcher(t, st, smtpServer, watch)
	for minute := 1; minute <= 4; minute++ {
		w.tick(ctx, now.Add(time.Duration(minute)*time.Minute), minute)
	}
	got := subjects(t, smtpServer.received())
	if len(got) != 1 || !strings.HasPrefix(got[0], "[site.example] Site: down for 3 minutes") {
		t.Fatalf("mails while down = %q, want one", got)
	}

	// A restart: the first failure after it changes nothing, and the site answering ends the alert.
	w = newTestWatcher(t, st, smtpServer, watch)
	w.tick(ctx, now.Add(5*time.Minute), 1)
	status.Store(http.StatusOK)
	w.tick(ctx, now.Add(6*time.Minute), 2)
	got = subjects(t, smtpServer.received())
	if len(got) != 2 || got[1] != "[site.example] Site is back to normal" {
		t.Fatalf("mails = %q, want the alert and its end", got)
	}
	if open, _ := st.openAlert(ctx, "site"); open != nil {
		t.Errorf("the alert is still open: %+v", open)
	}
}

// Too many server errors is worth knowing, not a mail of its own: it waits for the daily summary, which goes to the
// first address only and lists the new kind of error.
func TestWatcherKeepsWarningsForTheDailySummary(t *testing.T) {
	smtpServer := newFakeSMTP(t)
	st := testStore(t)
	ctx := context.Background()
	now := time.Now()
	var rows []eventRow
	for i := range 11 {
		rows = append(rows, eventRow{ID: fmt.Sprintf("%032x", i+1), ReceivedAt: now.Add(-time.Minute).UnixMilli(),
			Kind: "error", Level: "error", Platform: "node", Title: "Error: storage is down", GroupKey: "storage",
			Payload: compressPayload([]byte("{}"))})
	}
	if err := st.insert(rows); err != nil {
		t.Fatal(err)
	}

	w := newTestWatcher(t, st, smtpServer, func(*watchConfig) {})
	w.tick(ctx, now, 0)
	if mails := smtpServer.received(); len(mails) != 0 {
		t.Fatalf("a warning was mailed at once: %q", subjects(t, mails))
	}
	if open, _ := st.openAlert(ctx, "errors"); open == nil || open.Severity != warning {
		t.Fatalf("errors alert = %+v, want an open warning", open)
	}

	_ = st.setMetaValue(ctx, "summary_sent_at", now.Add(-48*time.Hour).UnixMilli())
	w.summaryIfDue(ctx, now)
	mails := smtpServer.received()
	if len(mails) != 1 {
		t.Fatalf("%d summaries, want 1", len(mails))
	}
	m, _ := mail.ReadMessage(strings.NewReader(mails[0]))
	body, _ := io.ReadAll(quotedprintable.NewReader(m.Body))
	if to := m.Header.Get("To"); to != "admin@example.com" {
		t.Errorf("summary To = %q, want the first address", to)
	}
	for _, want := range []string{"Server errors: 11 in 10 minutes", "Error: storage is down (11 times)",
		"http://localhost:8000/events/" + rows[0].ID} {
		if !strings.Contains(string(body), want) {
			t.Errorf("summary lacks %q:\n%s", want, body)
		}
	}
}
