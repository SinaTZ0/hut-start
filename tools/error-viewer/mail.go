package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/tls"
	"encoding/hex"
	"errors"
	"fmt"
	"mime"
	"mime/quotedprintable"
	"net"
	"net/mail"
	"net/smtp"
	"strconv"
	"strings"
	"time"
)

/*===== Mail =====*/

// mailConfig is the SMTP account the viewer sends its alerts from (SMTP_* and MAIL_*). The deploy tool's Email alerts
// action writes the same settings and sends a test mail before it saves them (docs/deployment.md → Alerts by Email).
type mailConfig struct {
	Host string
	Port int
	// starttls (the server upgrades the connection, port 587), tls (encrypted from the start, port 465) or none (a
	// relay inside the network, port 25, which never takes the password).
	Security string
	User     string
	Password string
	From     string
	To       []string
}

// mailTimeout bounds a whole send: a mail server that stops answering must not hold the sender.
const mailTimeout = 30 * time.Second

// defaultPort is the usual port for each kind of security.
func defaultPort(security string) int {
	switch security {
	case "tls":
		return 465
	case "none":
		return 25
	default:
		return 587
	}
}

// parseAddresses reads a comma-separated list of plain addresses (`alerts@example.com`). Display names are refused:
// the value goes through Compose, which reads quotes and spaces its own way.
func parseAddresses(list string) ([]string, error) {
	var out []string
	for part := range strings.SplitSeq(list, ",") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		parsed, err := mail.ParseAddress(part)
		if err != nil || parsed.Name != "" || parsed.Address != part {
			return nil, fmt.Errorf("%q isn't a plain email address", part)
		}
		out = append(out, part)
	}
	if len(out) == 0 {
		return nil, errors.New("no address")
	}
	return out, nil
}

// send delivers one plain-text mail to every recipient.
func (m mailConfig) send(ctx context.Context, subject, body string) error {
	ctx, cancel := context.WithTimeout(ctx, mailTimeout)
	defer cancel()
	addr := net.JoinHostPort(m.Host, strconv.Itoa(m.Port))
	dialer := &net.Dialer{}
	var conn net.Conn
	var err error
	if m.Security == "tls" {
		conn, err = (&tls.Dialer{NetDialer: dialer, Config: &tls.Config{ServerName: m.Host}}).DialContext(ctx, "tcp", addr)
	} else {
		conn, err = dialer.DialContext(ctx, "tcp", addr)
	}
	if err != nil {
		return err
	}
	deadline, _ := ctx.Deadline()
	_ = conn.SetDeadline(deadline)
	// A cancelled context (shutdown) closes the connection, which ends whatever step is waiting on it.
	stop := context.AfterFunc(ctx, func() { _ = conn.Close() })
	defer stop()

	client, err := smtp.NewClient(conn, m.Host)
	if err != nil {
		conn.Close()
		return err
	}
	defer client.Close()
	if err := client.Hello("localhost"); err != nil {
		return err
	}
	if m.Security == "starttls" {
		if ok, _ := client.Extension("STARTTLS"); !ok {
			return errors.New("the mail server doesn't offer STARTTLS: choose tls or none")
		}
		if err := client.StartTLS(&tls.Config{ServerName: m.Host}); err != nil {
			return err
		}
	}
	// Go's PlainAuth refuses to send the password over a connection that isn't encrypted, so `none` with a user fails
	// here instead of leaking it.
	if m.User != "" {
		if err := client.Auth(smtp.PlainAuth("", m.User, m.Password, m.Host)); err != nil {
			return err
		}
	}
	if err := client.Mail(m.From); err != nil {
		return err
	}
	for _, to := range m.To {
		if err := client.Rcpt(to); err != nil {
			return fmt.Errorf("%s: %w", to, err)
		}
	}
	w, err := client.Data()
	if err != nil {
		return err
	}
	if _, err := w.Write(m.message(subject, body)); err != nil {
		return err
	}
	if err := w.Close(); err != nil {
		return err
	}
	return client.Quit()
}

// message is the mail itself: headers, then the body as quoted-printable UTF-8.
//
// The subject comes from an error's title, which anyone with the public ingest key can choose. Line breaks are
// removed and it's encoded as RFC 2047, so it can't add a header of its own.
func (m mailConfig) message(subject, body string) []byte {
	subject = strings.Join(strings.Fields(subject), " ")
	id := make([]byte, 12)
	_, _ = rand.Read(id)
	domain := m.From[strings.LastIndexByte(m.From, '@')+1:]

	var b bytes.Buffer
	fmt.Fprintf(&b, "From: %s\r\n", m.From)
	fmt.Fprintf(&b, "To: %s\r\n", strings.Join(m.To, ", "))
	fmt.Fprintf(&b, "Subject: %s\r\n", mime.QEncoding.Encode("utf-8", subject))
	fmt.Fprintf(&b, "Date: %s\r\n", time.Now().Format(time.RFC1123Z))
	fmt.Fprintf(&b, "Message-ID: <%s@%s>\r\n", hex.EncodeToString(id), domain)
	b.WriteString("MIME-Version: 1.0\r\n")
	b.WriteString("Content-Type: text/plain; charset=utf-8\r\n")
	b.WriteString("Content-Transfer-Encoding: quoted-printable\r\n")
	// Tells mail servers and autoresponders this was sent by a program (RFC 3834), so nobody's vacation reply answers.
	b.WriteString("Auto-Submitted: auto-generated\r\n\r\n")
	qp := quotedprintable.NewWriter(&b)
	_, _ = qp.Write([]byte(strings.ReplaceAll(strings.ReplaceAll(body, "\r\n", "\n"), "\n", "\r\n")))
	_ = qp.Close()
	return b.Bytes()
}
