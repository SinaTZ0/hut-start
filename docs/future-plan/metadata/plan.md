# Page Metadata: Managed by the Admin, Apart from the Page

Status: planned 2026-11-14, questions answered the same day; steps 1 to 3 built the same day, step 4 left. It comes after the flat pages (every page its own file with its own stored text, [pages.md](../../frontend/pages.md))
and before the CMS's Create/Edit agent ([../cms/cms-plan.md](../cms/cms-plan.md)), by the user's decision.

## Why

Every page's text is now in the store and edited in place. Its metadata isn't: the `<title>`, the search description and
the link preview come from the page registry (`src/lib/pages.ts`) and its Paraglide messages, so only a developer can
change them. The admin can fix a typo in a heading but not the same typo in the search result under it.

Metadata was kept out of in-place editing on purpose (the user's rule: editing a page mustn't quietly change how search
engines see it). That rule stays. What changes is who can reach the metadata: the admin gets one place for it, apart
from the pages, where a change is deliberate and its effect on search is shown before it's saved.

It comes before the agent because the agent's new pages need metadata too, and it's simpler for the agent to fill in
a page's entry in a system that already exists than to invent one.

## General Rules

These decide anything the details below don't cover. If a detail conflicts with a rule, the rule wins.

### 1. Metadata is never edited on the page

The admin changes it on its own admin page (`/admin/pages`), never from a page's edit
mode, and editing a page's visible text never changes its metadata.

**Why:** the user's rule since phase one: a search result changes only when someone means to change it. One place also
shows every page's title side by side, where a missing or duplicate one stands out.

### 2. The code's metadata is the default; the admin's choice overrides it

The registry and its messages keep giving every page a name, a title and description. What the admin saves is stored per page
and wins over them; clearing it brings the default back.

**Why:** a new page (written by us or the agent) has metadata the moment it ships, with no admin step. A deploy never
overwrites what the admin chose, and the admin can always get back to the original.

### 3. Metadata stays out of the page's document

It's stored in its own table, not in `page_content`, and the page's document never holds a title or description for
search.

**Why:** metadata is kept apart from what the page shows ([page-content.md](../../frontend/page-content.md) → The Rules). The page's `head` must be able to
read it without the document, and the two have different rules (limits, who sees them, what a change affects).

### 4. Persian first, English falls back, as everywhere

Each value is `{ fa, en? }`. An English page without its own value shows the Persian one, the same as page content.

**Why:** the site's one language rule; an admin who fills in only Persian still gets a working English page.

### 5. The admin sees the result before saving

Each page's form shows a search-result preview (title, address, description) and a link preview card, and warns, not
refuses, when a title or description is longer than search engines show.

**Why:** the admin isn't an SEO specialist. Showing the cut-off result teaches the limits better than a rule does, and a
warning keeps them free to decide.

### 6. Only the pages the registry lists

The admin page lists every registry page (`sitemap: true` and the rest, by group). Articles and built forms keep the
metadata their own editors already give them; the admin tools, sign-in and server routes have none to manage.

**Why:** the registry is the one list of pages ([pages.md](../../frontend/pages.md) → The Rules), so a page the admin can't find there doesn't exist.

### 7. A page has one name, and everything that names it reads it

The page's name is what the menu, the footer, the breadcrumbs, `/sitemap`, the contact page and the browser tab call
it. An optional search title replaces it in `<title>` only (search results, the tab, link previews). Changing the name
changes all of them at once.

**Why:** the user's decision (menu and breadcrumb names follow the admin's choice, everywhere). The search title is kept
apart because a search title is often longer and more descriptive than a menu can hold: «حریم خصوصی» in the menu,
«بیانیه صیانت از داده‌ها و حفاظت از حریم خصوصی کاربران» in search.

## What It Covers

| Value              | Default (code)                                  | Override (admin)                     |
| ------------------ | ----------------------------------------------- | ------------------------------------ |
| Name               | the registry's `name` message                   | `{ fa, en? }`, up to ~40             |
| Search title       | the registry's `searchTitle` message, else name | `{ fa, en? }`, up to ~60             |
| Search description | the registry's `description` message            | `{ fa, en? }`, up to ~160            |
| Link preview image | the site's default image (`siteImage()`)        | an uploaded image, with its alt text |

Not covered: hiding a page from search (`noindex`, out of `sitemap.xml`) stays with us. One wrong click would hide a
page from Google (the user's decision).

JSON-LD stays code: it's built from the title and the page's facts, so it follows an overridden title by itself.

### Names Today and After

Before step 2 the registry's `title` was both the search title and the breadcrumb name, and the menu had its own
`nav_*` wording. For 18 pages the two differed («رئیس دانشگاه» / «ریاست دانشگاه»): 14 offices, the consultation and
feedback forms, the privacy statement and the systems page. Step 2 made the menu's wording each page's `name` and kept
the old title as its `searchTitle`, so search results and the tab didn't change. The breadcrumbs and `/sitemap` did:
they show the shorter menu wording. The list went to the user before the commit.

A menu link that doesn't name a whole page keeps its own label: one to a part of a page («روسای ادوار دانشگاه» →
the president's office's former presidents), a page linked under another meaning («آزمایشگاه‌های گروه‌ها» → `/research`),
and links to other sites. A department's `short` («برق») stays code; renaming a department is rare and the agent
fixes its short form with it.

### The Preview Image, Pages and Articles

A general page shows its own image if the admin uploaded one, else the site's default. An article or news item keeps
using its cover, picked automatically as now, and isn't managed here. The two are coordinated: both fall back to the
same default (`siteImage()`), and a page's image goes through the same upload, checks and sizes as an article's cover,
so a link to either looks the same in Telegram or WhatsApp (the user's decision).

## Steps

1. **Store and procedures.** Built 2026-11-14 (`src/orpc/page-meta/`, migration `0015_page-meta`). A `page_meta`
   table with a column per value (`name`, `search_title`, `description`, each `{ fa, en? }`, and `image_media_id` with
   `image_alt`), each null for the registry's. `pageMeta.list` (public, every page's choices in both languages) and
   `pageMeta.set` (admin only: replaces a page's choices; an empty value goes back to the registry's, and with none
   left the row goes; checked against the registry's ids and `PAGE_META_LIMITS`, logged). The image is an `article`
   upload claimed and released as any entity's (docs/backend/media.md). No visible change.
2. **Names, then `head` and the menu read the overrides.** Built 2026-11-14 (`src/lib/page-names.ts`). The registry's `title` becomes `name` plus an optional
   `searchTitle` (Names Today and After), and the menu's links that name a whole page take their label from the
   registry instead of a `nav_*` message. `pageText(id)`, the menu, the footer, the breadcrumbs and `/sitemap` take the
   override when there is one. The overrides are loaded once by the site's layout and cached, so a page's `head`
   doesn't wait on a query of its own. Done when, with no overrides stored, every page's tags render exactly as before
   and only the breadcrumbs and `/sitemap` show the menu's wording; with one stored, only that page changes.
3. **The admin page.** Built 2026-11-14 (`/admin/pages`, `/admin/pages/$pageId`). A list of every page by group, with
   its current name, title and description, whether it's changed, and what stands out (a long title or description,
   none at all, a title another page has too), then a form per page with both languages' boxes, each showing its
   default greyed, the previews of rule 5 in either language, the image upload, and a "back to the default" button
   per value. In the admin sidebar under «سایت». The registry's texts take a locale for the defaults; the home page
   offers only its description and image, since its title is the site's name. Every page's `head` now passes the
   chosen image on.
4. **Docs and the admin manual.** `docs/frontend/pages.md` (where a page's metadata comes from), the admin manual's
   chapter, and the agent's instructions: a new page gets a registry entry with its default metadata, as now.

## Decisions

The user's answers, 2026-11-14:

1. **Menu and breadcrumb names follow the admin's choice, everywhere.** Done as one name per page plus an optional
   search title (rule 7).
2. **No switch for hiding a page from search.** It stays with us.
3. **A preview image per page,** the site's default when there's none. Articles and news keep their cover,
   automatically, coordinated with the pages (The Preview Image, Pages and Articles).

## Out of Scope

- The visible text of pages (the content store) and the articles' and forms' own metadata.
- Redirects, canonical addresses and `robots.txt`, which stay code.
- History of metadata changes, as with page content (no revisions, the user's decision).
