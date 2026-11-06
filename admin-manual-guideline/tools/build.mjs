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
  "step",
  "table",
  "keyTopic",
  "keyReview",
  "keyDescription",
  "paragraph",
  "list",
  "steps",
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
const CHAPTERS = [
  "sign-in",
  "articles",
  "list",
  "writing",
  "publishing",
  "hero",
  "pages",
  "forms",
  "form-building",
  "form-publishing",
  "form-results",
];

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
          if (piece.startsWith("[[")) {
            // A button or a date stays whole (a narrow table cell would split it); a long message wraps.
            const label = piece.slice(2, -2);
            return `<span class="ui${label.length <= 28 ? " whole" : ""}">${bidiText(label)}</span>`;
          }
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
  // The key topic's badge, the note's and the warning's labels.
  key: svg(
    '<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',
  ),
  note: svg('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'),
  warn: svg(
    '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  ),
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
  // Thin and dashed, so a box covers as little of the screen as it can and never reads as part of it.
  const stroke = 1.5 * scale;
  const gap = 3 * scale;

  const drawn = marks.map(({ n, style, inset, at, x, y, width: w, height: h }) => {
    // A box is drawn just outside its element, or just inside (`inset`) when its neighbours touch it, as menu items do.
    const grow = inset ? -(gap + 1) : gap;
    // The number sits on the box's top-start corner (right, in Persian), pulled inside the picture at its edges.
    // An inset box's number goes inside it, at the end side (left), clear of a menu item's icon and text; so does one
    // marked `at: "end"`, a line of text or a row of choices whose first word or button the corner would cover.
    const end = inset || at === "end";
    const cx = Math.min(width - r - 2, Math.max(r + 2, end ? x + r + 2 * gap : x + w));
    const cy = Math.min(height - r - 2, Math.max(r + 2, y + (end ? h / 2 : 0)));
    // `dotted` marks what he must not use, or what can't be changed: round dots, set apart from the dashed boxes.
    const line =
      style === "dotted"
        ? ` stroke-dasharray="0 ${4 * scale}" stroke-linecap="round" stroke-width="${2.5 * scale}"`
        : ` stroke-dasharray="${6 * scale} ${4 * scale}" stroke-width="${stroke}"`;
    return [
      `<rect x="${x - grow}" y="${y - grow}" width="${w + 2 * grow}" height="${h + 2 * grow}" rx="${8 * scale}" class="box"${line}/>`,
      `<circle cx="${cx}" cy="${cy}" r="${r}" class="dot" stroke-width="${stroke}"/>`,
      `<text x="${cx}" y="${cy}" class="num" font-size="${15 * scale}">${toPersianDigits(String(n))}</text>`,
    ].join("");
  });

  return `<figure style="--w:${width}px">
  <div class="shot"${width > COLUMN ? " data-zoom" : ""}>
    <img src="images/${chapter}/${id}.png" width="${width}" height="${height}" alt="${escapeHtml(caption)}">
    <svg viewBox="0 0 ${width} ${height}" aria-hidden="true">${drawn.join("")}</svg>
  </div>
  <figcaption><span class="fig-no">${escapeHtml(labels.figure)} ${number}</span> ${inline(caption)}</figcaption>
</figure>`;
}

/**
 * A figure's or a table's number within its chapter, as books number them: «۸-۳» is the third of chapter 8. Persian
 * digits around a `-` stay right-to-left, so the chapter's number reads first. The front page's have no chapter.
 */
const numbered = (chapterNo, n) => toPersianDigits(chapterNo ? `${chapterNo}-${n}` : String(n));

/** A `|`-separated table with its caption above it, as «جدول ۸-۱ …»; its first row is the header. */
function table({ rows, caption, number }) {
  const cells = (row, tag) => row.map((cell) => `<${tag}>${inline(cell)}</${tag}>`).join("");
  const [head, ...body] = rows;
  return `<table class="tab">
  <caption><span class="fig-no">${escapeHtml(labels.table)} ${number}</span> ${inline(caption)}</caption>
  <thead><tr>${cells(head, "th")}</tr></thead>
  <tbody>${body.map((row) => `<tr>${cells(row, "td")}</tr>`).join("")}</tbody>
</table>`;
}

/*===== Blocks =====*/

/**
 * The text format to HTML, block by block: `#`/`##`/`###` headings, paragraphs, `1.` steps, `-` lists,
 * `> [!note]` / `> [!warn]` boxes, `![shot-id] caption` figures, `[!table] caption` tables, and `[!key] description`
 * before a block that is a key topic. `chapterNo` is the chapter's number (none for the front page): it opens the
 * chapter, numbers its figures and tables, and adds the review of its key topics at the end. Returns the HTML, the
 * page's title and its `##` sections (for the sidebar).
 */
function render({ source, chapter, shots, chapterNo }) {
  const lines = source.replace(/\r/g, "").split("\n");
  const out = [];
  let title = "";
  const sections = [];
  const keys = [];
  let figures = 0;
  let tables = 0;
  let pendingKey = null;
  let i = 0;

  /** Collects lines from `i` while `test` holds, stripping what `strip` matches. */
  const take = (test, strip) => {
    const items = [];
    while (i < lines.length && test(lines[i])) items.push(lines[i++].replace(strip, ""));
    return items;
  };

  /**
   * Adds a block. After a `[!key]` line the block is a key topic: it gets the badge in the margin and a row in the
   * review at the chapter's end, named by `kind` (its figure's or table's number, or what sort of block it is).
   */
  const emit = (html, kind) => {
    if (pendingKey === null) return out.push(html);
    const id = `k${keys.length + 1}`;
    keys.push({ id, kind, description: pendingKey });
    pendingKey = null;
    out.push(
      `<div class="key" id="${id}"><span class="key-badge">${ICON.key}<span>${escapeHtml(labels.keyTopic)}</span></span>${html}</div>`,
    );
  };

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    /*------ Key topics ------*/
    const key = /^\[!key\]\s+(.+)$/.exec(line);
    if (key) {
      if (!chapterNo) throw new Error(`${chapter}: [!key] only marks a block of a chapter's own text, not a box's`);
      pendingKey = key[1];
      i++;
      continue;
    }

    /*------ Headings ------*/
    // Each `##` opens a section that folds (<details>, open by default): its heading is the summary, everything up to
    // the next `##` its body. Chrome's find-in-page opens a folded section that holds a match.
    const heading = /^(#{1,3}) (.+)$/.exec(line);
    if (heading) {
      if (pendingKey !== null) throw new Error(`${chapter}: [!key] before a heading: "${line}"`);
      const level = heading[1].length;
      if (level === 1) title = heading[2];
      if (level === 1 && chapterNo) {
        // The chapter's opening, as a book's: its number large beside the title.
        out.push(
          `<header class="opener"><p class="opener-no"><span>${escapeHtml(labels.chapter)}</span><b>${toPersianDigits(String(chapterNo))}</b></p><h1>${inline(heading[2])}</h1></header>`,
        );
      } else if (level === 2) {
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
      const number = numbered(chapterNo, ++figures);
      emit(figure({ chapter, id: shot[1], caption: shot[2], shots, number }), `${escapeHtml(labels.figure)} ${number}`);
      i++;
      continue;
    }

    /*------ Tables ------*/
    // `[!table] caption`, then its rows, `| a | b |`; a `| --- |` row under the header is allowed and dropped. The
    // commit hook's Prettier puts a blank line under the caption and pads the cells; both are taken as they come.
    const caption = /^\[!table\]\s+(.+)$/.exec(line);
    if (caption) {
      i++;
      while (lines[i]?.trim() === "") i++;
      const rows = take((l) => l.startsWith("|"), /^/)
        .filter((row) => !/^\|[\s:|-]+\|?$/.test(row))
        .map((row) =>
          row
            .replace(/^\||\|$/g, "")
            .split("|")
            .map((cell) => cell.trim()),
        );
      if (rows.length < 2) throw new Error(`${chapter}: table "${caption[1]}" needs a header row and at least one row`);
      const number = numbered(chapterNo, ++tables);
      emit(table({ rows, caption: caption[1], number }), `${escapeHtml(labels.table)} ${number}`);
      continue;
    }
    if (line.startsWith("|"))
      throw new Error(`${chapter}: a table needs a "[!table] caption" line above it: "${line}"`);

    /*------ Steps and lists ------*/
    if (/^\d+\. /.test(line)) {
      // Steps split by a picture or a box carry on from their own number (`2.` after a figure), not from 1.
      const start = Number.parseInt(line, 10);
      const items = take((l) => /^\d+\. /.test(l) || /^ {2,}\S/.test(l), /^\d+\. /);
      emit(
        `<ol class="steps" style="counter-reset: step ${start - 1}">${joinContinued(items)
          .map((t) => `<li>${inline(t)}</li>`)
          .join("")}</ol>`,
        escapeHtml(labels.steps),
      );
      continue;
    }
    if (line.startsWith("- ")) {
      const items = take((l) => l.startsWith("- ") || /^ {2,}\S/.test(l), /^- /);
      emit(
        `<ul>${joinContinued(items)
          .map((t) => `<li>${inline(t)}</li>`)
          .join("")}</ul>`,
        escapeHtml(labels.list),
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
      const icon = ICON[type] ?? "";
      emit(
        `<aside class="${type}"><p class="aside-title">${icon}<span>${escapeHtml(labels[type])}</span></p><div class="aside-body">${inside}</div></aside>`,
        escapeHtml(labels[type]),
      );
      continue;
    }

    /*------ Paragraphs ------*/
    const paragraph = take((l) => l.trim() && !/^(#{1,3} |!\[|\d+\. |- |> |\[!|\|)/.test(l), /^/);
    emit(`<p>${inline(paragraph.join(" "))}</p>`, escapeHtml(labels.paragraph));
  }

  if (pendingKey !== null) throw new Error(`${chapter}: [!key] "${pendingKey}" marks nothing: it ends the text`);
  if (sections.length) out.push("</div></details>");

  /*------ Review of the key topics ------*/
  // Last, as a section of its own: every key topic, in order, with a link back to it. A quick reference for the next
  // time he does the task.
  if (keys.length) {
    const id = `s${sections.length + 1}`;
    sections.push({ id, title: labels.keyReview });
    const rows = keys
      .map(
        (k) =>
          `<tr><td><a class="key-ref" href="#${k.id}">${ICON.key}<span>${k.kind}</span></a></td><td>${inline(k.description)}</td></tr>`,
      )
      .join("");
    out.push(
      `<details class="fold review" id="${id}" open><summary><h2>${escapeHtml(labels.keyReview)}</h2>${ICON.chevron}</summary><div class="fold-body">`,
      `<table class="tab"><thead><tr><th>${escapeHtml(labels.keyTopic)}</th><th>${escapeHtml(labels.keyDescription)}</th></tr></thead><tbody>${rows}</tbody></table>`,
      "</div></details>",
    );
  }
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

/** Text inside a CSS string, as `content: "…"` takes it. */
const cssString = (text) => text.replace(/[\\"]/g, "\\$&").replace(/\n/g, " ");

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
function page({ title, body, nav, chapters, current, runningHead }) {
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
<style>
  /* The page's own words for the stylesheet: a step's label, and the running head on each printed page. */
  :root { --step-label: "${cssString(labels.step)}"; }
  @page { @top-right { content: "${cssString(runningHead ?? labels.manualTitle)}"; } }
</style>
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
  chapters.push({
    id,
    file: `${id}.html`,
    ...render({ source, chapter: id, shots, chapterNo: Number.parseInt(id, 10) }),
  });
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
    page({
      title: chapter.title,
      body: chapter.html,
      nav: chapter.nav,
      chapters,
      current: chapter.id,
      runningHead: `${labels.chapter} ${toPersianDigits(String(Number.parseInt(chapter.id, 10)))} · ${chapter.title}`,
    }),
  );
}

/*------ Contents ------*/
const intro = render({ source: await readFile(path.join(ROOT, "intro.md"), "utf8"), chapter: "intro", shots: {} });
// As a book's contents: each chapter with its sections under it, so a task can be found from the front page.
const contents = chapters
  .map(
    (c, i) =>
      `<li><a class="contents-ch" href="${c.file}"><span class="ch-no">${toPersianDigits(String(i + 1))}</span>${inline(c.title)}</a><ol class="contents-sub">${c.sections
        .map((section) => `<li><a href="${c.file}#${section.id}">${inline(section.title)}</a></li>`)
        .join("")}</ol></li>`,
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
