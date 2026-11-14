import type { VirtualRouteNode } from "@tanstack/virtual-file-routes";
import { describe, expect, it } from "vitest";

import { bs } from "#/db/departments/bs";
import { ce } from "#/db/departments/ce";
import { chem } from "#/db/departments/chem";
import { ee } from "#/db/departments/ee";
import { materials } from "#/db/departments/materials";
import { mech } from "#/db/departments/mech";
import { mining } from "#/db/departments/mining";
import { bme } from "#/db/departments/bme";
import { offices } from "#/db/pages/offices";
import { researchOffices } from "#/db/pages/offices-research";
import { studentOffices } from "#/db/pages/offices-student";
import { vicePresidencies } from "#/db/pages/offices-vice-presidencies";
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

  // A seeded office or department missing from the registry would have no name, no menu link and no sitemap entry.
  it("holds the same offices as the seed, under the same menu sections", () => {
    const seeded = [...offices, ...vicePresidencies, ...researchOffices, ...studentOffices];
    const listed = pagesIn("office").map((entry) => [entry.path, entry.section]);
    expect(listed.toSorted()).toEqual(seeded.map((office) => [`/offices/${office.slug}`, office.section]).toSorted());
  });

  it("holds the same departments as the seed", () => {
    const seeded = [ee, ce, mech, bme, materials, chem, mining, bs].map((department) => department.slug);
    const listed = pagesIn("department").map((entry) => entry.path.slice("/departments/".length));
    expect(listed.toSorted()).toEqual(seeded.toSorted());
  });
});
