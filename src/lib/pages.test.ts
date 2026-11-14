import type { VirtualRouteNode } from "@tanstack/virtual-file-routes";
import { describe, expect, it } from "vitest";

import { storedPageIds } from "#/content/pages";
import { PAGES, pagesIn } from "#/lib/pages";
import { routes } from "#/routes";

/*===== Routes =====*/

/** The paths of every route inside the site's layout, as written in `src/routes.ts`. */
function sitePaths(): string[] {
  const siteLayout = routes.children?.find((node) => node.type === "layout" && node.file.startsWith("site_layout/"));
  const walk = (nodes: VirtualRouteNode[] | undefined): string[] =>
    (nodes ?? []).flatMap((node) => {
      if (node.type === "index") return ["/"];
      if (node.type === "route") return [node.path, ...walk(node.children)];
      if (node.type === "layout") return walk(node.children);
      return [];
    });
  return siteLayout && siteLayout.type === "layout" ? walk(siteLayout.children) : [];
}

/** Whether a route path (`/offices/$officeSlug`) serves a plain path (`/offices/library`). */
function serves(route: string, path: string): boolean {
  const routeParts = route.split("/");
  const pathParts = path.split("/");
  return (
    routeParts.length === pathParts.length &&
    routeParts.every((part, i) => part.startsWith("$") || part === pathParts[i])
  );
}

// Routes inside the site's layout that aren't pages in the registry's sense (`src/lib/pages.ts` → its opening note).
// The departments' and offices' not-found routes answer only addresses that aren't pages.
const NOT_PAGES = ["/auth", "/notes", "/form/$slug", "/articles/$articleId", "/offices/$", "/departments/$slug/$"];

/*===== Tests =====*/

describe("page registry", () => {
  it("lists every page once, under a route that serves it", () => {
    const routePaths = sitePaths();
    expect(new Set(PAGES.map((entry) => entry.path)).size).toBe(PAGES.length);
    const unserved = PAGES.filter((entry) => !routePaths.some((route) => serves(route, entry.path)));
    expect(unserved.map((entry) => entry.path)).toEqual([]);
  });

  it("has an entry for every route the site serves", () => {
    const unlisted = sitePaths().filter(
      (route) =>
        !NOT_PAGES.includes(route) &&
        !route.startsWith("/design-study/") &&
        !PAGES.some((entry) => serves(route, entry.path)),
    );
    expect(unlisted).toEqual([]);
  });

  // A department or office is its stored document: one missing from the registry would have no name, no menu link and
  // no sitemap entry, and one missing from the store would have no content.
  it("holds the same departments and offices as the content store", () => {
    const listed = [...pagesIn("department"), ...pagesIn("department-labs"), ...pagesIn("office")].map(
      (entry) => entry.id,
    );
    const stored = storedPageIds().filter((id) => id.startsWith("department-") || id.startsWith("office-"));
    expect(listed.toSorted()).toEqual(stored.toSorted());
  });
});
