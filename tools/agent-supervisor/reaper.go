package main

import (
	"context"
	"log/slog"
	"time"
)

/*===== Reaper =====*/
// Every minute: a box stopped for DELETE_AFTER_HOURS is deleted with its database and photos, and leftovers of a crash
// are removed (a database, login or photo folder with no box, a box with no database). Stopping an idle box is the bridge's own job.

const reapInterval = time.Minute

func (s *supervisor) runReaper(ctx context.Context) {
	ticker := time.NewTicker(reapInterval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if err := s.reap(ctx); err != nil {
				slog.Error("reaper", "err", err)
			}
		}
	}
}

func (s *supervisor) reap(ctx context.Context) error {
	boxes, err := s.listBoxes(ctx)
	if err != nil {
		return err
	}
	databases, err := s.boxDatabaseIDs(ctx)
	if err != nil {
		return err
	}
	hasDatabase := make(map[string]bool, len(databases))
	for _, id := range databases {
		hasDatabase[id] = true
	}
	hasBox := make(map[string]bool, len(boxes))

	/*------ Old and Broken Boxes ------*/
	for _, b := range boxes {
		hasBox[b.ID] = true
		if _, making := s.making.Load(b.ID); making {
			continue
		}
		switch {
		case !hasDatabase[b.ID]:
			slog.Info("removing a box with no database", "id", b.ID)
			s.removeBox(ctx, b.ID)
		case b.StoppedAt != nil && time.Since(*b.StoppedAt) > s.cfg.DeleteAfter:
			slog.Info("removing a box stopped too long", "id", b.ID, "stoppedAt", b.StoppedAt)
			s.removeBox(ctx, b.ID)
		}
	}

	/*------ Photos with No Box ------*/
	for _, token := range s.orphanMedia(boxes) {
		slog.Info("removing photos with no box")
		s.removeMedia(token)
	}

	/*------ Databases with No Box ------*/
	for _, id := range databases {
		if _, making := s.making.Load(id); making || hasBox[id] {
			continue
		}
		slog.Info("dropping a database with no box", "id", id)
		if err := s.dropDatabase(ctx, id); err != nil {
			slog.Error("couldn't drop a database", "id", id, "err", err)
		}
	}
	return nil
}
