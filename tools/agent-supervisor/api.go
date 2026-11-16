package main

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"
)

/*===== API =====*/
// The app's way in (README.md → The API). Every route but `/healthz` and `/preview-hosts` needs the token.

func (s *supervisor) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	// Caddy's on-demand TLS `ask`, which can't send a token. It only answers yes or no for a host name already known.
	mux.HandleFunc("GET /preview-hosts", s.handlePreviewHost)
	mux.Handle("GET /boxes", s.authorized(s.handleList))
	mux.Handle("POST /boxes", s.authorized(s.handleCreate))
	mux.Handle("GET /boxes/{id}", s.authorized(s.withBox(s.getBox)))
	mux.Handle("POST /boxes/{id}/start", s.authorized(s.withBox(s.startBox)))
	mux.Handle("POST /boxes/{id}/stop", s.authorized(s.withBox(s.stopBox)))
	mux.Handle("DELETE /boxes/{id}", s.authorized(s.handleDelete))
	mux.Handle("GET /boxes/{id}/pages", s.authorized(s.handlePages))
	mux.Handle("GET /boxes/{id}/changes", s.authorized(s.handleChanges))
	mux.Handle("POST /boxes/{id}/submit", s.authorized(s.handleSubmit))
	mux.Handle("PUT /boxes/{id}/media/{mediaId}", s.authorized(s.handlePutMedia))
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

// handlePages answers with the page documents in a box's database, as the agent left them: what a submit writes to
// the site. Read from the studio's Postgres, so a stopped box answers too.
func (s *supervisor) handlePages(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !validID(id) {
		writeError(w, http.StatusNotFound, errNotFound.Error())
		return
	}
	if _, err := s.getBox(r.Context(), id); err != nil {
		writeFailure(w, err)
		return
	}
	pages, err := s.boxPages(r.Context(), id)
	if err != nil {
		writeFailure(w, err)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(`{"pages":` + pages + "}"))
}

// handleChanges answers with the code the box's branch changed against its base, scored (changes.go, score.go). A
// stopped box is started for it: 409 when as many run as allowed.
func (s *supervisor) handleChanges(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !validID(id) {
		writeError(w, http.StatusNotFound, errNotFound.Error())
		return
	}
	// The agent's git config runs in the box while it packs the branch: a hang there mustn't hold the call forever.
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Minute)
	defer cancel()
	result, err := s.boxChanges(ctx, id)
	if err != nil {
		writeFailure(w, err)
		return
	}
	writeJSON(w, http.StatusOK, result)
}

// handlePreviewHost answers `GET /preview-hosts?domain=<host name>`: 200 for a live box's preview name, 404 otherwise.
// handleSubmit checks a request's code in its box and pushes it (submit.go). It takes minutes: the build alone is a few.
func (s *supervisor) handleSubmit(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !validID(id) {
		writeError(w, http.StatusNotFound, errNotFound.Error())
		return
	}
	var input submitInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 64<<10)).Decode(&input); err != nil {
		writeError(w, http.StatusBadRequest, "the body must be JSON: {title, request}")
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(31 * time.Minute))
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Minute)
	defer cancel()
	result, err := s.submitCode(ctx, id, input)
	if err != nil {
		writeFailure(w, err)
		return
	}
	slog.Info("request's code submitted", "box", id, "route", result.Route, "sha", result.Sha, "reasons", result.Reasons)
	writeJSON(w, http.StatusOK, result)
}

// handlePutMedia stores a photo the admin attached, for the box's pages (media.go).
func (s *supervisor) handlePutMedia(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !validID(id) {
		writeError(w, http.StatusNotFound, errNotFound.Error())
		return
	}
	var input mediaInput
	if err := json.NewDecoder(io.LimitReader(r.Body, maxVariants*maxVariantBytes*4/3+64<<10)).Decode(&input); err != nil {
		writeError(w, http.StatusBadRequest, "the body must be JSON: {width, height, placeholder, variants}")
		return
	}
	if err := s.putMedia(r.Context(), id, r.PathValue("mediaId"), input); err != nil {
		writeFailure(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *supervisor) handlePreviewHost(w http.ResponseWriter, r *http.Request) {
	live, err := s.previewHostIsLive(r.Context(), r.URL.Query().Get("domain"))
	if err != nil {
		writeFailure(w, err)
		return
	}
	if !live {
		writeError(w, http.StatusNotFound, "not a preview")
		return
	}
	w.WriteHeader(http.StatusOK)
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
	case errors.Is(err, errBadMedia):
		writeError(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, errTooMany):
		writeError(w, http.StatusConflict, err.Error())
	case errors.Is(err, errNoRemote), errors.Is(err, errNothingToSubmit), errors.Is(err, errNoBase):
		// Not a failure: the submit can't be done here, as asked.
		writeError(w, http.StatusUnprocessableEntity, err.Error())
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
