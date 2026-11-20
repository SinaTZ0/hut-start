import type { VirtualRouteNode } from "@tanstack/virtual-file-routes";
import { describe, expect, it } from "vitest";

import { copyTarget, NEW_PAGE_PATH_PATTERN } from "#/lib/new-page/target";
import { page, PAGES } from "#/lib/pages";
import { routes } from "#/routes";

/** Every route path in `src/routes.ts`. */
function routePaths(nodes: VirtualRouteNode[] | undefined): string[] {
  return (nodes ?? []).flatMap((node) => {
    if (node.type === "route") return [node.path, ...routePaths(node.children)];
    if (node.type === "layout") return routePaths(node.children);
    return [];
  });
}

describe("a copy's new address", () => {
  it("takes plain lowercase paths only", () => {
    expect(NEW_PAGE_PATH_PATTERN.test("/departments/aerospace")).toBe(true);
    const malformed = ["/", "departments/x", "/Departments/x", "/departments/x/", "/a//b", "/a b", "/a_b", "/-a"];
    expect(malformed.filter((path) => NEW_PAGE_PATH_PATTERN.test(path))).toEqual([]);
  });

  it("puts a copy where its group's pages are, never on a page or the site's own routes", () => {
    const department = page("department-ee");
    expect(copyTarget({ like: department, path: "/departments/aero" })).toEqual({
      kind: "plan",
      group: "department",
      slug: "aero",
      pages: [
        { id: "department-aero", path: "/departments/aero" },
        { id: "department-aero-labs", path: "/departments/aero/labs" },
      ],
    });
    expect(copyTarget({ like: department, path: "/aero" })).toEqual({ kind: "shape", prefix: "/departments/" });
    expect(copyTarget({ like: department, path: "/departments/ce" })).toEqual({
      kind: "taken",
      pageId: "department-ce",
    });
    expect(copyTarget({ like: page("privacy"), path: "/en/research" })).toEqual({ kind: "reserved" });
    expect(copyTarget({ like: page("privacy"), path: "/offices/x" })).toEqual({ kind: "reserved" });
    expect(copyTarget({ like: page("about"), path: "/about-2" })).toEqual({ kind: "not-copyable" });
  });

  // A route added outside the registry, under a first segment no page has, must be reserved too.
  it("reserves every route the registry doesn't list", () => {
    const pageSegments = new Set(PAGES.map((entry) => entry.path.split("/")[1]));
    const unlisted = routePaths(routes.children)
      .map((path) => path.split("/")[1] ?? "")
      .filter((segment) => /^[a-z0-9-]+$/.test(segment) && !pageSegments.has(segment));
    const like = page("privacy");
    const open = [...new Set(unlisted)].filter(
      (segment) => copyTarget({ like, path: `/${segment}/new-page` }).kind !== "reserved",
    );
    expect(open).toEqual([]);
  });
});
