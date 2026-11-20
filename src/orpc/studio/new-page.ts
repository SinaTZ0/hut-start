import { PAGES } from "#/lib/pages";

/*===== A New Page's Address =====*/
// The address the admin types for a copy (docs/future-plan/cms/studio-rework.md → 4). Browser-safe: the form says
// what's wrong as the admin types, and the server checks the same before it stores the choice.

/** The stored limits of a copy's address and names. */
export const NEW_PAGE_LIMITS = { path: 100, name: 100 } as const;

/** A plain path: lowercase English words, digits and dashes, in segments under `/`; no trailing slash. */
export const NEW_PAGE_PATH_PATTERN = /^(\/[a-z0-9]+(-[a-z0-9]+)*)+$/;

/**
 * First segments the site's own routes hold outside the registry (`src/routes.ts`): the admin, the API, the English
 * prefix, the items served one route each. A page there would be shadowed by them or shadow them.
 */
const RESERVED = new Set([
  "en",
  "admin",
  "api",
  "rpc",
  "auth",
  "articles",
  "form",
  "forms",
  "notes",
  "healthz",
  "design-study",
]);

/** Why `path` can't be a new page's address: a registry page has it (`taken`), or the site's own routes (`reserved`). */
export type NewPagePathProblem = { kind: "taken"; pageId: string } | { kind: "reserved" };

/** What stands in the way of `path`, already in the right form, as a new page's address; `null` when nothing does. */
export function newPagePathProblem(path: string): NewPagePathProblem | null {
  const entry = PAGES.find((candidate) => candidate.path === path);
  if (entry) return { kind: "taken", pageId: entry.id };
  if (RESERVED.has(path.split("/")[1] ?? "")) return { kind: "reserved" };
  return null;
}
