# Pages

Every page the site serves is listed once in the page registry, `src/lib/pages.ts`. The registry holds the facts that
other places read about a page; the page's own file holds everything else.

## The Rules

- **One page, one route file.** Every page has its own slice and its own line in `src/routes.ts`: `/departments/ee` is
  `departments_ee/`, never a `$slug` route, and no layout is shared between pages of a group. Primitives and `shared/`
  components are still shared: they're the site's vocabulary, not a page's structure. **Why:** a change to one page
  touches one file and can't break another, so any page can become something completely different, and an agent can
  read a page top to bottom before changing it.
- **Groups stay alike by copying, not by code.** A new page starts as a copy of its closest sibling and may drift. A
  layout buys sameness and costs flexibility; copying keeps most of the sameness and all of the flexibility, and it's
  what an agent does well. The cost: a change to "every department" is eight edits.
- **Shared facts live in the registry, never in a page.** Anything another place reads about a page is in its entry
  (below), and a page never keeps its own copy.
- **Its content is the page's own** ([page-content.md](page-content.md)): one document per page, with its own schema.
  What other places show too (the services, the university's address and numbers, the menu) and what an app lists
  (the feed, the phone book, the semester, a form's fields) keep their own data and code.

## Why a Registry

A page's path and name are read in many places: the menu and footer, `sitemap.xml`, the `/sitemap` page,
breadcrumbs, the contact page, the departments index. When each kept its own copy, a rename landed in some of them and
not others (a department's name lived both in the database and in `site_dept_*` messages). Now each fact has one home,
and a typo in a link is a type error.

## What an Entry Holds

| Field         | What it's for                                                                           |
| ------------- | --------------------------------------------------------------------------------------- |
| `id`          | How code names the page: `pageHref("office-library")`, `pageText("privacy")`            |
| `path`        | The plain path, without the locale prefix                                               |
| `group`       | Which family the page belongs to (below)                                                |
| `purpose`     | One English sentence on what the page is for, for developers and agents; never shown    |
| `title`       | The page's name as a message: its `<title>`, and its label in breadcrumbs and lists     |
|               | Not its visible heading, which is page content ([page-content.md](page-content.md))     |
| `short`       | A shorter name where space is tight (departments: «برق»)                                |
| `description` | The search description, when it's a message                                             |
| `section`     | The main menu section it sits under, for its breadcrumb and the contact page's grouping |
| `sitemap`     | Whether `sitemap.xml` lists it                                                          |

Only facts that something other than the page reads belong here. A page's body text, its lists and its files don't.

## Groups

Pages in a group are alike. There is no shared layout that makes them so: a new page in a group starts as a copy of a
sibling, and may then grow its own way. Review is where someone says it went too far.

| Group             | Pages                                                       | Start from                     |
| ----------------- | ----------------------------------------------------------- | ------------------------------ |
| `home`            | `/`                                                         |                                |
| `section`         | `/about`, `/education`, `/research`, `/campus-life`         | another section page           |
| `department`      | `/departments/<slug>`                                       | another department             |
| `department-labs` | `/departments/<slug>/labs`                                  | another department's labs page |
| `office`          | `/offices/<slug>`                                           | an office of the same kind     |
| `standalone`      | `/contact`, `/privacy`, `/alumni`, `/new-students` and more | the nearest page in spirit     |
| `app`             | `/news`, `/calendar`, `/phonebook`, `/documents`, the forms | its own data and tools         |

Every department, its labs page and every office has its own slice (`src/routes/departments_<slug>/`,
`departments_<slug>_labs/`, `offices_<slug>/`) and its content in the page content store; a new one starts as a copy
of the sibling closest to it. An office takes a `description` message in its entry, since its lede is page content; a
department takes a `description` and a `labsDescription`.

## Not Listed

The admin tools, server routes, design studies, sign-in, the template's notes example, and items served by one route
each (an article, a built form). An article or a form is content, not a page; `sitemap.xml` adds published articles
from their own procedure.

## Adding a Page

1. Add its entry to `src/lib/pages.ts`, with a `title` message (and a `description` message when the page has one).
   It also gets its document (`src/content/`, [page-content.md](page-content.md)): everything it shows that isn't
   another app's data.
2. Register its route in `src/routes.ts` ([frontend-flow.md](../frontend-flow.md) → Route and data).
3. Set its tags with `pageMeta({ args, ...pageText("<id>") })`.
4. Link to it with `pageHref("<id>")`, never a written path. Menu links in `src/lib/university/navigation.ts` keep their
   own menu wording as labels, but take their `href` from the registry.

`src/lib/pages.test.ts` fails when a registry path has no route, when a route inside the site's layout has no entry,
or when the registry's departments and offices and the content store's disagree.

## Reading the Registry

| Function         | Returns                                                                            |
| ---------------- | ---------------------------------------------------------------------------------- |
| `page(id)`       | The entry                                                                          |
| `pageHref(id)`   | Its path, for links                                                                |
| `pageText(id)`   | Its title and description, called, for `pageMeta`                                  |
| `pagesIn(group)` | A group's entries in the registry's order (the menu's department list is built so) |

A wrong address under `/departments/` or `/offices/` gets that section's not-found page, with a link back
(`/departments/$slug/$`, `/offices/$`).
