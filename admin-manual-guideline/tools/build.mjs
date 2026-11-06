/*===== Build =====*/
// Turns the chapters' text and screenshots into the folder handed to the admin:
//
//   node admin-manual-guideline/tools/build.mjs
//
// Reads `intro.md`, `labels.json` and every `chapters/<nn-name>/content.md` (in folder-name order), writes
// `manual/index.html` and one `manual/<nn-name>.html` per chapter, and copies the font in. The pages open from disk
// with a double click: no server, no internet, every path relative.
//
// The text format is a small subset of Markdown, described in README.md. The bidi rules found in the RTL test are
// applied here, so the writer never has to think about them:
//   - every Latin run (a word, `v2.1`, `Ctrl + S`, a number) is isolated left-to-right in <bdi>. A number after a
//     Persian letter counts as an Arabic number to the bidi algorithm, and a `-` between two of those doesn't join
//     them, so `081-38411234` would show as `38411234-081` without it, in Latin or Persian digits alike;
//   - a run with no letter in it is a number, written in Persian digits (and `%` as `٪`);
//   - `code` is left-to-right and may break anywhere, so a long address wraps instead of running off the page.

import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "manual");
const FONTS = path.resolve(ROOT, "../node_modules/@fontsource-variable/vazirmatn/files");

const labels = JSON.parse(await readFile(path.join(ROOT, "labels.json"), "utf8"));
for (const key of [
  "manualTitle",
  "contents",
  "prev",
  "next",
  "figure",
  "note",
  "warn",
  "sidebar",
  "theme",
  "sections",
  "features",
  "chapter",
]) {
  if (!labels[key]) throw new Error(`labels.json has no "${key}"`);
}

/*===== Inline Text =====*/

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
// A Latin run: starts with a letter or digit (Persian digits too, as the writer may type them), ends with one (or `%`), and may hold spaces and the punctuation English
// text carries. Brackets stay out: a `(` outside the run and its `)` inside would be mirrored apart.
const LATIN_RUN = /[A-Za-z0-9۰-۹][A-Za-z0-9۰-۹ .,:;@%٪+\-_/#&]*[A-Za-z0-9۰-۹%٪]|[A-Za-z0-9۰-۹]/g;

const escapeHtml = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const toPersianDigits = (text) => text.replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)]);

/** Plain text to HTML with the bidi rules: every Latin run isolated left-to-right, numbers in Persian digits. */
function bidiText(text) {
  let html = "";
  let last = 0;
  for (const match of text.matchAll(LATIN_RUN)) {
    const run = match[0].replace(/[ ,.:;]+$/, "");
    html += toPersianDigits(escapeHtml(text.slice(last, match.index)));
    const shown = /[A-Za-z]/.test(run) ? escapeHtml(run) : toPersianDigits(escapeHtml(run)).replace(/%/g, "٪");
    html += `<bdi dir="ltr">${shown}</bdi>`;
    last = match.index + run.length;
  }
  return html + toPersianDigits(escapeHtml(text.slice(last)));
}

/*===== Chapters =====*/
// Every chapter, in order, by name; its number is its place here, and its folder is `chapters/<nn>-<name>`. The text
// names a chapter as `{{name}}`, never by its number, so putting a chapter in between renumbers only this list and the
// folders.
const CHAPTERS = ["sign-in", "articles", "list", "writing", "publishing", "hero", "pages"];

const folderOf = (name) => `${String(CHAPTERS.indexOf(name) + 1).padStart(2, "0")}-${name}`;

/** The chapters whose text is written, by folder; filled before any page is drawn. */
const writtenChapters = new Set();

/** `{{list}}` → «فصل ۳»: a link once that chapter is written, the words alone until then. */
function chapterRef(name) {
  if (!CHAPTERS.includes(name)) throw new Error(`No chapter "${name}" (CHAPTERS in tools/build.mjs): {{${name}}}`);
  const words = `${escapeHtml(labels.chapter)} ${toPersianDigits(String(CHAPTERS.indexOf(name) + 1))}`;
  const folder = folderOf(name);
  return writtenChapters.has(folder) ? `<a class="ch-ref" href="${folder}.html">${words}</a>` : words;
}

/**
 * One line of the text format to HTML: `code`, [[a button's label]], **bold**, {n} marker references and {{name}}
 * chapter references. `code` is taken out first, so nothing inside it is touched.
 */
function inline(source) {
  return source
    .split(/(`[^`]+`)/)
    .map((part) => {
      if (part.startsWith("`") && part.endsWith("`")) return `<code dir="ltr">${escapeHtml(part.slice(1, -1))}</code>`;
      return part
        .split(/(\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\{\{[a-z-]+\}\}|\{\d+\})/)
        .map((piece) => {
          if (piece.startsWith("[[")) return `<span class="ui">${bidiText(piece.slice(2, -2))}</span>`;
          if (piece.startsWith("**")) return `<strong>${bidiText(piece.slice(2, -2))}</strong>`;
          if (/^\{\{[a-z-]+\}\}$/.test(piece)) return chapterRef(piece.slice(2, -2));
          if (/^\{\d+\}$/.test(piece)) return `<span class="mark">${toPersianDigits(piece.slice(1, -1))}</span>`;
          return bidiText(piece);
        })
        .join("");
    })
    .join("");
}

/*===== Icons =====*/
// Lucide's outlines, inline, so the pages need nothing from the internet.
const svg = (paths) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  chevron: `<span class="chev">${svg('<path d="m6 9 6 6 6-6"/>')}</span>`,
  sidebar: svg('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>'),
  moon: svg('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'),
  sun: svg(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-14.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  ),
};

/*===== Figures =====*/

const COLUMN = 760; // the text column's width in CSS pixels, so markers come out the same size in every picture

/** A screenshot with its numbered boxes drawn over it in an SVG of the image's own pixel size. */
function figure({ chapter, id, caption, shots, number }) {
  const shot = shots[id];
  if (!shot) throw new Error(`${chapter}: no screenshot "${id}" in shots.json (run tools/shoot.mjs ${chapter})`);
  const { width, height, marks } = shot;
  const scale = Math.max(1, width / COLUMN);
  const r = 13 * scale;
  const stroke = 3 * scale;

  const drawn = marks.map(({ n, style, inset, x, y, width: w, height: h }) => {
    // A box is drawn just outside its element, or just inside (`inset`) when its neighbours touch it, as menu items do.
    const grow = inset ? -(stroke + 1) : stroke;
    // The number sits on the box's top-start corner (right, in Persian), pulled inside the picture at its edges.
    // An inset box's number goes inside it, at the end side (left), clear of a menu item's icon and text.
    const cx = Math.min(width - r - 2, Math.max(r + 2, inset ? x + r + 2 * stroke : x + w));
    const cy = Math.min(height - r - 2, Math.max(r + 2, y + (inset ? h / 2 : 0)));
    const dash = style === "dashed" ? ` stroke-dasharray="${8 * scale} ${6 * scale}"` : "";
    return [
      `<rect x="${x - grow}" y="${y - grow}" width="${w + 2 * grow}" height="${h + 2 * grow}" rx="${8 * scale}" class="box"${dash} stroke-width="${stroke}"/>`,
      `<circle cx="${cx}" cy="${cy}" r="${r}" class="dot"/>`,
      `<text x="${cx}" y="${cy}" class="num" font-size="${15 * scale}">${toPersianDigits(String(n))}</text>`,
    ].join("");
  });

  return `<figure style="--w:${width}px">
  <div class="shot"${width > COLUMN ? " data-zoom" : ""}>
    <img src="images/${chapter}/${id}.png" width="${width}" height="${height}" alt="${escapeHtml(caption)}">
    <svg viewBox="0 0 ${width} ${height}" aria-hidden="true">${drawn.join("")}</svg>
  </div>
  <figcaption><span class="fig-no">${escapeHtml(labels.figure)} ${toPersianDigits(String(number))}</span> ${inline(caption)}</figcaption>
</figure>`;
}

/*===== Blocks =====*/

/**
 * The text format to HTML, block by block: `#`/`##`/`###` headings, paragraphs, `1.` steps, `-` lists,
 * `> [!note]` / `> [!warn]` boxes, and `![shot-id] caption` figures. Returns the HTML, the page's title and its
 * `##` sections (for the sidebar).
 */
function render({ source, chapter, shots }) {
  const lines = source.replace(/\r/g, "").split("\n");
  const out = [];
  let title = "";
  const sections = [];
  let figures = 0;
  let i = 0;

  /** Collects lines from `i` while `test` holds, stripping what `strip` matches. */
  const take = (test, strip) => {
    const items = [];
    while (i < lines.length && test(lines[i])) items.push(lines[i++].replace(strip, ""));
    return items;
  };

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    /*------ Headings ------*/
    // Each `##` opens a section that folds (<details>, open by default): its heading is the summary, everything up to
    // the next `##` its body. Chrome's find-in-page opens a folded section that holds a match.
    const heading = /^(#{1,3}) (.+)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      if (level === 1) title = heading[2];
      if (level === 2) {
        if (sections.length) out.push("</div></details>");
        const id = `s${sections.length + 1}`;
        sections.push({ id, title: heading[2] });
        out.push(
          `<details class="fold" id="${id}" open><summary><h2>${inline(heading[2])}</h2>${ICON.chevron}</summary><div class="fold-body">`,
        );
      } else {
        out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      }
      i++;
      continue;
    }

    /*------ Figures ------*/
    const shot = /^!\[([\w-]+)\]\s*(.*)$/.exec(line);
    if (shot) {
      out.push(figure({ chapter, id: shot[1], caption: shot[2], shots, number: ++figures }));
      i++;
      continue;
    }

    /*------ Steps and lists ------*/
    if (/^\d+\. /.test(line)) {
      // Steps split by a picture or a box carry on from their own number (`2.` after a figure), not from 1.
      const start = Number.parseInt(line, 10);
      const items = take((l) => /^\d+\. /.test(l) || /^ {2,}\S/.test(l), /^\d+\. /);
      const from = start > 1 ? ` start="${start}"` : "";
      out.push(
        `<ol class="steps"${from}>${joinContinued(items)
          .map((t) => `<li>${inline(t)}</li>`)
          .join("")}</ol>`,
      );
      continue;
    }
    if (line.startsWith("- ")) {
      const items = take((l) => l.startsWith("- ") || /^ {2,}\S/.test(l), /^- /);
      out.push(
        `<ul>${joinContinued(items)
          .map((t) => `<li>${inline(t)}</li>`)
          .join("")}</ul>`,
      );
      continue;
    }

    /*------ Boxes: a note, a warning, and the chapter's features under its title ------*/
    // A box's lines are the format again, so a box can hold a list as well as paragraphs.
    if (line.startsWith("> ")) {
      const body = take((l) => l.startsWith(">"), /^> ?/);
      const kind = /^\[!(note|warn|features)\]\s*/.exec(body[0]);
      if (kind) body[0] = body[0].slice(kind[0].length);
      const type = kind?.[1] ?? "note";
      const inside = render({ source: body.join("\n"), chapter, shots }).html;
      out.push(`<aside class="${type}"><p class="aside-title">${escapeHtml(labels[type])}</p>${inside}</aside>`);
      continue;
    }

    /*------ Paragraphs ------*/
    const paragraph = take((l) => l.trim() && !/^(#{1,3} |!\[|\d+\. |- |> )/.test(l), /^/);
    out.push(`<p>${inline(paragraph.join(" "))}</p>`);
  }

  if (sections.length) out.push("</div></details>");
  return { html: out.join("\n"), title, sections };
}

/** List items whose text runs on to indented lines: joins each item's lines into one. */
function joinContinued(items) {
  const joined = [];
  for (const item of items) {
    if (/^ {2,}\S/.test(item) && joined.length) joined[joined.length - 1] += " " + item.trim();
    else joined.push(item);
  }
  return joined;
}

/*===== Page =====*/

/**
 * The sidebar: every chapter, the current one's `##` sections nested under it. A chapter's sections fold with the
 * chevron beside it; collapsed to a bar, only the chapter numbers show (the titles stay as tooltips).
 */
function sidebar({ chapters, current }) {
  const items = chapters.map((chapter, index) => {
    const here = chapter.id === current;
    const number = `<span class="ch-no">${toPersianDigits(String(index + 1))}</span>`;
    const sections = chapter.sections
      .map((section) => `<li><a href="${chapter.file}#${section.id}">${inline(section.title)}</a></li>`)
      .join("");
    const fold = sections
      ? `<button type="button" class="toc-fold" aria-expanded="${here}" aria-controls="toc-${chapter.id}" aria-label="${escapeHtml(labels.sections)}">${ICON.chevron}</button>`
      : "";
    return `<li class="toc-ch${here ? " here" : ""}">
  <div class="toc-row"><a href="${chapter.file}" title="${escapeHtml(chapter.title)}"${here ? ' aria-current="page"' : ""}>${number}<span class="toc-label">${inline(chapter.title)}</span></a>${fold}</div>
  ${sections ? `<ol class="toc-sub" id="toc-${chapter.id}"${here ? "" : " hidden"}>${sections}</ol>` : ""}
</li>`;
  });
  return `<nav class="side" id="side" aria-label="${escapeHtml(labels.contents)}"><ol class="toc">${items.join("")}</ol></nav>`;
}

/** The HTML document around a page's body: top bar, sidebar, the body, and the prev/next links. */
function page({ title, body, nav, chapters, current }) {
  const link = (target, label, cls) =>
    target
      ? `<a class="${cls}" href="${target.file}"><span>${escapeHtml(label)}</span>${inline(target.title)}</a>`
      : "<span></span>";
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · ${escapeHtml(labels.manualTitle)}</title>
<link rel="stylesheet" href="assets/manual.css">
<script>
  // Before the first paint, so a remembered night mode or folded sidebar doesn't flash. Storage can be off for file://
  // pages in some browsers; then the defaults (the system's theme, an open sidebar) stand.
  try {
    const theme = localStorage.getItem("manual-theme");
    if (theme) document.documentElement.dataset.theme = theme;
    if (localStorage.getItem("manual-side") === "bar") document.documentElement.dataset.side = "bar";
  } catch {}
  // Ask for the font now, not when the first text is laid out: otherwise the page is laid out in a stand-in font and
  // its lines re-wrap a moment later, when Vazirmatn arrives (a <link rel="preload"> can't help: a page opened from
  // disk has no origin, and Chromium refuses the preload's CORS fetch).
  document.fonts.load("1em Vazirmatn", "ا");
  document.fonts.load("1em Vazirmatn", "a");
</script>
<script src="assets/manual.js" defer></script>
</head>
<body>
<header class="top">
  <button type="button" class="tool" id="side-toggle" aria-controls="side" aria-label="${escapeHtml(labels.sidebar)}">${ICON.sidebar}</button>
  <a class="brand" href="index.html">${escapeHtml(labels.manualTitle)}</a>
  <button type="button" class="tool" id="theme-toggle" aria-label="${escapeHtml(labels.theme)}"><span class="moon">${ICON.moon}</span><span class="sun">${ICON.sun}</span></button>
</header>
<div class="layout">
${sidebar({ chapters, current })}
<div class="scrim" id="scrim" hidden></div>
<div class="content">
<main>
${body}
</main>
${nav ? `<nav class="pager">${link(nav.prev, labels.prev, "prev")}${link(nav.next, labels.next, "next")}</nav>` : ""}
</div>
</div>
</body>
</html>
`;
}

/*===== Run =====*/

const chapterIds = (await readdir(path.join(ROOT, "chapters"), { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .toSorted();

for (const id of chapterIds) {
  if (!CHAPTERS.some((name) => folderOf(name) === id))
    throw new Error(`chapters/${id} isn't in CHAPTERS (tools/build.mjs)`);
  const written = await readFile(path.join(ROOT, "chapters", id, "content.md"), "utf8").then(
    () => true,
    () => false,
  );
  if (written) writtenChapters.add(id);
}

const chapters = [];
for (const id of chapterIds) {
  const source = await readFile(path.join(ROOT, "chapters", id, "content.md"), "utf8").catch(() => null);
  if (source === null) continue; // a chapter whose text isn't written yet stays out of the manual
  const shots = JSON.parse(await readFile(path.join(ROOT, "chapters", id, "shots.json"), "utf8").catch(() => "{}"));
  chapters.push({ id, file: `${id}.html`, ...render({ source, chapter: id, shots }) });
}

await mkdir(path.join(OUT, "assets", "fonts"), { recursive: true });
for (const font of ["vazirmatn-arabic-wght-normal.woff2", "vazirmatn-latin-wght-normal.woff2"]) {
  await copyFile(path.join(FONTS, font), path.join(OUT, "assets", "fonts", font));
}

chapters.forEach((chapter, index) => {
  chapter.nav = { prev: chapters[index - 1], next: chapters[index + 1] };
});
for (const chapter of chapters) {
  await writeFile(
    path.join(OUT, chapter.file),
    page({ title: chapter.title, body: chapter.html, nav: chapter.nav, chapters, current: chapter.id }),
  );
}

/*------ Contents ------*/
const intro = render({ source: await readFile(path.join(ROOT, "intro.md"), "utf8"), chapter: "intro", shots: {} });
const contents = chapters
  .map(
    (c, i) =>
      `<li><a href="${c.file}"><span class="ch-no">${toPersianDigits(String(i + 1))}</span>${inline(c.title)}</a></li>`,
  )
  .join("");
await writeFile(
  path.join(OUT, "index.html"),
  page({
    title: labels.contents,
    body: `${intro.html}\n<h2 class="contents-title">${escapeHtml(labels.contents)}</h2>\n<ol class="contents">${contents}</ol>`,
    chapters,
    current: null,
  }),
);

console.info(`Built ${chapters.length} chapter(s) into ${path.relative(process.cwd(), OUT) || "."}/`);
