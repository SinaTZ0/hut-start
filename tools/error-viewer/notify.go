package main

import (
	"context"
	"fmt"
	"log/slog"
	"net/url"
	"strings"
	"time"
)

/*===== Notifications =====*/

// notifier mails the alert addresses (MAIL_TO) when a kind of error shows up that is new, or back after notifyQuiet of
// silence. The store's writer decides which events those are (worthAnnouncing); a kind that keeps failing is announced
// once, not once per event.
type notifier struct {
	mail  mailConfig
	base  *url.URL
	limit *rateLimiter
	queue chan eventRow
	done  chan struct{}
	log   *slog.Logger
	// Stops a send in flight at shutdown, so a mail server that doesn't answer can't hold the process.
	ctx context.Context
}

const (
	// Five mails at once, then one a minute: an incident that breaks everything must not flood the inbox. What was
	// held back is counted in the next mail.
	notifyPerMinute = 1
	notifyBurst     = 5
	notifyQueue     = 50
)

func newNotifier(ctx context.Context, cfg config, log *slog.Logger) *notifier {
	n := &notifier{
		mail:  *cfg.Mail,
		base:  cfg.BaseURL,
		limit: newRateLimiter(notifyPerMinute, notifyBurst),
		queue: make(chan eventRow, notifyQueue),
		done:  make(chan struct{}),
		log:   log,
		ctx:   ctx,
	}
	go n.run()
	return n
}

// offer queues an event for a message and never blocks the store's writer: with the queue full, the event is only
// not announced.
func (n *notifier) offer(row eventRow) {
	select {
	case n.queue <- row:
	default:
	}
}

// close stops the sender. Call it after the store has closed, since the store's writer calls offer.
func (n *notifier) close() {
	close(n.queue)
	<-n.done
}

func (n *notifier) run() {
	defer close(n.done)
	held := 0
	for row := range n.queue {
		if ok, _ := n.limit.take("", 1, time.Now()); !ok {
			held++
			continue
		}
		if err := n.mail.send(n.ctx, n.subject(row), n.text(row, held)); err != nil {
			if n.ctx.Err() == nil {
				n.log.Warn("could not mail a notification", "err", err)
			}
			continue
		}
		held = 0
	}
}

// subject is the mail's subject: the environment and the error's title, cut short.
func (n *notifier) subject(row eventRow) string {
	subject := "New error: " + row.Title
	if row.Environment != "" {
		subject = fmt.Sprintf("[%s] %s", row.Environment, subject)
	}
	return truncateRunes(subject, 150)
}

// text is the mail's body: what failed, where, and the link to the event.
func (n *notifier) text(row eventRow, held int) string {
	var b strings.Builder
	b.WriteString(row.Title)

	details := []string{row.KindLabel()}
	if where := strings.TrimSpace(row.Method + " " + row.Path); where != "" {
		details = append(details, where)
	}
	if row.Release != "" {
		details = append(details, "release "+row.Release)
	}
	b.WriteString("\n" + strings.Join(details, " · "))
	b.WriteString("\n" + n.base.JoinPath("events", row.ID).String())
	if held > 0 {
		fmt.Fprintf(&b, "\n\n%d more new kinds of errors were not announced. See the viewer.", held)
	}
	return b.String()
}

// truncateRunes cuts s to n characters, with an ellipsis when it was longer.
func truncateRunes(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n-1]) + "…"
}
