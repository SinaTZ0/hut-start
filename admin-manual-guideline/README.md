# Admin manual

The Persian guide for the website's admin, kept apart from the app. **`manual/` is what gets handed over**: a folder
of HTML pages that opens with a double click on `manual/index.html`, offline, in any browser. "Print → Save as PDF"
on a page gives an A4 PDF with Persian page numbers.

Why HTML and not a PDF: the browser already lays out mixed Persian and English correctly, the text stays searchable
and copyable, and a PDF is still one print away. Why the pointers are drawn over the screenshots instead of into
them: the numbers stay sharp at any zoom, and re-taking a screenshot moves them with the page.

A screenshot is shown at most as wide as the text column (760 px); one taken wider is shown smaller there, and a click
opens it at its own size, numbers included (`manual/assets/manual.js`). Show the page around what you mark, not only
the part itself: the whole window, or a band of it across its whole width (`wide: true` in `shots.mjs`), so he can
find the part on his own screen; the numbers say where to look. The one exception is numbers on small controls
side by side (a toolbar, the bar over a selected photo): shrunk with the whole window, the numbers would cover them,
so crop to the column that holds them instead. The window is a 1366×768 laptop's, the default in
`tools/shoot.mjs` (the site's header overflows windows under 1280 px for now). On a local copy the photos copied from
the old site don't load: crop above them rather than show broken images.

## Folder

```
writing-guide.md            how the Persian is written: reader, tone, the text format (read by Codex)
intro.md, labels.json       the front page's text and the pages' fixed words (written by Codex)
scope.md                    what each chapter covers: its «در این فصل» list and what isn't done in it (English)
chapters/<nn-name>/
  brief.md                  the facts of the chapter, in English: steps, exact screen labels, pictures (by Claude)
  shots.mjs                 which screenshots to take and what each number marks
  shots.json                where the numbers go (written by tools/shoot.mjs)
  content.md                the chapter's Persian text (written by Codex from brief.md)
tools/shoot.mjs             takes a chapter's screenshots from the running app
tools/write-chapter.sh      has Codex write a chapter's content.md from its brief and pictures
tools/build.mjs             turns the text and screenshots into manual/
manual/                     the result: index.html, one page per chapter, assets/, images/
```

## Making a chapter

1. Run the app locally (`pnpm build`, then `PORT=3000 node --env-file=.env .output/server/index.mjs`) with realistic
   data, signed-in pages included: the articles chapters need written articles in every state (draft, scheduled,
   published, published with edits, and a scheduled one that missed its time), one complete article with a photo, a
   photo set, a table and a file, and for the slides chapter, slides and a published article with several photos that
   load locally (each `shots.mjs` says what it needs at its top). Screenshots are desktop, light theme,
   Persian.
2. Write `chapters/<nn-name>/shots.mjs` and take the pictures:
   `node --env-file=.env admin-manual-guideline/tools/shoot.mjs <nn-name> --base http://localhost:3000`.
3. Write `brief.md`: every fact the chapter needs and the exact Persian labels from `messages/fa.json`, nothing
   left for the writer to guess.
4. Have Codex write `content.md` from the brief and the pictures:
   `bash admin-manual-guideline/tools/write-chapter.sh <nn-name>`. Its notes on anything unclear in the brief land in
   `chapters/<nn-name>/writer-notes.txt`; fix the brief and run it again rather than patching its Persian by hand.
   For a change to an approved chapter, describe it in the brief and add `revise`: Codex keeps the approved wording
   and changes only what the brief's "Tables and key topics" section asks.
5. `node admin-manual-guideline/tools/build.mjs`, then read the pages in a browser.

## The text format

Described in `writing-guide.md`. In short: `#`/`##`/`###` headings, paragraphs, `1.` steps, `-` lists,
`> [!note]` and `> [!warn]` boxes, `![shot-id] caption` figures, `[!table] caption` with `| a | b |` rows; inline
`[[screen label]]`, `{n}` for a figure's numbers, `` `code` `` for anything Latin he types, `**bold**`. Each chapter
opens with a `> [!features]` box, «در این فصل», copied in its brief from `scope.md`. A `[!key] name` line before a
block makes it a key topic: a badge in the margin and a row in the review the build adds at the chapter's end.

The look follows Cisco Press's technical books: the chapter's number large beside its title, figures and tables
numbered by chapter («شکل ۸-۳»), «گام ۱» hanging beside each step, notes and warnings between two rules, tables with a
shaded header and rules only between rows, key topics, and a contents page listing every chapter's sections.

Chapters are named, never numbered, in the text: `{{list}}` shows as «فصل ۳», a link once that chapter is written.
Their order is `CHAPTERS` in `tools/build.mjs`, and each folder is `<nn>-<name>` to match. Putting a chapter in between
means adding its name there and renaming the later folders (and their `manual/images/` folders); no text changes.

The build applies the right-to-left rules found in the first test, so the text never has to: every Latin word or
number is isolated left-to-right (otherwise `081-38411234` shows as `38411234-081`), numbers become Persian digits,
and `code` may break anywhere so long addresses wrap.
