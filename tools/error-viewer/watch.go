package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"syscall"
	"time"
	// The image is `scratch`, with no zone files: WATCH_TIME_ZONE needs Go's own copy.
	_ "time/tzdata"
)

/*===== Watching =====*/
// The viewer watches the site as well as storing its errors: the app's /healthz and the image store each minute, and
// the disk, the server errors and the slow requests every five. A severe problem (the site or the store down, the
// disk nearly full) is mailed to every alert address at once, and again when it's over; the rest waits for the daily
// summary, which goes to the first address and also shows the watcher is alive. Each problem is a row in `alerts`, so
// a restart neither mails it again nor forgets to say it's over. README.md → Watching.

// watchConfig is what's watched and the limits (WATCH_*). In production the deploy tool's Email alerts action sets
// the limits (ALERT_LIMIT_* in .env).
type watchConfig struct {
	// The app's /healthz (its database included) and the image store's; nil leaves the check out.
	HealthURL  *url.URL
	StorageURL *url.URL
	// More server errors or slow requests than this within watchWindow is worth knowing.
	Errors int
	Slow   int
	// Percent of the disk used: worth knowing, then severe.
	DiskWarn   int
	DiskSevere int
	// When the daily summary goes out: this hour in Location.
	SummaryHour int
	Location    *time.Location
}

const (
	watchWindow = 10 * time.Minute
	// Failed health checks in a row, one a minute, before the site counts as down: a deploy or a restart takes less.
	downAfter = 3
	// Over alerts are kept this long for the page; open ones until they end.
	alertKeep = 90 * 24 * time.Hour
	// A summary that couldn't be sent is tried again after this.
	summaryRetry = 30 * time.Minute
)

// Severities. An empty one is a check that passes.
const (
	warning = "warning"
	severe  = "severe"
)

// finding is one run of a check.
type finding struct {
	Severity string
	// The problem in words, for the mail and the page; empty when there's none.
	Text string
	// What the check saw, shown on the page either way.
	Detail string
	// Not decided yet (a first failed health check, a count that couldn't be read): changes no alert.
	Pending bool
}

type check struct {
	Name  string
	Label string
	// Runs every this many minutes.
	Every int
	Run   func(ctx context.Context, now time.Time) finding
}

// checkStatus is a check's last run, for the page.
type checkStatus struct {
	Label     string
	Severity  string
	Detail    string
	Pending   bool
	CheckedAt int64
}

type watcher struct {
	store   *store
	cfg     watchConfig
	mail    *mailConfig
	base    *url.URL
	site    string
	dataDir string
	client  *http.Client
	log     *slog.Logger
	checks  []check
	// Health checks failed in a row, per check. Only the watch goroutine touches it.
	failures map[string]int
	// When a summary that failed may be tried again.
	summaryAfter time.Time

	mu     sync.Mutex
	status map[string]checkStatus
}

func newWatcher(st *store, cfg config, log *slog.Logger) *watcher {
	w := &watcher{
		store:    st,
		cfg:      cfg.Watch,
		mail:     cfg.Mail,
		base:     cfg.BaseURL,
		site:     siteName(cfg),
		dataDir:  cfg.DataDir,
		client:   &http.Client{Timeout: 10 * time.Second},
		log:      log,
		failures: map[string]int{},
		status:   map[string]checkStatus{},
	}
	if w.cfg.Location == nil {
		w.cfg.Location = time.UTC
	}
	if u := cfg.Watch.HealthURL; u != nil {
		// The app's /healthz answers 200 only when it can query the database.
		w.checks = append(w.checks, check{"site", "Site", 1, w.health("site", u, func(code int) bool { return code == 200 })})
	}
	if u := cfg.Watch.StorageURL; u != nil {
		// Any answer short of a server error: the store is up, whatever it thinks of an anonymous request.
		w.checks = append(w.checks, check{"storage", "Image store", 1, w.health("storage", u, func(code int) bool {
			return code < 500
		})})
	}
	w.checks = append(w.checks,
		check{"disk", "Disk", 5, w.disk},
		check{"errors", "Server errors", 5, w.count(serverErrors, cfg.Watch.Errors)},
		check{"slow", "Slow requests", 5, w.count(slowRequests, cfg.Watch.Slow)},
	)
	return w
}

// siteName names the site in a mail's subject: the host of the app's origin.
func siteName(cfg config) string {
	first, _, _ := strings.Cut(cfg.AllowedOrigin, ",")
	if u, err := url.Parse(strings.TrimSpace(first)); err == nil && u.Host != "" {
		return u.Host
	}
	return cfg.BaseURL.Host
}

// run checks at once, then every minute, until ctx ends.
func (w *watcher) run(ctx context.Context) {
	w.tick(ctx, time.Now(), 0)
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	for n := 1; ; n++ {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			w.tick(ctx, now, n)
		}
	}
}

// tick runs the checks due in minute n (all of them in minute 0), records what they found and sends the daily
// summary when it's due.
func (w *watcher) tick(ctx context.Context, now time.Time, n int) {
	for _, c := range w.checks {
		if n%c.Every != 0 {
			continue
		}
		f := c.Run(ctx, now)
		if ctx.Err() != nil {
			return
		}
		w.mu.Lock()
		w.status[c.Name] = checkStatus{c.Label, f.Severity, f.Detail, f.Pending, now.UnixMilli()}
		w.mu.Unlock()
		w.record(ctx, c, f, now)
	}
	w.summaryIfDue(ctx, now)
}

/*===== Checks =====*/

// health asks a URL and counts the failures in a row; the downAfter-th makes it severe.
func (w *watcher) health(name string, u *url.URL, healthy func(int) bool) func(context.Context, time.Time) finding {
	return func(ctx context.Context, _ time.Time) finding {
		problem := w.probe(ctx, u, healthy)
		if problem == "" {
			w.failures[name] = 0
			return finding{Detail: "answers"}
		}
		w.failures[name]++
		n := w.failures[name]
		if n < downAfter {
			return finding{Pending: true, Detail: fmt.Sprintf("%s (%d of %d failures before it counts as down)", problem,
				n, downAfter)}
		}
		text := fmt.Sprintf("down for %d minutes (%s)", n, problem)
		return finding{Severity: severe, Text: text, Detail: text}
	}
}

// probe is empty when u answered as healthy, else what went wrong.
func (w *watcher) probe(ctx context.Context, u *url.URL, healthy func(int) bool) string {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u.String(), nil)
	if err != nil {
		return err.Error()
	}
	res, err := w.client.Do(req)
	if err != nil {
		var urlErr *url.Error
		if errors.As(err, &urlErr) {
			err = urlErr.Err
		}
		return "no answer (" + err.Error() + ")"
	}
	res.Body.Close()
	if !healthy(res.StatusCode) {
		return u.Path + " answered " + res.Status
	}
	return ""
}

// disk is how full the disk under DATA_DIR is: in production, the viewer's Docker volume, so the disk Docker keeps
// the database, the images and every volume on.
func (w *watcher) disk(context.Context, time.Time) finding {
	var fs syscall.Statfs_t
	if err := syscall.Statfs(w.dataDir, &fs); err != nil || fs.Blocks == 0 {
		return finding{Pending: true, Detail: "unknown"}
	}
	// Counted as `df` does: of the space an ordinary user can fill, leaving out root's reserve.
	used, avail := fs.Blocks-fs.Bfree, fs.Bavail
	percent := int((used*100 + used + avail - 1) / (used + avail))
	detail := fmt.Sprintf("%d%% used, %s free", percent, humanBytes(int64(avail)*int64(fs.Bsize)))
	switch {
	case percent >= w.cfg.DiskSevere:
		return finding{Severity: severe, Text: "nearly full, " + detail, Detail: detail}
	case percent >= w.cfg.DiskWarn:
		return finding{Severity: warning, Text: "filling up, " + detail, Detail: detail}
	}
	return finding{Detail: detail}
}

// count is a check on how many events of a sort arrived within watchWindow; more than limit is worth knowing.
func (w *watcher) count(where string, limit int) func(context.Context, time.Time) finding {
	return func(ctx context.Context, now time.Time) finding {
		n, err := w.store.countSince(ctx, where, now.Add(-watchWindow))
		if err != nil {
			w.log.Warn("could not count events", "err", err)
			return finding{Pending: true, Detail: "couldn't count them"}
		}
		detail := fmt.Sprintf("%d in the last %d minutes", n, int(watchWindow.Minutes()))
		if n > limit {
			return finding{Severity: warning, Text: fmt.Sprintf("%d in %d minutes, more than %d", n,
				int(watchWindow.Minutes()), limit), Detail: detail}
		}
		return finding{Detail: detail}
	}
}

// The events the counts cover. A server error is an error the server reported: the app reports each one it answers
// with a 5xx, and a browser's own errors don't say the server is in trouble.
const (
	serverErrors = "kind = 'error' and level in ('error', 'fatal') and coalesce(platform, '') <> 'javascript'"
	slowRequests = "kind = 'slow'"
)

/*===== Alerts =====*/

// record turns a finding into the check's alert: opens one for a new problem, ends it when the problem is over or
// changed severity, and mails what's severe.
func (w *watcher) record(ctx context.Context, c check, f finding, now time.Time) {
	if f.Pending {
		return
	}
	open, err := w.store.openAlert(ctx, c.Name)
	if err != nil {
		w.log.Warn("could not read the open alert", "check", c.Name, "err", err)
		return
	}
	if open != nil && open.Severity != f.Severity {
		if err := w.store.endAlert(ctx, open.ID, now); err != nil {
			w.log.Warn("could not end an alert", "check", c.Name, "err", err)
			return
		}
		if open.MailedAt > 0 {
			w.mailOver(ctx, c, *open, f, now)
		}
		open = nil
	}
	if f.Severity == "" {
		return
	}

	if open == nil {
		a := alertRow{Check: c.Name, Severity: f.Severity, Text: f.Text, StartedAt: now.UnixMilli()}
		if a.ID, err = w.store.startAlert(ctx, a); err != nil {
			w.log.Warn("could not store an alert", "check", c.Name, "err", err)
			return
		}
		open = &a
		w.log.Warn("problem found", "check", c.Name, "severity", f.Severity, "text", f.Text)
	} else if open.Text != f.Text {
		open.Text = f.Text
		_ = w.store.setAlertText(ctx, open.ID, f.Text)
	}
	// A severe alert whose mail didn't go out is tried again at the check's next run.
	if f.Severity == severe && open.MailedAt == 0 && w.mail != nil {
		w.mailProblem(ctx, c, *open)
	}
}

func (w *watcher) mailProblem(ctx context.Context, c check, a alertRow) {
	subject := fmt.Sprintf("[%s] %s: %s", w.site, c.Label, a.Text)
	body := fmt.Sprintf("%s: %s.\n\nSince %s. Another mail follows when it's over.\n\nThe watcher: %s", c.Label, a.Text,
		w.clock(a.StartedAt), w.base.JoinPath("watch"))
	err := w.mail.send(ctx, clip(subject, 150), body)
	if err != nil {
		w.log.Warn("could not mail an alert", "check", c.Name, "err", err)
		_ = w.store.setAlertMailed(ctx, a.ID, "mailed_at", 0, err.Error())
		return
	}
	_ = w.store.setAlertMailed(ctx, a.ID, "mailed_at", time.Now().UnixMilli(), "")
}

// mailOver says a mailed problem is over, or no longer severe. It's tried once: a lost "over" mail only leaves the
// reader to find the problem gone on the page.
func (w *watcher) mailOver(ctx context.Context, c check, a alertRow, current finding, at time.Time) {
	if w.mail == nil {
		return
	}
	state, now := "is back to normal", "Now: "+current.Detail+"."
	if current.Severity != "" {
		state, now = "is no longer severe", "Now: "+current.Text+"."
	}
	subject := fmt.Sprintf("[%s] %s %s", w.site, c.Label, state)
	body := fmt.Sprintf("%s %s after %s.\n\nIt was %s, from %s to %s.\n%s\n\nThe watcher: %s", c.Label, state,
		duration(at.Sub(time.UnixMilli(a.StartedAt))), a.Text, w.clock(a.StartedAt), w.clock(at.UnixMilli()), now,
		w.base.JoinPath("watch"))
	if err := w.mail.send(ctx, subject, body); err != nil {
		w.log.Warn("could not mail that an alert is over", "check", c.Name, "err", err)
		_ = w.store.setAlertMailed(ctx, a.ID, "over_mailed_at", 0, err.Error())
		return
	}
	_ = w.store.setAlertMailed(ctx, a.ID, "over_mailed_at", time.Now().UnixMilli(), "")
}

/*===== Daily Summary =====*/

// summaryIfDue sends the summary of the day before once SummaryHour has passed today. The time of the last one is
// kept in `meta`, so a restart neither sends it twice nor skips it. A first start sends none until the next one.
func (w *watcher) summaryIfDue(ctx context.Context, now time.Time) {
	if w.mail == nil || now.Before(w.summaryAfter) {
		return
	}
	local := now.In(w.cfg.Location)
	due := time.Date(local.Year(), local.Month(), local.Day(), w.cfg.SummaryHour, 0, 0, 0, w.cfg.Location)
	if due.After(now) {
		due = due.AddDate(0, 0, -1)
	}
	last, err := w.store.metaValue(ctx, "summary_sent_at")
	if errors.Is(err, sql.ErrNoRows) {
		_ = w.store.setMetaValue(ctx, "summary_sent_at", now.UnixMilli())
		return
	}
	if err != nil || last >= due.UnixMilli() {
		return
	}

	subject, body, err := w.summary(ctx, now)
	if err == nil {
		first := *w.mail
		first.To = first.To[:1]
		err = first.send(ctx, subject, body)
	}
	if err != nil {
		w.log.Warn("could not send the daily summary", "err", err)
		w.summaryAfter = now.Add(summaryRetry)
		return
	}
	_ = w.store.setMetaValue(ctx, "summary_sent_at", now.UnixMilli())
}

// summary is the daily mail: each check now, the problems of the last day, the errors and slow requests it brought
// and the kinds of error seen for the first time.
func (w *watcher) summary(ctx context.Context, now time.Time) (subject, body string, err error) {
	since := now.Add(-24 * time.Hour)
	alerts, err := w.store.alertsSince(ctx, since.UnixMilli(), 50)
	if err != nil {
		return "", "", err
	}
	errorCount, err := w.store.countSince(ctx, serverErrors, since)
	if err != nil {
		return "", "", err
	}
	slowCount, err := w.store.countSince(ctx, slowRequests, since)
	if err != nil {
		return "", "", err
	}
	kinds, err := w.store.newKinds(ctx, since.UnixMilli(), 10)
	if err != nil {
		return "", "", err
	}

	var b strings.Builder
	open := 0
	b.WriteString("Now\n")
	for _, s := range w.statuses() {
		mark := "ok"
		switch {
		case s.Severity != "":
			mark = s.Severity
			open++
		case s.CheckedAt == 0:
			mark = "not checked yet"
		}
		fmt.Fprintf(&b, "  %-14s %-8s %s\n", s.Label, mark, s.Detail)
	}

	b.WriteString("\nThe last 24 hours\n")
	if len(alerts) == 0 {
		b.WriteString("  No problems.\n")
	}
	for _, a := range alerts {
		when := "since " + w.clock(a.StartedAt) + ", still going"
		if a.EndedAt > 0 {
			when = "from " + w.clock(a.StartedAt) + " to " + w.clock(a.EndedAt)
		}
		fmt.Fprintf(&b, "  %-8s %s: %s, %s\n", a.Severity, w.label(a.Check), a.Text, when)
	}
	fmt.Fprintf(&b, "  %s and %s.\n", plural(errorCount, "server error"), plural(slowCount, "slow request"))
	if len(kinds) > 0 {
		b.WriteString("\nNew kinds of errors\n")
		for _, k := range kinds {
			fmt.Fprintf(&b, "  %s (%s)\n  %s\n", clip(strings.Join(strings.Fields(k.Title), " "), 120),
				plural(k.Count, "time"), w.base.JoinPath("events", k.ID))
		}
	}
	fmt.Fprintf(&b, "\nThe watcher: %s\nThe errors: %s\n", w.base.JoinPath("watch"), w.base.JoinPath("/"))

	switch problems := len(alerts) + len(kinds); {
	case problems == 0 && open == 0:
		subject = "all well"
	case problems == 1:
		subject = "1 thing to look at"
	default:
		subject = fmt.Sprintf("%d things to look at", max(problems, open))
	}
	return fmt.Sprintf("[%s] Daily summary: %s", w.site, subject), b.String(), nil
}

/*===== For the Page =====*/

// statuses are the checks' last runs, in the checks' order.
func (w *watcher) statuses() []checkStatus {
	w.mu.Lock()
	defer w.mu.Unlock()
	out := make([]checkStatus, len(w.checks))
	for i, c := range w.checks {
		s, ok := w.status[c.Name]
		if !ok {
			s = checkStatus{Label: c.Label}
		}
		out[i] = s
	}
	return out
}

// label is a check's name as shown.
func (w *watcher) label(name string) string {
	for _, c := range w.checks {
		if c.Name == name {
			return c.Label
		}
	}
	return name
}

// clock is a time as a mail shows it, in the watcher's time zone.
func (w *watcher) clock(ms int64) string {
	return time.UnixMilli(ms).In(w.cfg.Location).Format("2006-01-02 15:04 MST")
}

// nextSummary is when the next daily summary is due.
func (w *watcher) nextSummary(now time.Time) time.Time {
	local := now.In(w.cfg.Location)
	next := time.Date(local.Year(), local.Month(), local.Day(), w.cfg.SummaryHour, 0, 0, 0, w.cfg.Location)
	if !next.After(now) {
		next = next.AddDate(0, 0, 1)
	}
	return next
}

// duration is a length of time in whole minutes, hours and days.
func duration(d time.Duration) string {
	minutes := int(d.Round(time.Minute).Minutes())
	switch {
	case minutes < 1:
		return "less than a minute"
	case minutes < 120:
		return fmt.Sprintf("%d minutes", minutes)
	case minutes < 48*60:
		return fmt.Sprintf("%d hours", minutes/60)
	}
	return fmt.Sprintf("%d days", minutes/(24*60))
}

// plural is n and a noun, with an s unless n is 1.
func plural(n int, noun string) string {
	if n == 1 {
		return "1 " + noun
	}
	return fmt.Sprintf("%d %ss", n, noun)
}

// humanBytes is a size in GB or MB.
func humanBytes(n int64) string {
	if n >= 1<<30 {
		return fmt.Sprintf("%.1f GB", float64(n)/(1<<30))
	}
	return fmt.Sprintf("%d MB", n>>20)
}

/*===== Storage =====*/

// alertRow is one problem a check found, from when it started until it ended (0 while it lasts).
type alertRow struct {
	ID           int64
	Check        string
	Severity     string
	Text         string
	StartedAt    int64
	EndedAt      int64
	MailedAt     int64
	OverMailedAt int64
	MailError    string
}

const alertColumns = `id, check_name, severity, text, started_at, coalesce(ended_at, 0), coalesce(mailed_at, 0),
	coalesce(over_mailed_at, 0), coalesce(mail_error, '')`

func (a *alertRow) columns() []any {
	return []any{&a.ID, &a.Check, &a.Severity, &a.Text, &a.StartedAt, &a.EndedAt, &a.MailedAt, &a.OverMailedAt,
		&a.MailError}
}

// openAlert is the check's alert that hasn't ended, or nil.
func (s *store) openAlert(ctx context.Context, check string) (*alertRow, error) {
	var a alertRow
	err := s.db.QueryRowContext(ctx, "select "+alertColumns+" from alerts where check_name = ? and ended_at is null "+
		"order by id desc limit 1", check).Scan(a.columns()...)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &a, nil
}

func (s *store) startAlert(ctx context.Context, a alertRow) (int64, error) {
	result, err := s.db.ExecContext(ctx, "insert into alerts (check_name, severity, text, started_at) values (?, ?, ?, ?)",
		a.Check, a.Severity, a.Text, a.StartedAt)
	if err != nil {
		return 0, err
	}
	return result.LastInsertId()
}

func (s *store) endAlert(ctx context.Context, id int64, at time.Time) error {
	_, err := s.db.ExecContext(ctx, "update alerts set ended_at = ? where id = ?", at.UnixMilli(), id)
	return err
}

func (s *store) setAlertText(ctx context.Context, id int64, text string) error {
	_, err := s.db.ExecContext(ctx, "update alerts set text = ? where id = ?", text, id)
	return err
}

// setAlertMailed records a sent mail (column mailed_at or over_mailed_at, at > 0) or why it wasn't sent.
func (s *store) setAlertMailed(ctx context.Context, id int64, column string, at int64, mailErr string) error {
	if column != "mailed_at" && column != "over_mailed_at" {
		return fmt.Errorf("not a mail column: %s", column)
	}
	var sent any
	if at > 0 {
		sent = at
	}
	_, err := s.db.ExecContext(ctx, "update alerts set "+column+" = coalesce(?, "+column+"), mail_error = ? where id = ?",
		sent, nullable(mailErr), id)
	return err
}

// alertsSince lists the alerts open at some point since `since` (ms), newest first.
func (s *store) alertsSince(ctx context.Context, since int64, limit int) ([]alertRow, error) {
	rows, err := s.db.QueryContext(ctx, "select "+alertColumns+" from alerts where ended_at is null or ended_at >= ? "+
		"order by started_at desc, id desc limit ?", since, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []alertRow
	for rows.Next() {
		var a alertRow
		if err := rows.Scan(a.columns()...); err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

// countSince counts the events matching `where` (one of the constants above, never input) received since `since`.
func (s *store) countSince(ctx context.Context, where string, since time.Time) (int, error) {
	var n int
	err := s.db.QueryRowContext(ctx, "select count(*) from events where received_at >= ? and "+where,
		since.UnixMilli()).Scan(&n)
	return n, err
}

// newKind is a kind of error first seen in the summary's day: its first event and how many have come.
type newKind struct {
	ID    string
	Title string
	Count int
}

// newKinds lists up to limit kinds of server or browser error whose first stored event arrived since `since` (ms).
func (s *store) newKinds(ctx context.Context, since int64, limit int) ([]newKind, error) {
	// With one min() in the query, SQLite takes the bare columns from the row that holds it: each kind's first event.
	rows, err := s.db.QueryContext(ctx, `
		select id, title, count(*), min(received_at) as first from events
		where group_key is not null and level in ('error', 'fatal')
		group by group_key having first >= ? order by first desc limit ?`, since, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []newKind
	for rows.Next() {
		var k newKind
		var first int64
		if err := rows.Scan(&k.ID, &k.Title, &k.Count, &first); err != nil {
			return nil, err
		}
		out = append(out, k)
	}
	return out, rows.Err()
}

func (s *store) metaValue(ctx context.Context, key string) (int64, error) {
	var v int64
	err := s.db.QueryRowContext(ctx, "select value from meta where key = ?", key).Scan(&v)
	return v, err
}

func (s *store) setMetaValue(ctx context.Context, key string, value int64) error {
	_, err := s.db.ExecContext(ctx, `insert into meta (key, value) values (?, ?)
		on conflict (key) do update set value = excluded.value`, key, value)
	return err
}
