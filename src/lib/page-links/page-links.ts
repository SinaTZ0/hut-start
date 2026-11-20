import { type Page, type PageGroup, PAGES, type PageText } from "#/lib/pages";
import { FOOTER_LINKS, NAV_SECTIONS, type NavLink } from "#/lib/university/navigation";

/*===== Page Links =====*/
// Where the site lists or names its pages, so a change to one (a new page beside its siblings, a rename, a move, a
// removal) reaches every place that should show it (docs/frontend/page-links.md). Three kinds:
//
// - lists that read the registry (`pagesIn`, `DEPARTMENTS`, `PAGES`) and so show a new page on their own;
// - places kept by hand: the menu and the footer, code that names a page by its id, and links in the pages' own
//   documents, which the admin edits;
// - texts that count a group's pages («هشت گروه»), wrong by one after a new page.
//
// It reads the code and the documents it's given, never a hand-kept list, so it can't fall behind them. The docs' map is
// built from each page's `initial` (`pnpm page-links`); the studio's agent asks for one page against the live documents
// (`page-doc links <page-id>`, tools/agent-supervisor/box/tools/page-doc.mts).

/** The repository as the map reads it, by paths from its root. */
export type RepoReader = {
  read: (path: string) => string;
  /** Every file under a folder, by paths from that folder, sorted. */
  list: (dir: string) => string[];
};

/** A page's document: the saved one when `saved`, else its `initial`. */
export type PageDocument = { id: string; content: unknown; saved: boolean };

/** A place kept by hand that names pages: a link list in the menu, a line of code, a list in a page's document. */
export type HandKeptPlace = {
  kind: "menu" | "footer" | "code" | "document";
  /** Where it is, as a person finds it. */
  where: string;
  /** The file to change: the code, or the document's `initial` (a saved document is changed with `page-doc`). */
  file: string;
  /** For a document: the page whose document it is. */
  document?: { id: string; saved: boolean };
  /** The pages it names, by id, in its order. */
  pages: string[];
};

/** A text that counts a group's pages: `count` is the number it says. */
export type CountPlace = {
  where: string;
  file: string;
  document?: { id: string; saved: boolean };
  group: PageGroup;
  count: number;
  text: string;
};

/**
 * A file that lists a group's pages from the registry, or every page (`group: null`). `owner` is the page whose own
 * route slice it's in (a department's "other departments").
 */
export type RegistryReader = { file: string; group: PageGroup | null; owner?: string };

export type PageLinks = { readers: RegistryReader[]; handKept: HandKeptPlace[]; counts: CountPlace[] };

/*===== Building the Map =====*/

const BY_PATH = new Map(PAGES.map((entry) => [entry.path, entry]));
const BY_ID = new Map(PAGES.map((entry) => [entry.id, entry]));

/** The page a link leads to, by its path without a fragment or query; none for any other address. */
function pageAt(href: string): Page | undefined {
  return href.startsWith("/") ? BY_PATH.get(href.replace(/[#?].*$/, "") || "/") : undefined;
}

/**
 * Every place that lists the site's pages, read from the code in `files` and the `documents` given.
 * `messages` are the message files' texts by locale, searched for counts.
 */
export function pageLinks({
  files,
  documents,
  messages,
}: {
  files: RepoReader;
  documents: PageDocument[];
  messages: Record<string, Record<string, unknown>>;
}): PageLinks {
  const sources = sourceFiles(files);
  return {
    readers: registryReaders({ files, sources }),
    handKept: [...menuPlaces(), ...codePlaces({ files, sources }), ...documentPlaces(documents)],
    counts: [...documentCounts(documents), ...messageCounts(messages)],
  };
}

/*------ Code ------*/

/** Not the site's own pages and lists: the registry, the tools that read it whole, tests, stories, admin pages. */
const SKIPPED = [
  /^src\/lib\/pages\.ts$/,
  /^src\/lib\/(new-page|page-links)\//,
  // The API reads the registry to check a page id, not to list pages; `sitemap.xml` is a route.
  /^src\/orpc\//,
  /^src\/paraglide\//,
  /^src\/routeTree\.gen\.ts$/,
  /^src\/routes\/(admin|design_study)/,
  /^src\/components\/shared\/editable\//,
  /\.(test|stories)\.tsx?$/,
];

/** The app's source files that may list pages, by paths from the repository's root. */
function sourceFiles(files: RepoReader): string[] {
  return files
    .list("src")
    .map((path) => `src/${path}`)
    .filter((path) => /\.tsx?$/.test(path) && !SKIPPED.some((pattern) => pattern.test(path)));
}

/** The files that list a group's pages from the registry, whatever they show. */
function registryReaders({ files, sources }: { files: RepoReader; sources: string[] }): RegistryReader[] {
  const owners = sliceOwners(files);
  return sources.flatMap((file) => {
    const text = files.read(file);
    const groups = new Set<PageGroup | null>();
    for (const [, group] of text.matchAll(/\bpagesIn\("([a-z-]+)"\)/g)) groups.add(group as PageGroup);
    // `DEPARTMENTS` is `pagesIn("department")` (src/lib/university/navigation.ts).
    if (/import \{[^}]*\bDEPARTMENTS\b[^}]*\} from "#\/lib\/university\/navigation"/.test(text)) {
      groups.add("department");
    }
    if (/import \{[^}]*\bPAGES\b[^}]*\} from "#\/lib\/pages"/.test(text)) groups.add(null);
    const owner = owners.get(/^src\/routes\/([^/]+)\//.exec(file)?.[1] ?? "");
    return [...groups].map((group) => ({ file, group, ...(owner && { owner }) }));
  });
}

/** Route slice folders and the page each serves, from `src/routes.ts`: a page's own files naming it don't list it. */
function sliceOwners(files: RepoReader): Map<string, string> {
  const owners = new Map<string, string>();
  for (const [, path = "", dir = ""] of files.read("src/routes.ts").matchAll(/route\("([^"]+)", "([^"/]+)\//g)) {
    const owner = BY_PATH.get(path);
    if (owner) owners.set(dir, owner.id);
  }
  return owners;
}

/** Each line of code outside the menu that names a page by its id, other than a page naming itself. */
function codePlaces({ files, sources }: { files: RepoReader; sources: string[] }): HandKeptPlace[] {
  const owners = sliceOwners(files);
  return sources
    .filter((file) => file !== MENU_FILE)
    .flatMap((file) => {
      const own = /^src\/routes\/([^/]+)\//.exec(file)?.[1];
      return files
        .read(file)
        .split("\n")
        .flatMap((line, index) => {
          const named = [...line.matchAll(/\b(?:pageLink|pageHref|page)\("([a-z0-9-]+)"\)/g)].map(([, id = ""]) => id);
          const pages = [...new Set(named)].filter((id) => id !== (own && owners.get(own)));
          const where = `${file}:${index + 1}`;
          return pages.length ? [{ kind: "code" as const, where, file, pages }] : [];
        });
    });
}

/*------ The Menu and the Footer ------*/

const MENU_FILE = "src/lib/university/navigation.ts";

/** A message's English text: the map's notes are in English, like the docs and the agent's rules. */
function english(text: () => string): string {
  return (text as PageText)({}, { locale: "en" });
}

/** The pages a list of links leads to, by id. */
function linkedPages(links: NavLink[]): string[] {
  return links.flatMap((link) => pageAt(link.href)?.id ?? []);
}

/**
 * The menu's groups and the footer. The menu's departments are left out: they're `DEPARTMENTS`, the registry's (a
 * reader of its own).
 */
function menuPlaces(): HandKeptPlace[] {
  const menu = NAV_SECTIONS.flatMap((section) =>
    section.groups.map((group) => ({
      kind: "menu" as const,
      where: `the menu: ${english(section.page.name)} → ${english(group.title)}`,
      file: MENU_FILE,
      pages: linkedPages(group.links).filter((id) => BY_ID.get(id)?.group !== "department"),
    })),
  );
  const footer = { kind: "footer" as const, where: "the footer", file: MENU_FILE, pages: linkedPages(FOOTER_LINKS) };
  return [...menu, footer].filter((place) => place.pages.length > 0);
}

/*------ Documents ------*/

type JsonPath = (string | number)[];

/** Every string in a document, with its path. */
function* strings(value: unknown, path: JsonPath = []): Generator<{ path: JsonPath; text: string }> {
  if (typeof value === "string") yield { path, text: value };
  else if (Array.isArray(value)) for (const [index, item] of value.entries()) yield* strings(item, [...path, index]);
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) yield* strings(item, [...path, key]);
  }
}

/** The value at `path` in `value`. */
function at(value: unknown, path: JsonPath): unknown {
  return path.reduce<unknown>((out, key) => (out as Record<string | number, unknown> | undefined)?.[key], value);
}

/** `groups[0].links`, as the agent finds it in `page-doc get`'s JSON. */
function pathText(path: JsonPath): string {
  return (
    path.map((key, index) => (typeof key === "number" ? `[${key}]` : index ? `.${key}` : key)).join("") || "(root)"
  );
}

/** A titled object's Persian title, as the admin reads it. */
function titleOf(value: unknown): string | undefined {
  const title = (value as { title?: unknown } | undefined)?.title;
  if (typeof title === "string") return title;
  const fa = (title as { fa?: unknown } | undefined)?.fa;
  return typeof fa === "string" && fa ? fa : undefined;
}

/**
 * Each list in each document that links to the site's pages: a link in a list of rows belongs to the list (the
 * education page's «امور آموزشی»), any other to the object that holds it. A link to the document's own page is left out.
 */
function documentPlaces(documents: PageDocument[]): HandKeptPlace[] {
  return documents.flatMap((document) => {
    const lists = new Map<string, HandKeptPlace>();
    for (const { path, text } of strings(document.content)) {
      const target = pageAt(text);
      if (!target || target.id === document.id) continue;
      const lastRow = path.findLastIndex((key) => typeof key === "number");
      const listPath = lastRow === -1 ? path.slice(0, -1) : path.slice(0, lastRow);
      const key = pathText(listPath);
      const owner = at(document.content, lastRow === -1 ? listPath : listPath.slice(0, -1));
      const title = titleOf(owner);
      const place = lists.get(key) ?? {
        kind: "document" as const,
        where: `the ${document.id} page's document: ${key}${title ? ` «${title}»` : ""}`,
        file: `src/content/${document.id}.ts`,
        document: { id: document.id, saved: document.saved },
        pages: [],
      };
      if (!place.pages.includes(target.id)) place.pages.push(target.id);
      lists.set(key, place);
    }
    return [...lists.values()];
  });
}

/*------ Counts ------*/

/** Number words up to twenty, by locale, at their value's index. */
const NUMBER_WORDS = {
  fa: "صفر یک دو سه چهار پنج شش هفت هشت نه ده یازده دوازده سیزده چهارده پانزده شانزده هفده هجده نوزده بیست".split(" "),
  en: "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(
    " ",
  ),
};

/** What a group's pages are called after a number, by locale. */
const COUNTED: Partial<Record<PageGroup, { fa: string; en: string }>> = {
  department: { fa: "گروه", en: "department" },
  office: { fa: "(?:دفتر|اداره)", en: "office" },
};

/** A number from two up, as a word or in digits, before a noun; group 1 is the number. */
function countPattern(nouns: { fa: string; en: string }): RegExp {
  const words = [...NUMBER_WORDS.fa.slice(2), ...NUMBER_WORDS.en.slice(2)].join("|");
  return new RegExp(`(?:^|[\\s«(])(${words}|[0-9]+|[۰-۹]+)\\s+(?:${nouns.fa}|${nouns.en})`, "i");
}

/** A number as `countPattern` matched it, as a number. */
function numberOf(match: string): number {
  const word = match.toLowerCase();
  const index = Math.max(NUMBER_WORDS.fa.indexOf(word), NUMBER_WORDS.en.indexOf(word));
  if (index !== -1) return index;
  return Number(word.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))));
}

/**
 * The groups whose pages `text` counts, with the number it says. Any number: after a page is added the registry has
 * one more than the text says.
 */
function countsIn(text: string): { group: PageGroup; count: number }[] {
  return Object.entries(COUNTED).flatMap(([group, nouns]) => {
    const match = countPattern(nouns).exec(text);
    return match?.[1] ? [{ group: group as PageGroup, count: numberOf(match[1]) }] : [];
  });
}

function documentCounts(documents: PageDocument[]): CountPlace[] {
  return documents.flatMap((document) =>
    [...strings(document.content)].flatMap(({ path, text }) =>
      countsIn(text).map(({ group, count }) => ({
        where: `the ${document.id} page's document: ${pathText(path)}`,
        file: `src/content/${document.id}.ts`,
        document: { id: document.id, saved: document.saved },
        group,
        count,
        text,
      })),
    ),
  );
}

function messageCounts(messages: Record<string, Record<string, unknown>>): CountPlace[] {
  return Object.entries(messages).flatMap(([locale, texts]) =>
    Object.entries(texts).flatMap(([key, text]) =>
      typeof text === "string"
        ? countsIn(text).map(({ group, count }) => ({
            where: `the message \`${key}\``,
            file: `messages/${locale}.json`,
            group,
            count,
            text,
          }))
        : [],
    ),
  );
}

/*===== One Page =====*/

/** What the map says of one page and its group: the places that name it by hand, its group's readers and counts. */
export function linksOf({ links, id }: { links: PageLinks; id: string }) {
  const entry = BY_ID.get(id);
  return {
    entry,
    handKept: links.handKept.filter((place) => place.pages.includes(id)),
    readers: links.readers.filter((reader) => reader.group === null || reader.group === entry?.group),
    counts: links.counts.filter((place) => place.group === entry?.group),
  };
}

/**
 * The agent's note on one page (`page-doc links`): where it's listed by hand, which texts count its group, and which
 * lists show its group from the registry. In English, like the agent's rules.
 */
export function describeLinks({ links, id }: { links: PageLinks; id: string }): string {
  const { entry, handKept, counts } = linksOf({ links, id });
  if (!entry) return `${id}: no such page in the registry (src/lib/pages.ts).`;
  const lines = [`${entry.id} (${entry.path}), in the registry's \`${entry.group}\` group.`, ""];
  lines.push(
    handKept.length
      ? "Listed by hand in these places; a new page of its kind is on none of them until it's added:"
      : "No place lists it by hand.",
  );
  for (const place of handKept) lines.push(`- ${placeLine(place)}`);
  // Said either way: round 11's agent, told to correct the count texts, searched six minutes for an office count.
  // The studio's bridge looks for "No text counts" (newPageNote in tools/agent-supervisor/box/bridge/bridge.mjs).
  if (counts.length) {
    const size = PAGES.filter((one) => one.group === entry.group).length;
    lines.push("", `Texts that count the ${entry.group} pages (the registry has ${size}):`);
    for (const place of counts) lines.push(`- ${placeLine(place)}: «${place.text}»`);
  } else {
    lines.push("", `No text counts the ${entry.group} pages.`);
  }
  const readers = [...readerLines({ links, group: entry.group }), ...readerLines({ links, group: null })];
  if (readers.length) {
    lines.push("", `These read the registry, so a new ${entry.group} page is on them without a change:`);
    for (const reader of readers) lines.push(`- ${reader}`);
  }
  return lines.join("\n");
}

/**
 * A place in one line, with how to change it: a document through `page-doc`, saved or not (its `initial` is never
 * changed for an existing page: AGENTS.md → Changing What a Page Shows), anything else in its file.
 */
function placeLine(place: HandKeptPlace | CountPlace): string {
  if (place.document) return `${place.where} (\`page-doc get ${place.document.id}\`)`;
  return "kind" in place && place.kind === "code" ? place.where : `${place.where} (${place.file})`;
}

/** The files that read a group from the registry (every page: `null`), the group's own pages' files as one line. */
function readerLines({ links, group }: { links: PageLinks; group: PageGroup | null }): string[] {
  const readers = links.readers.filter((reader) => reader.group === group);
  const own = readers.filter((reader) => group && reader.owner && BY_ID.get(reader.owner)?.group.startsWith(group));
  return [
    ...readers.filter((reader) => !own.includes(reader)).map((reader) => `\`${reader.file}\``),
    ...(own.length ? [`each ${group} page's own route slice (${own.length} files)`] : []),
  ];
}

/*===== The Docs' Map =====*/

/** Page ids as code, in a line. */
function ids(pages: string[]): string {
  return pages.map((id) => `\`${id}\``).join(", ");
}

/** `docs/frontend/page-links.md`: the map of every page, built from the code and each page's `initial`. */
export function renderLinksDoc(links: PageLinks): string {
  const groups = [...new Set(PAGES.map((entry) => entry.group))];
  const readerSections = [...groups, null].flatMap((group) => {
    const lines = readerLines({ links, group });
    if (!lines.length) return [];
    return [`- **${group ? `Every \`${group}\` page:**` : "Every page:**"} ${lines.join(", ")}`];
  });
  const section = (kinds: HandKeptPlace["kind"][]) =>
    links.handKept
      .filter((place) => kinds.includes(place.kind))
      .map((place) => `- **${place.kind === "code" ? `\`${place.where}\`` : place.where}:** ${ids(place.pages)}`);

  return [
    "# Page Links",
    "",
    "<!-- Built by `pnpm page-links` (src/lib/page-links/); don't edit it by hand. `page-links.test.ts` fails when it",
    "     falls behind the code. -->",
    "",
    "Where the site lists or names its pages, so a change to one (a new page beside its siblings, a rename, a move, a",
    "removal) reaches every place that shows it. It's built from the code and the pages' documents, never kept by hand,",
    "so it can't fall behind them.",
    "",
    "- **A list that reads the registry shows a new page on its own.** Nothing to do but check it.",
    "- **A place kept by hand shows only what someone put there:** the menu, the footer, code that names a page by its",
    "  id, and the links in the pages' documents. A new page is on none of them; add it where it belongs beside its",
    "  siblings, and a renamed or removed page's links change with it.",
    "- **A text that counts a group's pages** («هشت گروه») is wrong by one after a new page or a removal.",
    "",
    "The documents here are their `initial`s. The admin edits the saved ones, which can differ: `page-doc links",
    "<page-id>` in the studio's box reads the live ones (`tools/agent-supervisor/box/tools/page-doc.mts`), and",
    "`linksOf` in `src/lib/page-links/page-links.ts` gives the same for code.",
    "",
    "## Lists That Read the Registry",
    "",
    ...readerSections,
    "",
    "## Places Kept by Hand",
    "",
    "### The Menu and the Footer",
    "",
    `In \`${MENU_FILE}\` (\`NAV_SECTIONS\`, \`FOOTER_LINKS\`). The menu's departments are the registry's. The \`/sitemap\``,
    "page shows the menu and the footer, so it follows them.",
    "",
    ...section(["menu", "footer"]),
    "",
    "### Code",
    "",
    "A line that names a page by its id (`pageLink`, `pageHref`, `page`), other than a page naming itself.",
    "",
    ...section(["code"]),
    "",
    "### Page Documents",
    "",
    "Each list of links in a page's document (`src/content/<page-id>.ts`), at its path in the document's JSON.",
    "",
    ...section(["document"]),
    "",
    "## Texts That Count Pages",
    "",
    ...links.counts.map(
      (place) =>
        `- **${place.where}** (\`${place.file}\`) says ${place.count} \`${place.group}\` pages: «${place.text}»`,
    ),
    "",
  ].join("\n");
}
