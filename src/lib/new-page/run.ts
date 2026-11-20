import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { parseArgs } from "node:util";

import { format, resolveConfig } from "prettier";

import { NewPageError, planCopy, type RepoFiles } from "#/lib/new-page/new-page";
import { copyTarget, isCopyPlan, NEW_PAGE_LIMITS, NEW_PAGE_PATH_PATTERN } from "#/lib/new-page/target";
import { PAGES } from "#/lib/pages";

/*===== pnpm new-page =====*/
// Copies a page to a new address under new names, in the repository it runs in (./new-page.ts):
//
//   pnpm -s new-page --like department-ee --path /departments/aero --name "مهندسی هوافضا" --name-en "Aerospace Engineering"
//
// Prints one line of JSON: `{ pages, files, leftovers }`, or `{ error }` with exit code 1 and nothing written. The
// studio's box runs it before a copy request's first turn (tools/agent-supervisor/box/bridge/bridge.mjs).

const ROOT = process.cwd();

const files: RepoFiles = {
  read: (path) => readFileSync(join(ROOT, path), "utf8"),
  exists: (path) => existsSync(join(ROOT, path)),
  list: (dir) => {
    const base = join(ROOT, dir);
    return readdirSync(base, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(base, join(entry.parentPath, entry.name)))
      .toSorted();
  },
};

/** The copy's writes, formatted as the repository formats its files, then written. Nothing is written on an error. */
async function main() {
  const { values } = parseArgs({
    options: {
      like: { type: "string" },
      path: { type: "string" },
      name: { type: "string" },
      "name-en": { type: "string" },
    },
  });
  const { like: likeId, path } = values;
  const name = { fa: values.name?.trim() ?? "", en: values["name-en"]?.trim() ?? "" };
  if (!likeId || !path || !name.fa || !name.en) {
    throw new NewPageError("usage: new-page --like <page id> --path <path> --name <Persian> --name-en <English>");
  }
  if (path.length > NEW_PAGE_LIMITS.path || !NEW_PAGE_PATH_PATTERN.test(path)) {
    throw new NewPageError(`${path}: not a plain lowercase path`);
  }
  if (name.fa.length > NEW_PAGE_LIMITS.name || name.en.length > NEW_PAGE_LIMITS.name) {
    throw new NewPageError("a name is too long");
  }

  const like = PAGES.find((entry) => entry.id === likeId);
  if (!like) throw new NewPageError(`${likeId}: no such page in the registry`);
  const plan = copyTarget({ like, path });
  if (!isCopyPlan(plan)) {
    const why = {
      "not-copyable": `${like.id} is a ${like.group} page, which isn't copied`,
      shape: `a copy of ${like.id} goes under ${"prefix" in plan ? plan.prefix : ""}`,
      taken: `${"pageId" in plan ? plan.pageId : ""} already has that address or id`,
      reserved: `${path} is the site's own`,
    }[plan.kind];
    throw new NewPageError(why);
  }
  const labs = PAGES.find((entry) => entry.id === `${like.id}-labs`);
  const result = planCopy({ like, labs, plan, name, files });

  const formatted = await Promise.all(
    result.writes.map(async (write) => {
      const filepath = join(ROOT, write.path);
      const options = await resolveConfig(filepath);
      return { ...write, filepath, text: await format(write.text, { ...options, filepath }) };
    }),
  );
  for (const write of formatted) {
    mkdirSync(dirname(write.filepath), { recursive: true });
    writeFileSync(write.filepath, write.text);
  }
  console.log(
    JSON.stringify({
      pages: result.pages,
      files: formatted.map((write) => write.path),
      leftovers: result.leftovers,
    }),
  );
}

try {
  await main();
} catch (error) {
  // An unexpected error is reported the same way: the bridge reads the line, not the stack.
  console.log(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
  process.exitCode = 1;
}
