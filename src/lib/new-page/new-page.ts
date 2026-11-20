import type { Page } from "#/lib/pages";
import type { CopyPlan } from "#/lib/new-page/target";

/*===== A Page's Copy =====*/
// What `pnpm new-page` writes (./run.ts): a copy of a registry page under a new address and names, wired as a new page
// in its group is (docs/frontend/pages.md → Groups, Adding a Page). The studio runs it in a request's box before the
// agent's first turn (docs/future-plan/cms/studio-rework.md → 5), so the agent starts from a page that already works.
//
// It edits the registry, the routes and the content store as text, so it follows their formats as they are: a test
// (./new-page.test.ts) runs it on every page it can copy, and a format change that loses its way fails there rather
// than in a request. It renames only exact tokens (quoted ids, import paths, the route's path); everything else that
// still names the page copied is listed as a leftover for whoever finishes the page.

/** The repository as the copy sees it, by paths from its root. */
export type RepoFiles = {
  read: (path: string) => string;
  exists: (path: string) => boolean;
  /** Every file under a folder, by paths from that folder, sorted. */
  list: (dir: string) => string[];
};

/** A file to write: its path from the repository's root, its whole text, and whether it's a new file. */
export type FileWrite = { path: string; text: string; created: boolean };

export type CopyResult = {
  writes: FileWrite[];
  /** The pages made, the page itself first. */
  pages: { id: string; path: string }[];
  /** Lines of the new files that still name the page copied, as `file:line: text`. */
  leftovers: string[];
};

/** How many leftovers are listed; the rest are counted. */
const MAX_LEFTOVERS = 10;

/** A copy that can't be made as asked, or whose anchors in the repository's files weren't found. */
export class NewPageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NewPageError";
  }
}

/*===== Names =====*/

/** `text` safe to put in a regular expression. */
function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A route's slice folder: its path's segments joined by `_` (`/departments/ee/labs` → `departments_ee_labs`). */
function sliceFolder(path: string): string {
  return path.slice(1).split("/").join("_");
}

/** A page id as an identifier (`department-ee-labs` → `departmentEeLabs`). */
function camel(id: string): string {
  return id.replace(/-([a-z0-9])/g, (_, char: string) => char.toUpperCase());
}

/** A slug as a part of a message key (`central-lab` → `central_lab`). */
function keyPart(slug: string): string {
  return slug.replaceAll("-", "_");
}

/*===== Copy =====*/

/**
 * The writes that copy `like` to `plan`'s pages, named `name`: each page's route slice and document, their route lines,
 * the content store's entries, the registry's entry and its messages.
 *
 * @throws {NewPageError} when an anchor isn't where the formats say, or a file, folder or message key to make exists.
 */
export function planCopy({
  like,
  labs,
  plan,
  name,
  files,
}: {
  like: Page;
  /** A department's labs page, which its copy brings along. */
  labs?: Page;
  plan: CopyPlan;
  name: { fa: string; en: string };
  files: RepoFiles;
}): CopyResult {
  const sources = plan.group === "department" ? [like, labs] : [like];
  const pairs = plan.pages.map((made, index) => {
    const from = sources[index];
    if (!from) throw new NewPageError(`${like.id}: its labs page isn't in the registry`);
    return { from, to: made };
  });

  /*------ Routes ------*/
  const routesFile = "src/routes.ts";
  const routes = files.read(routesFile).split("\n");
  let lastRoute = -1;
  const slices = pairs.map(({ from, to }) => {
    const pattern = new RegExp(`^(\\s*)route\\("${escape(from.path)}", "([^"/]+)/([^"/]+\\.tsx)"\\),$`);
    const index = routes.findIndex((line) => pattern.test(line));
    const match = index === -1 ? null : pattern.exec(routes[index] ?? "");
    if (!match) throw new NewPageError(`${routesFile}: no route line for ${from.path}`);
    const [, indent = "", dir = "", file = ""] = match;
    lastRoute = Math.max(lastRoute, index);
    const newDir = sliceFolder(to.path);
    const newFile = `${newDir.replaceAll("_", "-")}.tsx`;
    return { from, to, dir, file, newDir, newFile, line: `${indent}route("${to.path}", "${newDir}/${newFile}"),` };
  });
  routes.splice(lastRoute + 1, 0, ...slices.map((slice) => slice.line));

  /*------ Renames ------*/
  // Exact tokens only, longest first, so a department's id doesn't rename part of its labs page's.
  const renames: [RegExp, string][] = slices
    .toSorted((a, b) => b.from.id.length - a.from.id.length)
    .flatMap(({ from, to, dir, newDir }) => [
      [new RegExp(`"${escape(from.id)}"`, "g"), `"${to.id}"`],
      [new RegExp(`#/content/${escape(from.id)}"`, "g"), `#/content/${to.id}"`],
      [new RegExp(`src/content/${escape(from.id)}\\.ts`, "g"), `src/content/${to.id}.ts`],
      [new RegExp(`#/routes/${escape(dir)}/`, "g"), `#/routes/${newDir}/`],
      [new RegExp(`createFileRoute\\("([^"]*)${escape(from.path)}"\\)`, "g"), `createFileRoute("$1${to.path}")`],
      [new RegExp(`\`${escape(from.path)}\``, "g"), `\`${to.path}\``],
    ]);
  const likeSlug = like.path.split("/").at(-1) ?? "";
  if (plan.group !== "standalone") {
    renames.push([new RegExp(`(export const SLUG = )"${escape(likeSlug)}";`, "g"), `$1"${plan.slug}";`]);
  }
  const rename = (text: string) => renames.reduce((out, [pattern, to]) => out.replace(pattern, to), text);

  const writes: FileWrite[] = [];
  /** Adds a new file, refusing one that exists. */
  const create = (path: string, text: string) => {
    if (files.exists(path)) throw new NewPageError(`${path} already exists`);
    writes.push({ path, text, created: true });
  };

  /*------ Slices and Documents ------*/
  for (const { from, to, dir, file, newDir, newFile } of slices) {
    if (files.exists(`src/routes/${newDir}`)) throw new NewPageError(`src/routes/${newDir} already exists`);
    for (const relative of files.list(`src/routes/${dir}`)) {
      const target = relative === file ? newFile : relative;
      create(`src/routes/${newDir}/${target}`, rename(files.read(`src/routes/${dir}/${relative}`)));
    }
    const document = `src/content/${from.id}.ts`;
    if (!files.exists(document)) throw new NewPageError(`${from.id}: its content isn't stored (${document})`);
    create(`src/content/${to.id}.ts`, rename(files.read(document)));
  }

  /*------ Content Store ------*/
  const storeFile = "src/content/pages.ts";
  const store = files.read(storeFile).split("\n");
  for (const { from, to } of slices) {
    const importPattern = new RegExp(`^import \\* as (\\w+) from "#/content/${escape(from.id)}";$`);
    const importAt = store.findIndex((line) => importPattern.test(line));
    const alias = importAt === -1 ? undefined : importPattern.exec(store[importAt] ?? "")?.[1];
    if (!alias) throw new NewPageError(`${storeFile}: no import for ${from.id}`);
    const newAlias = camel(to.id);
    if (store.some((line) => line.startsWith(`import * as ${newAlias} `))) {
      throw new NewPageError(`${storeFile}: ${newAlias} is already imported`);
    }
    store.splice(importAt + 1, 0, `import * as ${newAlias} from "#/content/${to.id}";`);
    const entryPattern = new RegExp(`^(\\s*)(?:(?:"${escape(from.id)}"|${escape(from.id)}): ${alias}|${alias}),$`);
    const entryAt = store.findIndex((line) => entryPattern.test(line));
    const indent = entryAt === -1 ? undefined : entryPattern.exec(store[entryAt] ?? "")?.[1];
    if (indent === undefined) throw new NewPageError(`${storeFile}: no entry for ${from.id}`);
    store.splice(entryAt + 1, 0, `${indent}${to.id === newAlias ? newAlias : `"${to.id}": ${newAlias}`},`);
  }

  /*------ Registry and Messages ------*/
  const registryFile = "src/lib/pages.ts";
  const registry = files.read(registryFile).split("\n");
  const { start, end } = registryBlock({ lines: registry, like, slug: likeSlug, file: registryFile });
  const messages = { fa: readMessages({ files, locale: "fa" }), en: readMessages({ files, locale: "en" }) };
  /** New message keys, in order, with their texts. */
  const added: { key: string; fa: string; en: string }[] = [];
  /** Points a `<field>: m.<key>,` line at a new key: the typed name, or a copy of the old key's texts. */
  const message = ({ line, key, texts }: { line: string; key: string; texts?: { fa: string; en: string } }) => {
    const old = /: m\.(\w+),$/.exec(line)?.[1];
    if (!old) throw new NewPageError(`${registryFile}: can't read the message in «${line.trim()}»`);
    if (key in messages.fa || key in messages.en || added.some((one) => one.key === key)) {
      throw new NewPageError(`messages: ${key} already exists`);
    }
    const copied = texts ?? { fa: messages.fa[old] ?? "", en: messages.en[old] ?? "" };
    added.push({ key, ...copied });
    return line.replace(/m\.\w+,$/, `m.${key},`);
  };

  const part = keyPart(plan.slug);
  const block: string[] = [];
  for (const line of registry.slice(start, end + 1)) {
    const field = /^\s*(\w+):/.exec(line)?.[1];
    if (field === "searchTitle") continue;
    if (field === "id") block.push(line.replace(`"${like.id}"`, `"${plan.pages[0]?.id}"`));
    else if (field === "path") block.push(line.replace(`"${like.path}"`, `"${plan.pages[0]?.path}"`));
    else if (field === "slug") block.push(line.replace(`"${likeSlug}"`, `"${plan.slug}"`));
    else if (field === "subject") block.push(line.replace(/"[^"]*",$/, `${JSON.stringify(name.en)},`));
    else if (field === "name") block.push(message({ line, key: nameKey({ plan, part }), texts: name }));
    else if (field === "short" && plan.group === "department") {
      block.push(message({ line, key: `site_dept_${part}_short`, texts: name }));
    } else if (field === "short") continue;
    else if (field === "description") block.push(message({ line, key: descriptionKey({ plan, part }) }));
    else if (field === "labsDescription") block.push(message({ line, key: `labs_description_${part}` }));
    else block.push(line);
  }
  if (!added.some((one) => one.key === nameKey({ plan, part }))) {
    throw new NewPageError(`${registryFile}: ${like.id}'s entry has no name message`);
  }
  registry.splice(end + 1, 0, ...block);

  writes.push(
    { path: routesFile, text: routes.join("\n"), created: false },
    { path: storeFile, text: store.join("\n"), created: false },
    { path: registryFile, text: registry.join("\n"), created: false },
    ...(["fa", "en"] as const).map((locale) => ({
      path: `messages/${locale}.json`,
      text: appendMessages({
        text: files.read(`messages/${locale}.json`),
        entries: added.map((one) => [one.key, one[locale]] as const),
      }),
      created: false,
    })),
  );

  return {
    writes,
    pages: plan.pages,
    leftovers: leftovers({ writes: writes.filter((write) => write.created), slices }),
  };
}

/*===== Registry =====*/

/** The registry's message key for the copy's name. */
function nameKey({ plan, part }: { plan: CopyPlan; part: string }): string {
  if (plan.group === "department") return `site_dept_${part}`;
  if (plan.group === "office") return `office_name_${part}`;
  return `page_name_${part}`;
}

/** The registry's message key for the copy's description. */
function descriptionKey({ plan, part }: { plan: CopyPlan; part: string }): string {
  if (plan.group === "department") return `department_description_${part}`;
  if (plan.group === "office") return `office_description_${part}`;
  return `page_description_${part}`;
}

/**
 * The lines of `like`'s entry in the registry's list, first and last: a plain `{ … },` found by its id, or the
 * `...departmentPages({ … }),` / `officePage({ … }),` call found by its slug.
 */
function registryBlock({ lines, like, slug, file }: { lines: string[]; like: Page; slug: string; file: string }): {
  start: number;
  end: number;
} {
  const list = lines.findIndex((line) => line.startsWith("const PAGE_LIST = ["));
  if (list === -1) throw new NewPageError(`${file}: no PAGE_LIST`);
  const [key, opener] =
    like.group === "department"
      ? [`slug: "${slug}",`, /^(\s*)\.\.\.departmentPages\(\{$/]
      : like.group === "office"
        ? [`slug: "${slug}",`, /^(\s*)officePage\(\{$/]
        : [`id: "${like.id}",`, /^(\s*)\{$/];
  const at = lines.findIndex((line, index) => index > list && line.trim() === key);
  if (at === -1) throw new NewPageError(`${file}: no entry for ${like.id}`);
  let start = at;
  while (start > list && !opener.test(lines[start] ?? "")) start--;
  const indent = opener.exec(lines[start] ?? "")?.[1];
  if (indent === undefined) throw new NewPageError(`${file}: can't find where ${like.id}'s entry starts`);
  const closer = `${indent}${like.group === "standalone" ? "}," : "}),"}`;
  const end = lines.findIndex((line, index) => index > at && line === closer);
  if (end === -1) throw new NewPageError(`${file}: can't find where ${like.id}'s entry ends`);
  return { start, end };
}

/*===== Messages =====*/

function readMessages({ files, locale }: { files: RepoFiles; locale: "fa" | "en" }): Record<string, string> {
  return JSON.parse(files.read(`messages/${locale}.json`)) as Record<string, string>;
}

/** `text` (a messages file) with `entries` added at its end, the rest of it as it was. */
function appendMessages({ text, entries }: { text: string; entries: readonly (readonly [string, string])[] }): string {
  const close = text.lastIndexOf("}");
  const body = text.slice(0, close).trimEnd();
  const added = entries.map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(",\n");
  return `${body},\n${added}\n}\n`;
}

/*===== Leftovers =====*/

/** Lines of the new files that still name a page copied: its id, its path or its slice folder. */
function leftovers({ writes, slices }: { writes: FileWrite[]; slices: { from: Page; dir: string }[] }): string[] {
  // A one-word id or folder is also a plain word ("privacy", "contact"): it's found through its path, and the folder
  // as a folder.
  const names = slices.flatMap(({ from, dir }) => [
    ...(from.id.includes("-") ? [from.id] : []),
    from.path,
    `routes/${dir}/`,
  ]);
  const pattern = new RegExp(`(?<![\\w-])(${names.map(escape).join("|")})(?![\\w-])`);
  const found = writes.flatMap((write) =>
    write.text
      .split("\n")
      .flatMap((line, index) =>
        pattern.test(line) ? [`${write.path}:${index + 1}: ${line.trim().slice(0, 120)}`] : [],
      ),
  );
  if (found.length <= MAX_LEFTOVERS) return found;
  return [...found.slice(0, MAX_LEFTOVERS), `… and ${found.length - MAX_LEFTOVERS} more`];
}
