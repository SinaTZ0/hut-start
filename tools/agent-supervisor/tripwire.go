package main

import (
	"io"
	"net/http"
	"strings"
)

/*===== Leak Tripwire =====*/
// The model key never enters a box, so it should never come out of one. If it does (in a tool's output, the agent's
// text, a diff), something got past the gateway. The app sends every event it reads from a box here before it stores
// or shows it, and on a hit blocks the chat and stops its box (the prototype's `tripwire.server.ts`). The scan is
// here, not in the app, so the key stays in the supervisor and the gateway only.

// keyWindow is how many characters of the key count as a match: long enough to be the key, short enough to catch a
// part of it.
const keyWindow = 12

// keyWindows is every keyWindow-long run of the key's secret part. The `sk-` prefix is left out: it starts every key,
// so it alone would match any key mentioned anywhere.
func keyWindows(key string) []string {
	secret := strings.TrimPrefix(key, "sk-")
	if len(secret) <= keyWindow {
		return []string{secret}
	}
	windows := make([]string, 0, len(secret)-keyWindow+1)
	for i := 0; i+keyWindow <= len(secret); i++ {
		windows = append(windows, secret[i:i+keyWindow])
	}
	return windows
}

// containsKey says whether text holds any part of the key.
func containsKey(text string, windows []string) bool {
	for _, window := range windows {
		if window != "" && strings.Contains(text, window) {
			return true
		}
	}
	return false
}

// readerContainsKey scans a stream in chunks, each carrying the previous one's last keyWindow-1 bytes, so a match
// split across two reads is still found and no event is too large to scan.
func readerContainsKey(reader io.Reader, windows []string) (bool, error) {
	buffer := make([]byte, 64<<10)
	carry := ""
	for {
		n, err := reader.Read(buffer)
		if n > 0 {
			text := carry + string(buffer[:n])
			if containsKey(text, windows) {
				return true, nil
			}
			carry = text[max(0, len(text)-(keyWindow-1)):]
		}
		if err == io.EOF {
			return false, nil
		}
		if err != nil {
			return false, err
		}
	}
}

// handleTripwire answers `{"leak": bool}` for the body, an event as the app read it. Only the answer leaves: never
// the key or which part matched.
func (s *supervisor) handleTripwire(w http.ResponseWriter, r *http.Request) {
	leak, err := readerContainsKey(r.Body, s.keyWindows)
	if err != nil {
		writeError(w, http.StatusBadRequest, "couldn't read the event")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"leak": leak})
}
