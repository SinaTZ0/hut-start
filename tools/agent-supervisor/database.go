package main

import (
	"context"
	"fmt"
	"net/url"
	"strings"
)

/*===== What a Box's Database Holds =====*/
// Every table is created, since the app reads them all, but only the tables below get rows: the public content pages
// show (cms-plan.md → The Chat's Data). A table that isn't listed stays empty in every box, so a new table is private
// until someone adds it here. Never list users, sessions, accounts, drafts, form answers, feedback, consultation
// requests or deploy steps.

// tableCopy is one table's rows copied into a box: the whole table, or what Query selects, into Columns.
type tableCopy struct {
	Table string
	// Empty copies every row.
	Query string
	// The columns Query fills, in its order; empty when it selects them all.
	Columns string
}

var copiedTables = []tableCopy{
	/*------ Pages ------*/
	{Table: "page_content"},
	{Table: "page_meta"},
	{Table: "library_section"},
	{Table: "library_group"},
	{Table: "library_document"},
	{Table: "directory_unit"},
	{Table: "directory_entry"},
	{Table: "semester"},
	{Table: "semester_rule"},
	{Table: "semester_date"},
	{Table: "form"},
	{Table: "form_version"},
	{Table: "hero_slide"},
	{Table: "general_image"},

	/*------ Articles ------*/
	// What the home page and the hero place, and the newest 200: what pages show, not the archive, the one table that
	// grows.
	{
		Table: "feed_article",
		Query: `SELECT * FROM feed_article WHERE id IN (SELECT article_id FROM feed_placement)
			OR id IN (SELECT article_id FROM hero_slide)
			OR id IN (SELECT id FROM feed_article ORDER BY published_on DESC NULLS LAST, created_at DESC LIMIT 200)`,
	},
	{Table: "feed_placement"},

	/*------ Photos ------*/
	// Every row for now (no files and nothing private in it): which ones pages use is in their documents' JSON.
	{Table: "media"},
	// A photo points at the user who uploaded it, so those users are kept, with nothing but their id: no name, no
	// email, no role.
	{
		Table:   `"user"`,
		Query:   `SELECT id, 'Studio', id || '@studio.invalid', created_at, updated_at FROM "user" WHERE id IN (SELECT uploaded_by FROM media)`,
		Columns: "id, name, email, created_at, updated_at",
	},

	/*------ Migrations ------*/
	{Table: "drizzle.__drizzle_migrations"},
}

/*===== Box Databases =====*/

// boxDatabase is the name of a box's database and of its login, the same.
func boxDatabase(id string) string { return "box_" + id }

// boxDatabaseURL is how the box (and the copier) reach its database, as its own login.
func boxDatabaseURL(id, password string) string {
	u := url.URL{
		Scheme: "postgresql",
		User:   url.UserPassword(boxDatabase(id), password),
		Host:   dbContainer + ":5432",
		Path:   "/" + boxDatabase(id),
	}
	return u.String()
}

// createDatabase makes the box's login and its database, owned by that login and closed to every other one, then
// fills it from the live database.
func (s *supervisor) createDatabase(ctx context.Context, id, password string) error {
	name := quoteIdent(boxDatabase(id))
	// CREATE DATABASE can't run in a transaction block, so these go one statement at a time (psql's default).
	sql := fmt.Sprintf(`CREATE ROLE %[1]s LOGIN PASSWORD %[2]s;
CREATE DATABASE %[1]s OWNER %[1]s;
REVOKE CONNECT, TEMPORARY ON DATABASE %[1]s FROM PUBLIC;
GRANT CONNECT ON DATABASE %[1]s TO %[1]s;
`, name, quoteLiteral(password))
	if _, err := s.studioSQL(ctx, sql); err != nil {
		return err
	}
	return s.copyDatabase(ctx, id, password)
}

// copyDatabase runs the copy in a short-lived Postgres container on the boxes' network and, for the length of the
// copy, on the live database's: the studio's Postgres itself never joins that network. It loads the live schema's
// tables, then the listed rows, then the indexes and foreign keys, so rows load in any order. Everything runs as the
// box's own login, which then owns all of it.
func (s *supervisor) copyDatabase(ctx context.Context, id, password string) error {
	name := "hut-studio-copy-" + id
	args := []string{
		"create", "--rm", "--name", name, "--label", studioLabel + "=copy",
		"--network", boxesNetwork,
		"--cap-drop", "ALL", "--security-opt", "no-new-privileges",
		"-e", "SOURCE_URL", "-e", "TARGET_URL",
		"--entrypoint", "sh",
		postgresImage, "-c", copyScript(),
	}
	env := map[string]string{"SOURCE_URL": s.cfg.SourceDatabaseURL, "TARGET_URL": boxDatabaseURL(id, password)}
	if _, err := dockerWith(ctx, dockerRun{Args: args, Env: env}); err != nil {
		return err
	}
	if s.cfg.SourceNetwork != "" {
		if _, err := docker(ctx, "network", "connect", s.cfg.SourceNetwork, name); err != nil {
			_, _ = docker(ctx, "rm", "-f", name)
			return err
		}
	}
	if _, err := docker(ctx, "start", "-a", name); err != nil {
		_, _ = docker(ctx, "rm", "-f", name)
		return fmt.Errorf("copying the database: %w", err)
	}
	return nil
}

// copyScript is the shell script the copier runs, with the URLs in its environment. pg-boss's schema is left out: the
// box's app makes its own queue.
func copyScript() string {
	var script strings.Builder
	script.WriteString("set -euo pipefail\n")
	dump := `pg_dump --no-owner --no-privileges --no-comments --exclude-schema=pgboss`
	load := `psql -X -q -v ON_ERROR_STOP=1 "$TARGET_URL"`
	fmt.Fprintf(&script, "%s --section=pre-data \"$SOURCE_URL\" | %s\n", dump, load)
	for _, table := range copiedTables {
		query := table.Query
		if query == "" {
			query = "SELECT * FROM " + table.Table
		}
		into := table.Table
		if table.Columns != "" {
			into += " (" + table.Columns + ")"
		}
		fmt.Fprintf(&script, "psql -X -q -v ON_ERROR_STOP=1 \"$SOURCE_URL\" -c %s | %s -c %s\n",
			shellQuote("COPY ("+query+") TO STDOUT"), load, shellQuote("COPY "+into+" FROM STDIN"))
	}
	fmt.Fprintf(&script, "%s --section=post-data \"$SOURCE_URL\" | %s\n", dump, load)
	return script.String()
}

// shellQuote quotes a value for a POSIX shell.
func shellQuote(value string) string {
	return "'" + strings.ReplaceAll(value, "'", `'\''`) + "'"
}

// dropDatabase removes the box's database and its login. Missing ones are fine: a box that failed halfway has neither.
func (s *supervisor) dropDatabase(ctx context.Context, id string) error {
	name := quoteIdent(boxDatabase(id))
	_, err := s.studioSQL(ctx, fmt.Sprintf("DROP DATABASE IF EXISTS %[1]s WITH (FORCE);\nDROP ROLE IF EXISTS %[1]s;\n", name))
	return err
}

// boxDatabaseIDs lists the boxes that have a database or a login in the studio's Postgres.
func (s *supervisor) boxDatabaseIDs(ctx context.Context) ([]string, error) {
	out, err := s.studioSQL(ctx, `SELECT datname FROM pg_database WHERE datname LIKE 'box\_%'
UNION SELECT rolname FROM pg_roles WHERE rolname LIKE 'box\_%';`)
	if err != nil {
		return nil, err
	}
	var ids []string
	for _, line := range strings.Split(out, "\n") {
		if id, ok := strings.CutPrefix(strings.TrimSpace(line), "box_"); ok && validID(id) {
			ids = append(ids, id)
		}
	}
	return ids, nil
}
