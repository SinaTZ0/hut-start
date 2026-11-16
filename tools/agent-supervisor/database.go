package main

import (
	"context"
	"fmt"
	"net/url"
	"strings"
)

/*===== What a Box's Database Holds =====*/
// Every table is created, since the app reads them all, but only the tables below get rows: the public content pages
// show (cms-plan.md → The Request's Data). A table that isn't listed stays empty in every box, so a new table is private
// until someone adds it here. Never list users, sessions, accounts, drafts, form answers, feedback, consultation
// requests, deploy steps or the studio's own requests.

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

// agentLogin is the agent's own login to the box's database (agentWritableTables).
func agentLogin(id string) string { return boxDatabase(id) + "_agent" }

// agentWritableTables are the only tables the agent's login may change: the studio changes page documents only
// (cms-plan.md → The Request's Data), and a submit carries nothing else to the site. The phone book, the calendar,
// articles, forms, slides and page names have their own managers; a write there would look done in the preview and
// never reach the site, so the agent's login can't make it, and the agent finds out at once.
//
// This makes the rule visible to the agent; it isn't a wall. The preview's dev server runs with the box's own login
// as the same user, so a determined agent could find that one. What guards the site is that a submit carries page
// documents only.
var agentWritableTables = []string{"page_content"}

// boxDatabaseURL is how the box's dev server (and the copier) reach its database, as the box's own login, the owner.
func boxDatabaseURL(id, password string) string {
	return databaseURL(boxDatabase(id), password, boxDatabase(id))
}

// agentDatabaseURL is how the agent reaches the box's database: its own login, reading every table, writing only
// agentWritableTables.
func agentDatabaseURL(id, password string) string {
	return databaseURL(agentLogin(id), password, boxDatabase(id))
}

func databaseURL(login, password, database string) string {
	u := url.URL{
		Scheme: "postgresql",
		User:   url.UserPassword(login, password),
		Host:   dbContainer + ":5432",
		Path:   "/" + database,
	}
	return u.String()
}

// createDatabase makes the box's login and its database, owned by that login and closed to every other one but the
// agent's login, then fills it from the live database.
func (s *supervisor) createDatabase(ctx context.Context, id, password, agentPassword string) error {
	name := quoteIdent(boxDatabase(id))
	agent := quoteIdent(agentLogin(id))
	// CREATE DATABASE can't run in a transaction block, so these go one statement at a time (psql's default).
	sql := fmt.Sprintf(`CREATE ROLE %[1]s LOGIN PASSWORD %[2]s;
CREATE ROLE %[3]s LOGIN PASSWORD %[4]s;
CREATE DATABASE %[1]s OWNER %[1]s;
REVOKE CONNECT, TEMPORARY ON DATABASE %[1]s FROM PUBLIC;
GRANT CONNECT ON DATABASE %[1]s TO %[1]s, %[3]s;
`, name, quoteLiteral(password), agent, quoteLiteral(agentPassword))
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
		postgresImage, "-c", copyScript(agentLogin(id)),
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
// box's app makes its own queue. Last, as the tables' owner, it gives the agent's login its grants.
func copyScript(agent string) string {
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
	fmt.Fprintf(&script, "%s -c %s\n", load, shellQuote(agentGrants(agent)))
	return script.String()
}

// agentGrants lets the agent's login read the app's tables and change only agentWritableTables. Tables the dev server
// makes later (pg-boss's) aren't granted: the agent has no use for them.
func agentGrants(agent string) string {
	login := quoteIdent(agent)
	var sql strings.Builder
	fmt.Fprintf(&sql, "GRANT USAGE ON SCHEMA public TO %s; GRANT SELECT ON ALL TABLES IN SCHEMA public TO %s;", login, login)
	for _, table := range agentWritableTables {
		fmt.Fprintf(&sql, " GRANT INSERT, UPDATE, DELETE ON %s TO %s;", quoteIdent(table), login)
	}
	return sql.String()
}

// shellQuote quotes a value for a POSIX shell.
func shellQuote(value string) string {
	return "'" + strings.ReplaceAll(value, "'", `'\''`) + "'"
}

// dropDatabase removes the box's database and both its logins. Missing ones are fine: a box that failed halfway has
// none. The agent's grants live in the database, so its login drops cleanly after it.
func (s *supervisor) dropDatabase(ctx context.Context, id string) error {
	name := quoteIdent(boxDatabase(id))
	agent := quoteIdent(agentLogin(id))
	_, err := s.studioSQL(ctx, fmt.Sprintf("DROP DATABASE IF EXISTS %[1]s WITH (FORCE);\nDROP ROLE IF EXISTS %[1]s;\nDROP ROLE IF EXISTS %[2]s;\n", name, agent))
	return err
}

// boxPages reads every page document in the box's database as one JSON array of `{pageId, updatedAt, content}`
// (a few hundred kB for the whole site), built by Postgres so the documents pass through untouched.
func (s *supervisor) boxPages(ctx context.Context, id string) (string, error) {
	return dockerWith(ctx, dockerRun{
		Args: []string{"exec", "-i", dbContainer, "psql", "-U", "postgres", "-d", boxDatabase(id), "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"},
		Stdin: strings.NewReader(`SELECT coalesce(json_agg(json_build_object('pageId', page_id, 'updatedAt', updated_at, 'content', content)), '[]')
FROM page_content;`),
	})
}

// boxDatabaseIDs lists the boxes that have a database or a login (either of the two) in the studio's Postgres.
func (s *supervisor) boxDatabaseIDs(ctx context.Context) ([]string, error) {
	out, err := s.studioSQL(ctx, `SELECT datname FROM pg_database WHERE datname LIKE 'box\_%'
UNION SELECT regexp_replace(rolname, '_agent$', '') FROM pg_roles WHERE rolname LIKE 'box\_%';`)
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
