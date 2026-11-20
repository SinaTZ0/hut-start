// `page-doc`: the agent's way to a page's live content, the document the site shows (../agents/AGENTS.md).
//
//   page-doc list                 every page with stored content, and whether the database holds its document yet
//   page-doc get <page-id>        the document the site shows now (the saved one, or else its initial), as JSON
//   page-doc set <page-id> <file> checks a JSON document against the page's schema and saves it as the live one
//   page-doc check                checks every saved document against its page's schema as the code has it now
//   page-doc links <page-id>      where the page is listed by hand (the menu, code, the live documents), the texts that
//                                 count its group, and the lists that show its group from the registry
//
// Why: a page's `initial` in `src/content/<id>.ts` is only read until the page is first saved. Round 1 of the test
// rounds changed `initial` for a page the database already held (twice), so the change never showed. The schema check
// is the page store's own: a document `set` accepts is one the site can show.
//
// It runs from /opt/box with tsx and imports the chat's code by its path, so it always checks against the schema as
// the agent has it now (`#/` imports resolve through the repository's package.json).
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const REPO = "/work/repo";
/** There while the bridge runs a planning turn (`bridge.mjs` → Planning). */
const PLANNING_FILE = "/work/state/planning";
const require = createRequire(`${REPO}/package.json`);
const { Client } = require("pg") as typeof import("pg");
const { storedPage, storedPageIds } = (await import(`${REPO}/src/content/pages.ts`)) as {
  storedPage: (id: string) => { schema: import("zod").ZodType; initial: unknown } | undefined;
  storedPageIds: () => string[];
};

// Output piped into `head` closes early; that's not an error.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code !== "EPIPE") throw error;
});

const [command, id, file] = process.argv.slice(2);
const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

/*===== Commands =====*/

try {
  if (command === "list") {
    const { rows } = await db.query<{ page_id: string; updated_at: Date }>(
      "SELECT page_id, updated_at FROM page_content",
    );
    const saved = new Map(rows.map((row) => [row.page_id, row.updated_at]));
    for (const pageId of storedPageIds().toSorted()) {
      const at = saved.get(pageId);
      console.log(
        `${pageId}\t${at ? `in the database (saved ${at.toISOString().slice(0, 10)})` : "not saved yet (its initial shows)"}`,
      );
    }
  } else if (command === "get" && id) {
    const page = pageOrExit(id);
    // Only the JSON, even on stderr: it's redirected into a file the agent edits and sets back (round 2 used `2>&1`).
    const { rows } = await db.query<{ content: unknown }>("SELECT content FROM page_content WHERE page_id = $1", [id]);
    console.log(JSON.stringify(rows[0]?.content ?? page.initial, null, 2));
  } else if (command === "set" && id && file && existsSync(PLANNING_FILE)) {
    // A request for something else plans before it builds: nothing is saved until the admin agrees (AGENTS.md →
    // Something Else: Plan First).
    console.error(`${id}: not saved. This turn only plans: nothing is saved before the admin agrees to the plan.`);
    process.exitCode = 1;
  } else if (command === "set" && id && file) {
    const page = pageOrExit(id);
    const document: unknown = JSON.parse(readFileSync(file, "utf8"));
    const checked = page.schema.safeParse(document);
    if (!checked.success) {
      console.error(`${id}: not saved, the document doesn't match the page's schema:`);
      for (const issue of checked.error.issues)
        console.error(`  ${issue.path.join(".") || "(root)"}: ${issue.message}`);
      process.exitCode = 1;
    } else {
      await db.query(
        `INSERT INTO page_content (page_id, content, updated_at) VALUES ($1, $2, now())
         ON CONFLICT (page_id) DO UPDATE SET content = EXCLUDED.content, updated_at = now()`,
        [id, JSON.stringify(document)],
      );
      console.log(`${id}: saved. The preview shows it on its next load.`);
    }
  } else if (command === "check") {
    // After a schema change: a saved document the new schema refuses would break its page on the live site.
    const { rows } = await db.query<{ page_id: string; content: unknown }>("SELECT page_id, content FROM page_content");
    let failed = 0;
    for (const row of rows) {
      const checked = storedPage(row.page_id)?.schema.safeParse(row.content);
      if (checked?.success !== false) continue;
      failed++;
      console.error(`${row.page_id}: its saved document doesn't match the schema:`);
      for (const issue of checked.error.issues)
        console.error(`  ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    }
    console.log(failed ? `${failed} saved documents fail` : `all ${rows.length} saved documents match their schemas`);
    if (failed) process.exitCode = 1;
  } else if (command === "links" && id) {
    // The map of where pages are listed (src/lib/page-links/), with the documents as the site shows them now: the
    // admin's edits can add or remove a link that the code's `initial` doesn't have.
    const { pageLinks, describeLinks } = (await import(
      `${REPO}/src/lib/page-links/page-links.ts`
    )) as typeof import("../../../../src/lib/page-links/page-links");
    const { pageDocuments, readMessages, readRepo } = (await import(
      `${REPO}/src/lib/page-links/repo.ts`
    )) as typeof import("../../../../src/lib/page-links/repo");
    const { rows } = await db.query<{ page_id: string; content: unknown }>("SELECT page_id, content FROM page_content");
    const files = readRepo(REPO);
    const documents = pageDocuments(new Map(rows.map((row) => [row.page_id, row.content])));
    console.log(describeLinks({ links: pageLinks({ files, documents, messages: readMessages(files) }), id }));
  } else {
    console.error("usage: page-doc list | check | links <page-id> | get <page-id> | set <page-id> <file.json>");
    process.exitCode = 2;
  }
} finally {
  await db.end();
}

/** The page's content declaration, or the process ends saying the id has none. */
function pageOrExit(pageId: string) {
  const page = storedPage(pageId);
  if (page) return page;
  console.error(`${pageId}: no page with stored content has this id (\`page-doc list\` lists them).`);
  process.exit(2);
}
