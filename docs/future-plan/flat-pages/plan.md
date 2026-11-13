# Flat Pages: One Page, One File, Its Own Content

Status: step 1 (the page registry) built, 2026-11-14; steps 2 and 3 not started. This is groundwork for the CMS's Create/Edit agent
([cms-plan.md](../cms/cms-plan.md)), which comes last and isn't part of this plan.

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

### 4. Metadata comes from code

A page's title, description and JSON-LD come from the registry and Paraglide, never from the content store.

**Why:** the CMS rule already in place (`docs/frontend/editable-pages.md`): text that feeds metadata stays in a developer's
hands so an edit can't hurt search results. The registry makes it hold by construction: the store has nowhere to put a
title.

### 5. Page content lives in one store, shaped by the page

A page's editable content is one document in one table, checked by a schema the page declares. Lists (members, labs,
curriculum rows) and files are part of the document, not separate tables.

**Why:** a table per family is exactly the layout coupling we're removing. A document per page, with its own schema,
lets two offices differ without a migration.

### 6. The page system is only for content pages

The home page, articles and news, the phone book, the calendar, the library and documents, the forms and the admin
tools keep their own data and code.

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

### Shape (recommended, settled in this step)

One table:

```text
page_content
  page_id     text primary key   -- the registry id
  content     jsonb not null     -- the page's whole document
  updated_at  timestamp          -- «last updated» and sitemap lastmod
```

Each page declares its document's schema with zod, in a file the server can import (not inside the route slice, since
the server checks every write against it). Text values are `LocalizedText` (`{ fa, en }`), as today. Files are
`stored-file` urls, as today. Lists are arrays of objects with an `id`, so an edit can name one row.

The edit system keeps its controls (`src/components/shared/editable/`) and changes what's behind them: a target becomes
`{ pageId, path }` (`intro`, `members[id=…].phone`) instead of a named column. The server looks up the page's schema,
checks the path exists and the value fits, and writes the document. One procedure for every page replaces the per-family
edit fields (`src/orpc/department/edit-fields.ts`, `src/orpc/office/edit-fields.ts`).

Reads: a page reads its own document (`page.get({ id })`). A page that lists others reads the parts it needs from
theirs, through one procedure (`page.list({ group, pick })`), e.g. `/contact` reading each office's phone, email and
hours, and `/departments` reading each department's counts.

### Questions this step answers before building

- Does the EE department fit? Write its document by hand from today's tables (members, fields with tracks, labs with
  files, documents, milestones) and check every edit control in use today has a path to point at.
- Where do the schemas live (`src/content/<page-id>.ts` is the first guess)?
- What does "computed" look like (lab count = `labs.length`, never stored)?
- How does a seed load a document, and how does `deploy.sh` move today's tables into the store on the server?
- What happens to `updated_at` per family, which sitemap and «last updated» read today?

### Done when

- The table, the schema lookup, `page.get`, `page.list` and the edit procedure exist, with a test that a write outside
  the page's schema is refused (a security boundary, so worth a test).
- The edit controls work against the store on one test page.

## Step 3: Rebuilding the Pages

Simplest first, so each move tests one new thing:

1. **`/privacy`** (or `/alumni`): plain text from Paraglide into the store. Proves the store, the seed, in-place
   editing and both languages.
2. **`/new-students`**: text plus a short list.
3. **One office**: lists, contacts, FAQ, files, and `/contact` reading it.
4. **The EE department, and its labs page**: members, curriculum, files, the families' index.
5. **The rest of the offices and departments**, by copying, once 3 and 4 are right.
6. **Section landings** (about, education, research, campus-life), if they turn out to hold content worth editing.

Each move:

- creates the page's own slice and route, and removes it from the family route when it's the last one there;
- moves its text out of Paraglide (page body only; title and description stay) and its data out of the family tables;
- adds the seed and the `deploy/steps/` file the server needs (the `how-update-server` skill);
- updates `docs/frontend/editable-pages.md` if the editing contract changed.

When the last department and office have moved: drop the `department*` and `office*` tables, their procedures, seeds
(`src/db/departments/`, `src/db/pages/offices*.ts`) and the two family routes, in one commit with its migration and
deploy step.

### Done when

Every content page is its own file, its text is in the store and editable in place, the family tables are gone, and
`docs/frontend/pages.md` and `docs/frontend/editable-pages.md` describe the new way.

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
