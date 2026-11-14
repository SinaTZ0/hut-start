# Page Metadata: Managed by the Admin, Apart from the Page

Status: planned 2026-11-14, not started. It comes after the flat pages (every page its own file with its own stored text, [pages.md](../../frontend/pages.md))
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

The admin changes it on its own admin page (`/admin/pages`, the name is decided in step 3), never from a page's edit
mode, and editing a page's visible text never changes its metadata.

**Why:** the user's rule since phase one: a search result changes only when someone means to change it. One place also
shows every page's title side by side, where a missing or duplicate one stands out.

### 2. The code's metadata is the default; the admin's choice overrides it

The registry and its messages keep giving every page a title and description. What the admin saves is stored per page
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

## What It Covers

| Value              | Default (code)                       | Override (admin)            |
| ------------------ | ------------------------------------ | --------------------------- |
| Search title       | the registry's `title` message       | `{ fa, en? }`, up to ~60    |
| Search description | the registry's `description` message | `{ fa, en? }`, up to ~160   |
| Link preview image | the site's default image             | an uploaded image (`media`) |
| Hidden from search | listed (`sitemap: true`)             | not decided, see questions  |

JSON-LD stays code: it's built from the title and the page's facts, so it follows an overridden title by itself.

## Steps

1. **Store and procedures.** A `page_meta(page_id, meta jsonb, updated_at)` table (migration), with `pageMeta.list`
   (public, small, every override) and `pageMeta.set` / `pageMeta.clear` (admin only, checked against the registry's
   ids and the limits, logged). No visible change.
2. **`head` reads the overrides.** `pageText(id)` (and `pageMeta`) take the override when there is one. The overrides
   are loaded once by the site's layout and cached, so a page's `head` doesn't wait on a query of its own. Done when
   every page's tags render exactly as before with no overrides stored, and with one stored, only that page changes.
3. **The admin page.** A list of every page by group, with its current title and description and whether it's
   overridden, then a form per page with the previews of rule 5 and a "back to the default" button. In the admin
   sidebar.
4. **Docs and the admin manual.** `docs/frontend/pages.md` (where a page's metadata comes from), the admin manual's
   chapter, and the agent's instructions: a new page gets a registry entry with its default metadata, as now.

## Open Questions

1. **Do menu and breadcrumb names follow the title?** The registry's `title` also names a page in the menu, the
   breadcrumbs and `/sitemap`. Recommendation: no, the override is the search title only; the menu's names stay code
   (the agent changes them) so a long search title can't break the menu.
2. **Hiding a page from search** (`noindex`, out of `sitemap.xml`): give the admin that switch, or leave it to us?
   Recommendation: leave it to us; one wrong click hides a page from Google.
3. **One preview image per page, or one for the whole site?** Recommendation: per page, defaulting to the site's.

## Out of Scope

- The visible text of pages (the content store) and the articles' and forms' own metadata.
- Redirects, canonical addresses and `robots.txt`, which stay code.
- History of metadata changes, as with page content (no revisions, the user's decision).
