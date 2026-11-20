// `page-versions`: the page text half of a request's versions (docs/studio.md → Versions). The bridge runs it, never
// the agent:
//
//   page-versions start <file>                 every page document as the box started, once (no-op when <file> exists)
//   page-versions save <start> <out>           each page whose document differs from its start: { id: doc | null }
//   page-versions restore <start> <version>    puts every page back to the version file's `pages`, or else its start's
//
// Why a start file: restoring to before a page's first change needs the text `page-doc set` overwrote. `null` is a page
// with no stored document (the site shows its `initial`).
//
// It runs from /opt/box with tsx and imports the chat's code by its path, as `page-doc` does, so a restore checks each
// document against the schema of the code it restores.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const REPO = "/work/repo";
const require = createRequire(`${REPO}/package.json`);
const { Client } = require("pg") as typeof import("pg");

type Documents = Record<string, unknown>;

const [command, first, second] = process.argv.slice(2);
const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

/*===== Commands =====*/

try {
  if (command === "start" && first) {
    if (!existsSync(first)) writeJson(first, await readDocuments());
  } else if (command === "save" && first && second) {
    const start = readJson(first);
    const now = await readDocuments();
    const changed: Documents = {};
    for (const id of new Set([...Object.keys(start), ...Object.keys(now)])) {
      if (!same(start[id], now[id])) changed[id] = now[id] ?? null;
    }
    writeJson(second, changed);
  } else if (command === "restore" && first && second) {
    // The bridge's version file: its `pages` are the documents (bridge.mjs → Versions).
    const { pages } = JSON.parse(readFileSync(second, "utf8")) as { pages: Documents };
    await restore({ start: readJson(first), version: pages });
  } else {
    console.error("usage: page-versions start <file> | save <start> <out> | restore <start> <version>");
    process.exitCode = 2;
  }
} finally {
  await db.end();
}

/*===== Restore =====*/

/**
 * Sets each page to its document in `version`, or else in `start`, or else none, writing only those that differ now.
 * Every document is checked against its page's schema first and all are written in one transaction, so a restore is
 * whole or not at all.
 */
async function restore({ start, version }: { start: Documents; version: Documents }) {
  const { storedPage } = (await import(`${REPO}/src/content/pages.ts`)) as {
    storedPage: (id: string) => { schema: import("zod").ZodType } | undefined;
  };
  const now = await readDocuments();
  const writes: { id: string; content: unknown }[] = [];
  const refused: string[] = [];
  for (const id of new Set([...Object.keys(start), ...Object.keys(now), ...Object.keys(version)])) {
    const wanted = id in version ? version[id] : start[id];
    if (same(wanted ?? null, now[id] ?? null)) continue;
    const page = storedPage(id);
    // A page the restored code doesn't have can't be checked; its document is kept as it was then, and the site
    // ignores a document for a page it doesn't have.
    if (wanted != null && page && !page.schema.safeParse(wanted).success) refused.push(id);
    else writes.push({ id, content: wanted ?? null });
  }
  if (refused.length > 0) {
    console.error(`not restored: these documents don't match their page's schema: ${refused.join(", ")}`);
    process.exitCode = 1;
    return;
  }
  await db.query("BEGIN");
  try {
    for (const { id, content } of writes) {
      if (content === null) await db.query("DELETE FROM page_content WHERE page_id = $1", [id]);
      else
        await db.query(
          `INSERT INTO page_content (page_id, content, updated_at) VALUES ($1, $2, now())
           ON CONFLICT (page_id) DO UPDATE SET content = EXCLUDED.content, updated_at = now()`,
          [id, JSON.stringify(content)],
        );
    }
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
  console.log(JSON.stringify({ restored: writes.map((write) => write.id) }));
}

/*===== Helpers =====*/

/** Every stored page document, by page id. */
async function readDocuments(): Promise<Documents> {
  const { rows } = await db.query<{ page_id: string; content: unknown }>("SELECT page_id, content FROM page_content");
  return Object.fromEntries(rows.map((row) => [row.page_id, row.content]));
}

/** Postgres returns `jsonb` with its keys in one order, so the same document always prints the same. */
function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

function readJson(file: string): Documents {
  return JSON.parse(readFileSync(file, "utf8")) as Documents;
}

function writeJson(file: string, value: unknown) {
  writeFileSync(file, `${JSON.stringify(value)}\n`);
}
