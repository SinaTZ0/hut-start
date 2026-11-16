package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

/*===== A Request's Photos =====*/
// cms-plan.md → The Request's Data. A photo the admin attaches is made into the site's photo variants by the app and
// kept here, by the box's preview token (`STATE_DIR/media/p-<token>/portrait/<id>/<variant>.webp`). The gateway serves
// that folder at the preview's own `/media` and sends anything not in it on to the live store, so the box's pages show
// the request's photos beside the site's (gateway/Caddyfile). A row in the box's database makes the photo one a page's
// document can use. Nothing here reaches the live store: at submit, the app makes the photos a written page uses
// again from its own copy of the attachment, never from these files.

// mediaKind is the only kind a page's photo field takes (src/orpc/page/service.ts → writePage attaches `portrait`).
const mediaKind = "portrait"

const (
	maxVariants       = 8
	maxVariantBytes   = 2 << 20
	maxPlaceholderLen = 4096
	maxImageSide      = 100_000
)

var (
	mediaIDPattern = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
	variantPattern = regexp.MustCompile(`^[a-z]{1,16}$`)
	// errBadMedia is a photo the supervisor doesn't take: a malformed id, variant or file.
	errBadMedia = errors.New("the photo isn't one the studio takes")
)

// mediaInput is one photo as the app made it (src/orpc/media/processing.server.ts): its variants as base64 WebP.
type mediaInput struct {
	Width       int               `json:"width"`
	Height      int               `json:"height"`
	Placeholder string            `json:"placeholder"`
	Variants    map[string]string `json:"variants"`
}

func (s *supervisor) mediaRoot() string { return filepath.Join(s.cfg.StateDir, "media") }

// mediaDir is a box's photos, by its preview's alias: the gateway knows a preview by its host name only.
func (s *supervisor) mediaDir(token string) string {
	return filepath.Join(s.mediaRoot(), previewAlias(token))
}

// readVariants checks a photo and decodes its variants: each a WebP under maxVariantBytes, named like the app's.
func readVariants(input mediaInput) (map[string][]byte, error) {
	if input.Width <= 0 || input.Height <= 0 || input.Width > maxImageSide || input.Height > maxImageSide ||
		len(input.Placeholder) > maxPlaceholderLen || !strings.HasPrefix(input.Placeholder, "data:image/webp;base64,") ||
		len(input.Variants) == 0 || len(input.Variants) > maxVariants {
		return nil, errBadMedia
	}
	files := make(map[string][]byte, len(input.Variants))
	for name, encoded := range input.Variants {
		if !variantPattern.MatchString(name) || base64.StdEncoding.DecodedLen(len(encoded)) > maxVariantBytes {
			return nil, errBadMedia
		}
		data, err := base64.StdEncoding.DecodeString(encoded)
		if err != nil || len(data) < 12 || !bytes.Equal(data[:4], []byte("RIFF")) || !bytes.Equal(data[8:12], []byte("WEBP")) {
			return nil, errBadMedia
		}
		files[name] = data
	}
	return files, nil
}

// putMedia stores a photo for the box's preview and adds its row to the box's database, under a stand-in uploader (the
// box's users are ids only). Putting the same id again replaces its files and keeps its row.
func (s *supervisor) putMedia(ctx context.Context, id, mediaID string, input mediaInput) error {
	if !mediaIDPattern.MatchString(mediaID) {
		return errBadMedia
	}
	files, err := readVariants(input)
	if err != nil {
		return err
	}
	b, err := s.getBox(ctx, id)
	if err != nil {
		return err
	}
	if !validToken(b.token) {
		return fmt.Errorf("box %s has no preview token", id)
	}

	/*------ Files ------*/
	dir := filepath.Join(s.mediaDir(b.token), mediaKind, mediaID)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	for name, data := range files {
		// Written whole, then renamed: the gateway never serves half a file.
		path := filepath.Join(dir, name+".webp")
		if err := os.WriteFile(path+".part", data, 0o644); err != nil {
			return err
		}
		if err := os.Rename(path+".part", path); err != nil {
			return err
		}
	}

	/*------ Row ------*/
	sql := fmt.Sprintf(`INSERT INTO "user" (id, name, email, created_at, updated_at)
  VALUES ('studio', 'Studio', 'studio@studio.invalid', now(), now()) ON CONFLICT DO NOTHING;
INSERT INTO media (id, kind, uploaded_by, width, height, placeholder, attached_at)
  VALUES (%s, %s, 'studio', %d, %d, %s, now()) ON CONFLICT (id) DO NOTHING;`,
		quoteLiteral(mediaID), quoteLiteral(mediaKind), input.Width, input.Height, quoteLiteral(input.Placeholder))
	if _, err := dockerWith(ctx, dockerRun{
		Args:  []string{"exec", "-i", dbContainer, "psql", "-U", "postgres", "-d", boxDatabase(id), "-X", "-q", "-v", "ON_ERROR_STOP=1"},
		Stdin: strings.NewReader(sql),
	}); err != nil {
		_ = os.RemoveAll(dir)
		return fmt.Errorf("adding the photo's row: %w", err)
	}
	slog.Info("photo stored", "box", id, "media", mediaID)
	return nil
}

// removeMedia deletes a box's photos.
func (s *supervisor) removeMedia(token string) {
	if !validToken(token) {
		return
	}
	if err := os.RemoveAll(s.mediaDir(token)); err != nil {
		slog.Error("couldn't remove a box's photos", "err", err)
	}
}

// orphanMedia lists the photo folders whose preview token is no box's.
func (s *supervisor) orphanMedia(boxes []box) []string {
	entries, err := os.ReadDir(s.mediaRoot())
	if err != nil {
		return nil
	}
	live := make(map[string]bool, len(boxes))
	for _, b := range boxes {
		live[previewAlias(b.token)] = true
	}
	var tokens []string
	for _, entry := range entries {
		token, ok := strings.CutPrefix(entry.Name(), "p-")
		if entry.IsDir() && ok && validToken(token) && !live[entry.Name()] {
			tokens = append(tokens, token)
		}
	}
	return tokens
}
