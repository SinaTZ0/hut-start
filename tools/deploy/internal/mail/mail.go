// Package mail sends the tool's alert mails over SMTP and reads the account they go from (ALERT_SMTP_* and
// ALERT_EMAIL_* in .env, written by `deploy/deploy.sh mail`). The error viewer sends its own alerts from the same
// account with the same code (tools/error-viewer/mail.go); the tool sends its own, since its alerts matter most when
// the rest of the stack is down (docs/deployment.md → Alerts by Email).
package mail

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/tls"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"mime"
	"mime/quotedprintable"
	"net"
	netmail "net/mail"
	"net/smtp"
	"strconv"
	"strings"
	"time"

	"deploy/internal/envfile"
)

// Keys are the settings this package reads and the Email alerts action writes, in .env's order.
var Keys = []string{
	"ALERT_SMTP_HOST", "ALERT_SMTP_PORT", "ALERT_SMTP_SECURITY", "ALERT_SMTP_USER", "ALERT_SMTP_PASSWORD",
	"ALERT_EMAIL_FROM", "ALERT_EMAIL_TO",
}

// Securities are the kinds of connection, each with its usual port: STARTTLS (the server upgrades the connection),
// TLS from the start, or none (a relay inside the network, which never gets the password).
var Securities = []string{"starttls", "tls", "none"}

// Config is the account alerts are sent from.
type Config struct {
	Host     string
	Port     int
	Security string
	User     string
	Password string
	From     string
	To       []string
}

// DefaultPort is the usual port for a kind of security.
func DefaultPort(security string) int {
	switch security {
	case "tls":
		return 465
	case "none":
		return 25
	default:
		return 587
	}
}

/*===== Settings =====*/

// FromEnv reads the account from .env. ok is false when no host is set: alerts are off.
func FromEnv(envPath string) (cfg Config, ok bool) {
	get := func(key string) string { return envfile.Get(envPath, key) }
	cfg.Host = get("ALERT_SMTP_HOST")
	if cfg.Host == "" {
		return Config{}, false
	}
	cfg.Security = get("ALERT_SMTP_SECURITY")
	if cfg.Security == "" {
		cfg.Security = "starttls"
	}
	cfg.Port, _ = strconv.Atoi(get("ALERT_SMTP_PORT"))
	if cfg.Port == 0 {
		cfg.Port = DefaultPort(cfg.Security)
	}
	cfg.User = get("ALERT_SMTP_USER")
	password, _ := base64.StdEncoding.DecodeString(get("ALERT_SMTP_PASSWORD"))
	cfg.Password = string(password)
	cfg.From = get("ALERT_EMAIL_FROM")
	cfg.To, _ = ParseAddresses(get("ALERT_EMAIL_TO"))
	return cfg, true
}

// Values are the settings as .env holds them. The password is base64, so a `$`, `#`, quote or space in it reaches the
// error viewer as typed: Compose reads those itself in a plain value, and the tool refuses them in stack settings.
func (c Config) Values() map[string]string {
	return map[string]string{
		"ALERT_SMTP_HOST":     c.Host,
		"ALERT_SMTP_PORT":     strconv.Itoa(c.Port),
		"ALERT_SMTP_SECURITY": c.Security,
		"ALERT_SMTP_USER":     c.User,
		"ALERT_SMTP_PASSWORD": base64.StdEncoding.EncodeToString([]byte(c.Password)),
		"ALERT_EMAIL_FROM":    c.From,
		"ALERT_EMAIL_TO":      strings.Join(c.To, ","),
	}
}

// ParseAddresses reads a comma-separated list of plain addresses (`alerts@example.com`), the form .env keeps. Display
// names are refused: Compose reads their quotes and spaces its own way.
func ParseAddresses(list string) ([]string, error) {
	var out []string
	for part := range strings.SplitSeq(list, ",") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		parsed, err := netmail.ParseAddress(part)
		if err != nil || parsed.Name != "" || parsed.Address != part {
			return nil, fmt.Errorf("%q isn't a plain email address like alerts@example.com", part)
		}
		out = append(out, part)
	}
	if len(out) == 0 {
		return nil, errors.New("no address given")
	}
	return out, nil
}

/*===== Sending =====*/

// timeout bounds a whole send: a mail server that stops answering must not hold the tool, or cron's run of it.
const timeout = 30 * time.Second

// Send delivers one plain-text mail to every recipient.
func (c Config) Send(subject, body string) error {
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()
	addr := net.JoinHostPort(c.Host, strconv.Itoa(c.Port))
	dialer := &net.Dialer{}
	var conn net.Conn
	var err error
	if c.Security == "tls" {
		conn, err = (&tls.Dialer{NetDialer: dialer, Config: &tls.Config{ServerName: c.Host}}).DialContext(ctx, "tcp", addr)
	} else {
		conn, err = dialer.DialContext(ctx, "tcp", addr)
	}
	if err != nil {
		return err
	}
	deadline, _ := ctx.Deadline()
	_ = conn.SetDeadline(deadline)

	client, err := smtp.NewClient(conn, c.Host)
	if err != nil {
		conn.Close()
		return err
	}
	defer client.Close()
	if err := client.Hello("localhost"); err != nil {
		return err
	}
	if c.Security == "starttls" {
		if ok, _ := client.Extension("STARTTLS"); !ok {
			return errors.New("the mail server doesn't offer STARTTLS: choose tls or none")
		}
		if err := client.StartTLS(&tls.Config{ServerName: c.Host}); err != nil {
			return err
		}
	}
	// Go's PlainAuth refuses to send the password over a connection that isn't encrypted.
	if c.User != "" {
		if err := client.Auth(smtp.PlainAuth("", c.User, c.Password, c.Host)); err != nil {
			return err
		}
	}
	if err := client.Mail(c.From); err != nil {
		return err
	}
	for _, to := range c.To {
		if err := client.Rcpt(to); err != nil {
			return fmt.Errorf("%s: %w", to, err)
		}
	}
	w, err := client.Data()
	if err != nil {
		return err
	}
	if _, err := w.Write(c.message(subject, body)); err != nil {
		return err
	}
	if err := w.Close(); err != nil {
		return err
	}
	return client.Quit()
}

// message is the mail itself: headers, then the body as quoted-printable UTF-8. Line breaks in the subject are
// removed, so nothing in it can add a header.
func (c Config) message(subject, body string) []byte {
	subject = strings.Join(strings.Fields(subject), " ")
	id := make([]byte, 12)
	_, _ = rand.Read(id)
	domain := c.From[strings.LastIndexByte(c.From, '@')+1:]

	var b bytes.Buffer
	fmt.Fprintf(&b, "From: %s\r\n", c.From)
	fmt.Fprintf(&b, "To: %s\r\n", strings.Join(c.To, ", "))
	fmt.Fprintf(&b, "Subject: %s\r\n", mime.QEncoding.Encode("utf-8", subject))
	fmt.Fprintf(&b, "Date: %s\r\n", time.Now().Format(time.RFC1123Z))
	fmt.Fprintf(&b, "Message-ID: <%s@%s>\r\n", hex.EncodeToString(id), domain)
	b.WriteString("MIME-Version: 1.0\r\n")
	b.WriteString("Content-Type: text/plain; charset=utf-8\r\n")
	b.WriteString("Content-Transfer-Encoding: quoted-printable\r\n")
	// Sent by a program (RFC 3834), so nobody's vacation reply answers it.
	b.WriteString("Auto-Submitted: auto-generated\r\n\r\n")
	qp := quotedprintable.NewWriter(&b)
	_, _ = qp.Write([]byte(strings.ReplaceAll(strings.ReplaceAll(body, "\r\n", "\n"), "\n", "\r\n")))
	_ = qp.Close()
	return b.Bytes()
}
