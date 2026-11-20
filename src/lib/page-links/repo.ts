import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { storedPage, storedPageIds } from "#/content/pages";
import type { PageDocument, RepoReader } from "#/lib/page-links/page-links";
import { locales } from "#/paraglide/runtime";

/*===== The Map's Sources, Read From Disk =====*/
// For the scripts and the test that build the map (./run.ts, ./page-links.test.ts) and the studio box's
// `page-doc links`, which runs against a request's clone.

/** The repository at `root`, read only. */
export function readRepo(root: string): RepoReader {
  return {
    read: (path) => readFileSync(join(root, path), "utf8"),
    list: (dir) => {
      const base = join(root, dir);
      return readdirSync(base, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(base, join(entry.parentPath, entry.name)))
        .toSorted();
    },
  };
}

/** The message files' texts, by locale. */
export function readMessages(files: RepoReader): Record<string, Record<string, unknown>> {
  return Object.fromEntries(
    locales.map((locale) => [locale, JSON.parse(files.read(`messages/${locale}.json`)) as Record<string, unknown>]),
  );
}

/**
 * Every stored page's document: the saved one from `saved` (by page id) where there is one, else its `initial`.
 * With no `saved`, the code's own map: every page as it starts.
 */
export function pageDocuments(saved: ReadonlyMap<string, unknown> = new Map()): PageDocument[] {
  return storedPageIds()
    .toSorted()
    .map((id) =>
      saved.has(id)
        ? { id, content: saved.get(id), saved: true }
        : { id, content: storedPage(id)?.initial, saved: false },
    );
}
