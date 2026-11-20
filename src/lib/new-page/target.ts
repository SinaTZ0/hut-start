import { type Page, type PageGroup, PAGES } from "#/lib/pages";

/*===== A Copy's Target =====*/
// Where a copy of a page goes and what it's called (docs/future-plan/cms/studio-rework.md → 4, 5). The admin types the
// address in the studio's new-request form; the form says what's wrong as they type, the server checks the same before
// it stores the choice, and `pnpm new-page` (./run.ts) checks it once more before it writes. Browser-safe.

/** The stored limits of a copy's address and names. */
export const NEW_PAGE_LIMITS = { path: 100, name: 100 } as const;

/** A plain path: lowercase English words, digits and dashes, in segments under `/`; no trailing slash. */
export const NEW_PAGE_PATH_PATTERN = /^(\/[a-z0-9]+(-[a-z0-9]+)*)+$/;

/**
 * The groups a page is copied in (docs/frontend/pages.md → Groups). Not the others: a section page is tied to the
 * `SectionId` type and the menu, a labs page comes with its department, an app page is its own data and tools, and
 * there is one home.
 */
export const COPYABLE_GROUPS = ["department", "office", "standalone"] as const satisfies readonly PageGroup[];

type CopyableGroup = (typeof COPYABLE_GROUPS)[number];

/** Whether the studio offers a copy of `entry`. */
export function isCopyable(entry: Page): entry is Page & { group: CopyableGroup } {
  return (COPYABLE_GROUPS as readonly PageGroup[]).includes(entry.group);
}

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

/** Where a department's and an office's pages live: the registry builds their paths from a slug under these. */
const PREFIX: Record<"department" | "office", string> = { department: "/departments/", office: "/offices/" };

/** The pages a copy makes: the page itself first, then a department's labs page. `slug`: a department's or office's. */
export type CopyPlan = { kind: "plan"; group: CopyableGroup; slug: string; pages: { id: string; path: string }[] };

/**
 * Why a copy can't go there: the page copied isn't one that's copied (`not-copyable`), the address isn't its group's
 * shape (`shape`, with the start it must have), a registry page has it or one of its ids (`taken`), or the site's own
 * routes do (`reserved`).
 */
export type CopyProblem =
  | { kind: "not-copyable" }
  | { kind: "shape"; prefix: string }
  | { kind: "taken"; pageId: string }
  | { kind: "reserved" };

/**
 * What a copy of `like` at `path` makes, or what stands in the way. `path` is already in the right form
 * (`NEW_PAGE_PATH_PATTERN`). A department's or office's copy goes straight under its group's prefix; a standalone
 * page's anywhere else, its id the path's segments joined by `-`.
 */
export function copyTarget({ like, path }: { like: Page; path: string }): CopyPlan | CopyProblem {
  if (!isCopyable(like)) return { kind: "not-copyable" };
  const segments = path.split("/").slice(1);
  const first = segments[0] ?? "";
  if (RESERVED.has(first)) return { kind: "reserved" };

  let plan: CopyPlan;
  if (like.group === "standalone") {
    // Not under the departments' or offices' own routes, nor an id that reads as one of theirs.
    const id = segments.join("-");
    if (/^(departments?|offices?)(-|$)/.test(id)) return { kind: "reserved" };
    plan = { kind: "plan", group: like.group, slug: id, pages: [{ id, path }] };
  } else {
    const prefix = PREFIX[like.group];
    const slug = path.slice(prefix.length);
    if (!path.startsWith(prefix) || slug.includes("/")) return { kind: "shape", prefix };
    plan =
      like.group === "department"
        ? {
            kind: "plan",
            group: like.group,
            slug,
            pages: [
              { id: `department-${slug}`, path },
              { id: `department-${slug}-labs`, path: `${path}/labs` },
            ],
          }
        : { kind: "plan", group: like.group, slug, pages: [{ id: `office-${slug}`, path }] };
  }

  const taken = PAGES.find((entry) => plan.pages.some((made) => made.path === entry.path || made.id === entry.id));
  if (taken) return { kind: "taken", pageId: taken.id };
  return plan;
}

/** Whether `copyTarget` found a place, rather than a problem. */
export function isCopyPlan(result: CopyPlan | CopyProblem): result is CopyPlan {
  return result.kind === "plan";
}
