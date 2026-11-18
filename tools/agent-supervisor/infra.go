package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

/*===== Names =====*/

const (
	// What every container, network and volume of the studio carries, so the supervisor never touches anything else.
	studioLabel = "hut.studio"
	// The boxes' network. Each box's own firewall (box/start.sh) keeps it off everything on it but the gateway's model
	// port and the studio's Postgres.
	boxesNetwork     = "hut-studio"
	gatewayContainer = "hut-studio-gateway"
	// Pinned: the gateway's routing depends on Caddyfile syntax.
	gatewayImage = "caddy:2.10.2-alpine"
	dbContainer  = "hut-studio-db"
	dbVolume     = "hut-studio-db"
	// The live site's major version: `pg_dump` must be at least as new as the server it reads.
	postgresImage = "postgres:18-alpine"
)

/*===== Setup =====*/

// ensureInfrastructure makes sure the network, the gateway and the studio's Postgres are up, then removes what a crash
// left behind. Run once at start.
func (s *supervisor) ensureInfrastructure(ctx context.Context) error {
	if err := s.ensureNetwork(ctx); err != nil {
		return err
	}
	if err := s.ensureGateway(ctx); err != nil {
		return fmt.Errorf("gateway: %w", err)
	}
	if err := s.ensureStudioDB(ctx); err != nil {
		return fmt.Errorf("studio database: %w", err)
	}
	return s.reap(ctx)
}

func (s *supervisor) ensureNetwork(ctx context.Context) error {
	if exists(ctx, "network", boxesNetwork) {
		return nil
	}
	_, err := docker(ctx, "network", "create", "--label", studioLabel+"=network", boxesNetwork)
	return err
}

/*===== Gateway =====*/

// gatewayConfigHash is a fingerprint of everything the gateway is started with. Stored as a label, so a changed
// Caddyfile, port, key or image recreates the container instead of leaving an old one running.
func (s *supervisor) gatewayConfigHash(caddyfile []byte) string {
	sum := sha256.New()
	sum.Write(caddyfile)
	fmt.Fprintf(sum, "\n%s\n%d\n%s\n%s\n%s\n%s\n%s\n%s", gatewayImage, s.cfg.GatewayPort, s.cfg.DeepSeekKey, boxesNetwork,
		s.cfg.PreviewBase.Hostname(), s.mediaRoot(), s.cfg.MediaPublicURL, s.cfg.AppNetwork)
	return hex.EncodeToString(sum.Sum(nil))[:16]
}

// ensureGateway starts the gateway (Caddy) on the boxes' network, published on 127.0.0.1:GATEWAY_PORT for the
// previews and the bridges, and on APP_NETWORK too when it's set. It alone holds the model key. A running gateway with
// the same configuration is left as it is.
func (s *supervisor) ensureGateway(ctx context.Context) error {
	caddyfile, err := filepath.Abs("gateway/Caddyfile")
	if err != nil {
		return err
	}
	content, err := os.ReadFile(caddyfile)
	if err != nil {
		return err
	}
	hash := s.gatewayConfigHash(content)
	// Made here, by the supervisor's user: a folder Docker makes for a mount would be root's.
	if err := os.MkdirAll(s.mediaRoot(), 0o755); err != nil {
		return err
	}
	if exists(ctx, "container", gatewayContainer) {
		state, err := docker(ctx, "container", "inspect", "--format",
			`{{.State.Running}} {{index .Config.Labels "hut.studio.config"}}`, gatewayContainer)
		if err != nil {
			return err
		}
		running, label, _ := strings.Cut(state, " ")
		if label == hash {
			if running != "true" {
				_, err = docker(ctx, "start", gatewayContainer)
			}
			return err
		}
		if _, err := docker(ctx, "rm", "-f", gatewayContainer); err != nil {
			return err
		}
		slog.Info("gateway configuration changed; recreating it")
	}
	_, err = dockerWith(ctx, dockerRun{
		Args: []string{
			"run", "-d", "--name", gatewayContainer, "--restart", "no",
			"--label", studioLabel + "=gateway", "--label", "hut.studio.config=" + hash,
			"--network", boxesNetwork,
			"-p", fmt.Sprintf("127.0.0.1:%d:80", s.cfg.GatewayPort),
			// The value comes from the CLI's environment, not the command line.
			"-e", "DEEPSEEK_API_KEY",
			"-e", "PREVIEW_DOMAIN=" + s.cfg.PreviewBase.Hostname(),
			"-e", "LIVE_MEDIA_URL=" + strings.TrimRight(s.cfg.MediaPublicURL, "/"),
			"-v", caddyfile + ":/etc/caddy/Caddyfile:ro",
			// The requests' photos, for their previews (media.go).
			"-v", s.mediaRoot() + ":/studio-media:ro",
			gatewayImage,
		},
		Env: map[string]string{"DEEPSEEK_API_KEY": s.cfg.DeepSeekKey},
	})
	if err != nil {
		// A failed run (the port taken) leaves the container created with this configuration's label: removed, so
		// it's made again.
		_, _ = docker(ctx, "rm", "-f", gatewayContainer)
		return err
	}
	// Its model port (:8080) is reachable there too, but only the stack's own containers are on that network, and the
	// key never leaves the gateway: the port adds it to model calls.
	if s.cfg.AppNetwork != "" {
		if _, err := docker(ctx, "network", "connect", s.cfg.AppNetwork, gatewayContainer); err != nil {
			_, _ = docker(ctx, "rm", "-f", gatewayContainer)
			return fmt.Errorf("joining %s: %w", s.cfg.AppNetwork, err)
		}
	}
	slog.Info("gateway started", "port", s.cfg.GatewayPort)
	return nil
}

/*===== Studio Database =====*/

// ensureStudioDB starts the studio's own Postgres: on the boxes' network only, never published, never the live one.
// Each box gets a database and a login of its own on it (database.go).
func (s *supervisor) ensureStudioDB(ctx context.Context) error {
	if !exists(ctx, "container", dbContainer) {
		_, err := dockerWith(ctx, dockerRun{
			Args: []string{
				"run", "-d", "--name", dbContainer, "--restart", "no",
				"--label", studioLabel + "=database",
				"--network", boxesNetwork,
				"--mount", "type=volume,source=" + dbVolume + ",target=/var/lib/postgresql,volume-label=" + studioLabel + "=database",
				"-e", "POSTGRES_PASSWORD",
				postgresImage,
			},
			Env: map[string]string{"POSTGRES_PASSWORD": s.cfg.StudioDBPassword},
		})
		if err != nil {
			return err
		}
		slog.Info("studio database created")
	} else if _, err := docker(ctx, "start", dbContainer); err != nil {
		return err
	}
	if err := waitForPostgres(ctx); err != nil {
		return err
	}
	// A box's login may open its own database only: the default ones are closed to every login but the superuser's.
	// (CREATE DATABASE still copies template1: that needs no CONNECT.)
	_, err := s.studioSQL(ctx, `REVOKE CONNECT, TEMPORARY ON DATABASE postgres FROM PUBLIC;
REVOKE CONNECT, TEMPORARY ON DATABASE template1 FROM PUBLIC;`)
	return err
}

// waitForPostgres waits until the studio's Postgres takes connections; a new one first initialises its data folder.
func waitForPostgres(ctx context.Context) error {
	deadline := time.Now().Add(60 * time.Second)
	for {
		// `pg_isready` answers yes during the first start's temporary server too; a query through the socket waits for
		// the real one.
		_, err := docker(ctx, "exec", dbContainer, "psql", "-U", "postgres", "-Atqc", "SELECT 1")
		if err == nil {
			return nil
		}
		if time.Now().After(deadline) {
			return errors.New("the studio's Postgres didn't start in a minute: " + err.Error())
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(time.Second):
		}
	}
}

// studioSQL runs SQL as the studio's superuser, through the container's socket, and returns psql's unaligned output.
func (s *supervisor) studioSQL(ctx context.Context, sql string) (string, error) {
	return dockerWith(ctx, dockerRun{
		Args:  []string{"exec", "-i", dbContainer, "psql", "-U", "postgres", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"},
		Stdin: strings.NewReader(sql),
	})
}

// quoteIdent quotes a Postgres identifier. Only used on names the supervisor makes (`box_<id>`).
func quoteIdent(name string) string {
	return `"` + strings.ReplaceAll(name, `"`, `""`) + `"`
}

// quoteLiteral quotes a Postgres string literal.
func quoteLiteral(value string) string {
	return "'" + strings.ReplaceAll(value, "'", "''") + "'"
}

// itoa is strconv.Itoa, short for building arguments.
func itoa(n int) string { return strconv.Itoa(n) }
