package main

import (
	"bufio"
	"context"
	"io"
	"mime/quotedprintable"
	"net"
	"net/mail"
	"strings"
	"sync"
	"testing"
)

/*===== A Fake Mail Server =====*/

// fakeSMTP accepts mail without encryption or a password (security `none`) and keeps what it received.
type fakeSMTP struct {
	listener net.Listener
	mu       sync.Mutex
	messages []string
}

func newFakeSMTP(t *testing.T) *fakeSMTP {
	t.Helper()
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	f := &fakeSMTP{listener: listener}
	t.Cleanup(func() { listener.Close() })
	go func() {
		for {
			conn, err := listener.Accept()
			if err != nil {
				return
			}
			go f.serve(conn)
		}
	}()
	return f
}

func (f *fakeSMTP) serve(conn net.Conn) {
	defer conn.Close()
	r := bufio.NewReader(conn)
	reply := func(line string) { _, _ = io.WriteString(conn, line+"\r\n") }
	reply("220 fake")
	for {
		line, err := r.ReadString('\n')
		if err != nil {
			return
		}
		switch command := strings.ToUpper(strings.TrimSpace(line)); {
		case strings.HasPrefix(command, "EHLO"), strings.HasPrefix(command, "HELO"):
			reply("250 fake")
		case command == "DATA":
			reply("354 go on")
			var data strings.Builder
			for {
				l, err := r.ReadString('\n')
				if err != nil {
					return
				}
				if l == ".\r\n" {
					break
				}
				data.WriteString(l)
			}
			f.mu.Lock()
			f.messages = append(f.messages, data.String())
			f.mu.Unlock()
			reply("250 kept")
		case command == "QUIT":
			reply("221 bye")
			return
		default:
			reply("250 ok")
		}
	}
}

func (f *fakeSMTP) received() []string {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]string(nil), f.messages...)
}

// config is a mail account on this server.
func (f *fakeSMTP) config() *mailConfig {
	addr := f.listener.Addr().(*net.TCPAddr)
	return &mailConfig{
		Host: "127.0.0.1", Port: addr.Port, Security: "none",
		From: "errors@example.com", To: []string{"admin@example.com", "dev@example.com"},
	}
}

/*===== Message =====*/

// An error's title is chosen by whoever holds the public ingest key, and becomes the subject: it must not be able to
// add a header (a Bcc to themselves) or end the headers early.
func TestMailSubjectCannotAddHeaders(t *testing.T) {
	server := newFakeSMTP(t)
	cfg := server.config()
	if err := cfg.send(context.Background(), "boom\r\nBcc: attacker@example.com\r\n\r\nhello", "body"); err != nil {
		t.Fatal(err)
	}
	got := server.received()
	if len(got) != 1 {
		t.Fatalf("%d mails, want 1", len(got))
	}
	msg, err := mail.ReadMessage(strings.NewReader(got[0]))
	if err != nil {
		t.Fatal(err)
	}
	if bcc := msg.Header.Get("Bcc"); bcc != "" {
		t.Errorf("the subject added a Bcc header: %q", bcc)
	}
	if subject := msg.Header.Get("Subject"); !strings.Contains(subject, "boom Bcc: attacker@example.com hello") {
		t.Errorf("subject = %q, want the title on one line", subject)
	}
	body, _ := io.ReadAll(quotedprintable.NewReader(msg.Body))
	if strings.TrimSpace(string(body)) != "body" {
		t.Errorf("body = %q", body)
	}
}
