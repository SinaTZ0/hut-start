# Flat Pages: One Page, One File, Its Own Content

Status: done, 2026-11-14. Step 1 (the page registry), step 2 (the content store) and step 3 (every page moved, the old
department and office tables dropped) are built. Next is page metadata management ([../metadata/plan.md](../metadata/plan.md)),
then the CMS's Create/Edit agent ([cms-plan.md](../cms/cms-plan.md)), which this plan was groundwork for.

## Why

Today a page family (8 departments, 16 offices) shares one route and one layout, fed by tables shaped for that layout.
That has three costs:

1. **The client must learn our data shape.** To add a department we hand them a structure to fill: a lede, an intro,
   milestones, tracks, members with ranks. It confuses them, and anything outside the shape can't be said.
2. **A page can't differ from its siblings.** If one office wants a section the others don't have, the layout, the table
   and every other office change with it, or the office can't have it.
3. **An agent has to learn the system before it can change a page.** It needs to understand the route, the layout, the
   tables, the procedures and the edit fields to move one paragraph. A page it can read top to bottom is one it can
   change safely.

The way out: **each page is its own file**, written like any page, with its text in one content store that in-place
editing writes to. Pages in a family still look alike, because they're copied from each other and the docs say so, not
because a layout forces it. What several pages share (a department's name in the menu, the list of pages for the
sitemap) moves to one registry, so pages never have to repeat it.

Paraglide stays for everything that isn't page content: the header, footer and menus, buttons, form and API errors,
`aria-label`s, the admin tools, and every page's title and description. What leaves Paraglide is page body text
(`privacy_*`, `new_*`, `alumni_*` and the like), which moves to the store with a Persian and an English value each.

## General Rules

These decide anything the details below don't cover. If a detail conflicts with a rule, the rule wins.

### 1. One page, one route file

Every page has its own slice and its own entry in `src/routes.ts`: `/departments/ee` is `departments_ee/`, not a
`$departmentSlug` route. No layout component is shared between pages of a family. Primitives and `shared/` components
(cards, rows, the editable controls) are still shared, since they're the site's vocabulary rather than a page's
structure.

**Why:** a change to one page touches one file and can't break another page. That's what lets the admin, and later the
agent, ask for "something completely different" on one page.

### 2. Families stay alike by copying, not by code

A family is a group in the registry with a note on what its pages have in common. A new page in a family starts as a
copy of a sibling. Drift is allowed, and the PR review is where a maintainer says one went too far.

**Why:** a layout buys sameness and costs flexibility. Copying gives most of the sameness and keeps all of the
flexibility, and copying is what an agent does well.

### 3. Shared facts live in the registry, never in a page

Anything another page, the menu, the sitemap or search reads (a page's path, name, short name, group, order, icon,
whether it's listed) lives in the registry. A page reads its own entry and never owns a copy of it.

**Why:** phase one hit this. A department's name lived in the database and in `site_dept_*` messages, so a rename on the
page only half applied. One source fixes that for every page.

### 4. Metadata is kept apart from what the page shows

A page's title, description and JSON-LD come from the registry and Paraglide, never from the content store. What the page
shows, its visible heading and the line under it included, is content, and an admin can change all of it. How other
pages name a page (menu, breadcrumbs, lists) goes with the metadata. An admin page for managing metadata comes later.

**Why:** an edit can't hurt search results when search never reads what's edited. Keeping the two apart also frees every
visible text for editing: before, a department's lede and a labs page's intro were locked only because search read them.
The registry makes it hold by construction: the store has nowhere to put a title. Decided 2026-11-14, replacing "text
that feeds metadata isn't editable".

### 5. Page content lives in one store, shaped by the page

A page's editable content is one document in one table, checked by a schema the page declares. Lists (members, labs,
curriculum rows) and files are part of the document, not separate tables.

**Why:** a table per family is exactly the layout coupling we're removing. A document per page, with its own schema,
lets two offices differ without a migration.

### 6. The page system is only for content pages

The home page, articles and news, the phone book, the calendar, the library and documents, the forms and the admin
tools keep their own data and code. Since 2026-11-14 the text these pages show around their data (a heading, a lede,
a section's title) is in the store like any page's; what they list is not.

**Why:** they're small apps with their own rules (a feed, a directory, a schedule, submissions), not pages of text. This
matches the CMS scope the user already set.

## Step 1: The Page Registry

### What it is

`src/lib/pages.ts` (the exact path is decided in this step): a typed list of every page the site serves, plus a doc,
`docs/frontend/pages.md`, explaining the groups, the copy-from-a-sibling rule, and how to add a page.

Each entry:

| Field         | Example                                   | Read by                                        |
| ------------- | ----------------------------------------- | ---------------------------------------------- |
| `id`          | `"dept-ee"`                               | the content store, links between pages         |
| `path`        | `"/departments/ee"`                       | links, sitemap, menu                           |
| `group`       | `"department"`                            | the families' index pages, the docs, the agent |
| `purpose`     | `"The EE department: who teaches, what…"` | developers and the agent (English, not shown)  |
| `title`       | `m.site_dept_ee`                          | `pageMeta`, menu, breadcrumbs                  |
| `short`       | `m.site_dept_ee_short` (optional)         | menus and chips where space is tight           |
| `description` | `m.dept_ee_meta` (optional)               | `pageMeta`                                     |
| `sitemap`     | `true`                                    | `sitemap.xml`, the `/sitemap` page             |
| `section`     | `"education"` (optional)                  | breadcrumbs, the section landing pages         |

Groups (to be confirmed while building): `section` (about, education, research, campus-life), `department`,
`department-labs`, `office`, `standalone` (privacy, alumni, new-students, publications, contact…), `app` (home,
phonebook, calendar, news, documents, forms: listed, but out of the page system per rule 6).

### What changes

The list of pages lives in at least four places today. Each one reads the registry instead:

- `STATIC_ENTRIES` in `src/routes/sitemap/sitemap.ts`, plus the department and office loops there, which call the
  database only to learn slugs.
- `DEPARTMENTS` in `src/lib/university/navigation.ts`, and the links in `NAV_SECTIONS` and `FOOTER_LINKS` that point at
  pages this app serves (outside links stay as they are).
- The `/sitemap` page (`src/routes/sitemap_page/`).
- `SECTION_CRUMBS` in `src/routes/offices_officeSlug/content.ts`.

`src/routes.ts` stays hand-written: it's evaluated by the Vite plugin, and pulling Paraglide into it isn't worth the
risk. Instead, a small test checks that every registry path has a route and every content route has a registry entry,
so neither can be forgotten.

Nothing visible changes in this step. It's a refactor whose test is that the menu, footer, sitemap and breadcrumbs
render exactly as before.

### Done when

- The registry exists with every page, and the four places above read it.
- `docs/frontend/pages.md` exists, and `docs/frontend-flow.md` links to it at the "add a page" step.
- The routes ↔ registry test passes.

## Step 2: The Content Store

### Built (2026-11-14)

The guide is [docs/frontend/page-content.md](../../frontend/page-content.md).

- **Table** `page_content(page_id, content, updated_at)`, migration `0013_page-content`.
- **Schemas** in `src/content/<page-id>.ts`, built from helpers in `src/lib/content/field.ts` that declare a value an
  admin may change and carry its control's label and limits. `src/content/pages.ts` maps page ids to them for the
  server. Each file also declares the starting document, shown until the first edit stores it, so a new page needs no
  seed and no deploy step.
- **Paths** (`src/lib/content/path.ts`): `members[id=…].phone`, `duties[2]`. A row is named by its id, a plain list's
  item by its place. Paths are typed from the schema, so a typo is a type error.
- **Procedures** `page.get`, `page.dates` (for `sitemap.xml`), `page.set`, `page.add`, `page.remove`, `page.file`
  (`src/orpc/page/`). Every write checks the whole document against the page's schema and rolls back if it doesn't
  fit. Photos and files are attached or deleted by comparing the document before and after.
- **Edit controls** take either a stored page's address (`contentAt`) or a per-table target, until step 3 removes the
  per-table targets.
- **`/privacy`** moved to the store as the test page. Its heading, lede and sections are editable; its title and
  description stay in the registry.
- **Test** `src/orpc/page/integration.test.ts`: anything not declared, outside the schema, or breaking the page's own
  rules is refused, and nothing is stored.

### Decided on paper (EE)

All eight departments' seeds convert to documents that fit (`.tmp-claude/flat-pages/step2/`). For step 3:

- A department's labs page has its own document. People stay in the department's document, each with an optional
  `lab: { role, note }`. Each page reads the other's parts it shows. An edit names the document it writes, not the page
  it's shown on.
- Section headings and their ledes move into each page's document. Buttons, empty states and labels stay in Paraglide.
- A department's name and lede, and a labs page's intro, become content. The registry gets a description message for
  each, copied from today's text.
- Computed values (faculty order, counts, paragraphs) are never stored.
- No old versions are kept (decided 2026-11-14).

### Left for step 3

- **`page.list`**, for pages that list others (`/departments`, `/contact`). Built with the library (2026-11-14):
  `/contact` uses it, and `/departments` for the moved departments' figures.
- **Adding a row with a file in one step** (a curriculum row, a labs file). Built with EE: `page.add` takes the row's
  file, uploaded first and deleted again if the row isn't added.
- **An add-row and a remove-row control** for the page. EE's pages add and remove labs, curriculum rows and lab files
  through `page.add` and `page.remove`, with the department pages' own buttons. The offices' rows (steps, staff,
  questions) are still only edited, not added or taken off: a shared control waits for a page that needs one.
- **Moving today's tables** into documents on the server, with a deploy step that keeps row ids, photos and uploaded
  files. Offices: built (`src/db/move-offices.ts`, run by `seed pages offices`); it builds every part an office can
  have and keeps the ones the page's schema declares, refusing an office with something its page has no place for.
  Every part the offices have is in, the press's covers last (a card list with pictures becomes a shelf).
  Departments: built with EE (`src/db/move-departments.ts`, run by `seed departments`); a department's two documents
  are built together.
  Then the `department*` and `office*` tables, and the office seeds, are dropped in a later deploy; from then on a fresh
  database gets each page's `initial`, whose photos are `null`. Done (2026-11-14): the move scripts went with them.

## Step 3: Rebuilding the Pages

Simplest first, so each move tests one new thing:

1. **`/privacy`** (or `/alumni`): plain text from Paraglide into the store. Proves the store, the seed, in-place
   editing and both languages.
2. **`/new-students`**: text plus a short list. Done: its steps are rows whose title, description and link are
   edited in place; adding or removing a step waits for an add-row control, which no page has yet.
3. **One office**: lists, contacts, FAQ, files, and `/contact` reading it. Done with the central library (people with
   photos, systems and links, hours tables, FAQ, files): its document is built from its rows by `seed pages offices`
   (`src/db/move-offices.ts`), so the server keeps its edits and photos; its files stay the forms library's, named by
   key; `/contact` reads its numbers through `page.list`. The president's office followed (2026-11-14), adding
   notices (the archive's posts of one category, through `homeFeed.latest`; the category is in the page's code) and
   former heads (a roster of their own, each with editable years). Then the vice-presidency for education, adding
   numbered duties (a list of texts, added and removed in place) and card lists (each a section; an entry's link is
   edited in a popup). Then the graduate studies office, adding notes (beside the notices, or a section of their own
   when there are none) beside files and notices together. Then the press, adding shelves (a card list whose entries
   have pictures: books, each cover a photo edited in place, and its link in a popup). Then the recruitment board,
   which needed no new part: its duties, notes and files are copies of the vice-presidency's and the graduate office's.
4. **The EE department, and its labs page**: members, curriculum, files, the families' index. Done (2026-11-14): two
   documents, people in the department's (each with their part on the labs page), labs and lab files in the labs
   page's; headings, the department's lede and the labs introduction are content; `/departments` reads EE's figures
   through `page.list`; adding a curriculum row or a lab file takes its file in the same `page.add`.
5. **The rest of the offices and departments**, by copying, once 3 and 4 are right. Departments done (2026-11-14): the
   other seven are copies of EE's slices and schemas, their `initial`s built from their seeds, and the family routes
   `/departments/$departmentSlug` and its labs route are gone. Offices done the same day: the other 21 were generated from one
   template assembled from the moved offices' parts (each office keeps only the parts it has), their documents built
   from their rows by `seed pages offices`, and `/offices/$officeSlug` is gone. The department, office and per-table edit
   procedures went with them (`department.*`, `office.*`, `edit.field`, `edit.file`): `/departments`, `/contact` and
   `sitemap.xml` read only the documents and the registry. The tables, their seeds and the move scripts stayed until the
   server had run the moves, and were dropped after, in a deploy of their own (2026-11-14): the forms library names
   the page that shows a section (`page_id`) instead of its office, the offices' files have their own seed file
   (`src/db/pages/office-files.ts`), and `seed departments` and `seed pages offices` are gone from the deploy tool,
   which refuses a pending step that still runs one, so a server that skipped the moves stops before the drop.
6. **Section landings** (about, education, research, campus-life), if they turn out to hold content worth editing.
   Done (2026-11-14), with every other page: the user asked for every page to be edit friendly. The shared
   `SectionLanding` and `src/lib/university/sections.ts` are gone; each section page is its own slice whose links
   start as its menu section's and are the page's own from then on (changing one leaves the menu alone).

Also moved (2026-11-14): **`/alumni`** and **`/publications`**, which were plain text and links like `/privacy` and
`/new-students`. `/alumni`'s link rows keep their icons by name in the document (not editable), and a link may now be
a `mailto:` address. `/publications` shows each publication's latest issue as a text («شماره ۵، آبان ۱۴۰۴») an admin
types, not a number and a date; the word that finds a publication's posts in the archive is stored but not edited.

Every other page moved the same day (2026-11-14): the four section pages; `/departments`, `/contact`, `/services`,
`/payments` and `/sitemap`; the app pages' own text (`/phonebook`, `/documents`, `/news`, `/calendar`, and the text
around `/feedback`'s and `/consultation`'s forms); and the home page's hero lines, section headings, figures, research
units and help rows. Rule 6 still holds for what those pages list: the feed, the directory, the library, the semester,
the forms' fields and errors and receipts, and the services catalogue (read by the header, footer and home page too)
keep their own data and code. So do the university's own address and numbers, which the footer shows too. `/payments`
moved whole, gateways included, since nothing else reads them. Left out: sign-in, the notes example, a built form and
an article (each edited by its own tool), and the not-found pages.

Each move:

- creates the page's own slice and route, and removes it from the family route when it's the last one there;
- moves its text out of Paraglide (page body only; title and description stay) and its data out of the family tables;
- adds the seed and the `deploy/steps/` file the server needs (the `how-update-server` skill);
- updates `docs/frontend/editable-pages.md` if the editing contract changed.

When the last department and office have moved: drop the `department*` and `office*` tables, their procedures, seeds
(`src/db/departments/`, `src/db/pages/offices*.ts`) and the two family routes, in one commit with its migration and
deploy step. Done; the family routes' place is taken by not-found routes of the two sections (`/departments/$slug/$`,
`/offices/$`), so a wrong address there still gets that section's message and a link back.

### Done when

Every content page is its own file, its text is in the store and editable in place, the family tables are gone, and
`docs/frontend/pages.md` and `docs/frontend/editable-pages.md` describe the new way.

## What In-Place Editing Is For

Decided by the user, 2026-11-14: an admin fixes what a page already shows (a typo, an old phone number, a moved link, a
new photo). Anything that changes a page's shape (a row added or taken off, a new section, a different layout) goes to
the Create/Edit agent as a PR. So no page gets add-row or remove-row controls, though the server's `page.add` and
`page.remove` stay for the few lists that already have them (duties, files) and for the agent.

## Risks

- **The production database becomes the source of truth for content.** Today a reseed can restore a page from git.
  After this, it can't, so backups matter before step 3 starts (check what `deploy.sh` backs up today).
- **24 page files instead of 2.** A fix to "all department pages" becomes eight edits. That's the price of rule 1, and
  it's paid by copying (or by an agent) rather than by a layout.
- **The edit system is rewritten underneath.** Its controls stay, but every editable page today moves to the new
  backing. Step 2's test page has to cover every control before step 3 starts.

## Out of Scope

- The Create/Edit agent itself ([cms-plan.md](../cms/cms-plan.md)).
- The home page, articles, news, phone book, calendar, library, documents, forms and admin tools (rule 6).
- Dropping English. Each page keeps a Persian and an English value for every text.
