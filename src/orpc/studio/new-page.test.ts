import type { VirtualRouteNode } from "@tanstack/virtual-file-routes";
import { describe, expect, it } from "vitest";

import { PAGES } from "#/lib/pages";
import { NEW_PAGE_PATH_PATTERN, newPagePathProblem } from "#/orpc/studio/new-page";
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

  it("refuses a registry page's address and the site's own routes", () => {
    expect(newPagePathProblem("/departments/ee")).toEqual({ kind: "taken", pageId: "department-ee" });
    expect(newPagePathProblem("/en/research")).toEqual({ kind: "reserved" });
    expect(newPagePathProblem("/departments/aerospace")).toBeNull();
  });

  // A route added outside the registry, under a first segment no page has, must be reserved too.
  it("reserves every route the registry doesn't list", () => {
    const pageSegments = new Set(PAGES.map((entry) => entry.path.split("/")[1]));
    const unlisted = routePaths(routes.children)
      .map((path) => path.split("/")[1] ?? "")
      .filter((segment) => /^[a-z0-9-]+$/.test(segment) && !pageSegments.has(segment));
    const open = [...new Set(unlisted)].filter((segment) => newPagePathProblem(`/${segment}/new-page`) === null);
    expect(open).toEqual([]);
  });
});
