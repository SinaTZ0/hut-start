import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import { planCopy, type RepoFiles } from "#/lib/new-page/new-page";
import { copyTarget, isCopyable, isCopyPlan } from "#/lib/new-page/target";
import { page, type Page, PAGES } from "#/lib/pages";

/*===== The Repository, Read Only =====*/

const files: RepoFiles = {
  read: (path) => readFileSync(path, "utf8"),
  exists: (path) => existsSync(path),
  list: (dir) =>
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(dir, join(entry.parentPath, entry.name)))
      .toSorted(),
};

/** The copy of `like` at a free address of its group's shape, planned against the repository as it is. */
function plan(like: Page) {
  const path = like.group === "department" ? "/departments/zz" : like.group === "office" ? "/offices/zz" : "/zz";
  const target = copyTarget({ like, path });
  if (!isCopyPlan(target)) throw new Error(`${like.id}: ${target.kind}`);
  const labs = PAGES.find((entry) => entry.id === `${like.id}-labs`);
  return planCopy({ like, labs, plan: target, name: { fa: "آزمایش", en: "Check" }, files });
}

/*===== Tests =====*/

// The copy edits the registry, the routes and the content store as text: a change to their formats that it can't
// follow fails here, not in an admin's request (docs/future-plan/cms/studio-rework.md → 5).
describe("a page's copy", () => {
  it("finds its way in every page the studio offers to copy", () => {
    const failed = PAGES.filter(isCopyable).flatMap((like) => {
      try {
        plan(like);
        return [];
      } catch (error) {
        return [`${like.id}: ${error instanceof Error ? error.message : String(error)}`];
      }
    });
    expect(failed).toEqual([]);
  });

  it("wires a department's copy and its labs page under the new names", () => {
    const { writes, pages } = plan(page("department-ee"));
    const text = (path: string) => writes.find((write) => write.path === path)?.text ?? "";

    expect(pages.map((made) => made.id)).toEqual(["department-zz", "department-zz-labs"]);
    expect(text("src/routes.ts")).toContain(
      'route("/departments/zz/labs", "departments_zz_labs/departments-zz-labs.tsx")',
    );
    expect(text("src/content/pages.ts")).toContain('"department-zz-labs": departmentZzLabs,');
    expect(text("src/lib/pages.ts")).toContain("name: m.site_dept_zz,");
    expect(JSON.parse(text("messages/fa.json")).site_dept_zz).toBe("آزمایش");
    expect(text("src/routes/departments_zz/departments-zz.tsx")).toContain(
      'createFileRoute("/_site-layout/departments/zz")',
    );
    expect(text("src/routes/departments_zz_labs/content.ts")).toContain('PAGE_ID = "department-zz-labs"');
  });
});
