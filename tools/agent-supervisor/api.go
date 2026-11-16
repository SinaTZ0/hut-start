package main

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"
)

/*===== API =====*/
// The app's way in (README.md → The API). Every route but `/healthz` needs the token.

func (s *supervisor) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.Handle("GET /boxes", s.authorized(s.handleList))
	mux.Handle("POST /boxes", s.authorized(s.handleCreate))
	mux.Handle("GET /boxes/{id}", s.authorized(s.withBox(s.getBox)))
	mux.Handle("POST /boxes/{id}/start", s.authorized(s.withBox(s.startBox)))
	mux.Handle("POST /boxes/{id}/stop", s.authorized(s.withBox(s.stopBox)))
	mux.Handle("DELETE /boxes/{id}", s.authorized(s.handleDelete))
	mux.Handle("POST /tripwire", s.authorized(s.handleTripwire))
	return mux
}

// authorized lets a request through only with `Authorization: Bearer <SUPERVISOR_TOKEN>`, compared in constant time.
func (s *supervisor) authorized(next http.HandlerFunc) http.Handler {
	expected := []byte("Bearer " + s.cfg.Token)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		given := []byte(r.Header.Get("Authorization"))
		if subtle.ConstantTimeCompare(given, expected) != 1 {
			writeError(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		next(w, r)
	})
}

func (s *supervisor) handleList(w http.ResponseWriter, r *http.Request) {
	boxes, err := s.listBoxes(r.Context())
	if err != nil {
		writeFailure(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"boxes": boxes})
}

func (s *supervisor) handleCreate(w http.ResponseWriter, r *http.Request) {
	b, err := s.createBox(r.Context())
	if err != nil {
		writeFailure(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, b)
}

func (s *supervisor) handleDelete(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !validID(id) {
		writeError(w, http.StatusNotFound, errNotFound.Error())
		return
	}
	if _, err := s.getBox(r.Context(), id); err != nil {
		writeFailure(w, err)
		return
	}
	s.removeBox(r.Context(), id)
	w.WriteHeader(http.StatusNoContent)
}

// withBox is a handler for one box's action: the id checked, then the box as the action leaves it.
func (s *supervisor) withBox(action func(ctx context.Context, id string) (box, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		if !validID(id) {
			writeError(w, http.StatusNotFound, errNotFound.Error())
			return
		}
		b, err := action(r.Context(), id)
		if err != nil {
			writeFailure(w, err)
			return
		}
		writeJSON(w, http.StatusOK, b)
	}
}

/*===== Responses =====*/

// writeFailure answers with the error's status. Docker's own messages are logged, not sent.
func writeFailure(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, errNotFound):
		writeError(w, http.StatusNotFound, err.Error())
	case errors.Is(err, errTooMany):
		writeError(w, http.StatusConflict, err.Error())
	default:
		slog.Error("request failed", "err", err)
		message := "the supervisor couldn't do that"
		if strings.Contains(err.Error(), "isn't built") {
			message = err.Error()
		}
		writeError(w, http.StatusInternalServerError, message)
	}
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}
