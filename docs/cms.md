# The CMS

How the university keeps this site up to date without a developer. Start here before building or changing a page, or
any tool an admin uses: it names every tool, what each is for and where its rules are. The rules themselves stay in
the guides it links.

The CMS has one admin, signed in (`deploy/deploy.sh admin <email>` makes one), and manages two kinds of things at the
same level: **content** (articles, the hero, forms, page names, the calendar, the phone book, the inbox) and **pages**
(what each page shows, and the pages themselves). The plan for what's left is
[future-plan/cms/cms-plan.md](./future-plan/cms/cms-plan.md); the studio as built is [studio.md](./studio.md).

## The Rules

- **The smallest tool that does the job.** A typo is fixed in place, not by an agent; a news item is an article, not a
  new page. **Why:** the smaller the tool, the faster the change goes live and the less there is to review.
- **Every page is built edit-friendly.** Its own text, numbers, links, photos and files are in its stored document; only
  the interface's text is in Paraglide ([page-content.md](./frontend/page-content.md) → Keeping a Page Edit-Friendly).
  This holds for every page, whoever builds it, us or the page builder. **Why:** a page with its text in code needs a
  developer for every typo.
- **A page's name and metadata are never part of the page.** The registry gives the defaults; the admin changes them on
  `/admin/pages` ([pages.md](./frontend/pages.md#what-the-admin-chooses)). **Why:** editing what a page shows must
  never quietly change how search engines see it.
- **Content goes live at once; code is checked first.** A content change is live when it's saved. A code change from
  the page builder is committed to `main` when it's small and becomes a PR we review otherwise
  ([cms-plan.md](./future-plan/cms/cms-plan.md) → How a Submitted Change Goes Live). **Why:** the admin can't break the site's code, and the
  review is part of the university's maintenance agreement.

## Content Tools

| Tool           | Where              | For                                                                                                                                 | Guide                                                  |
| -------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Article editor | `/admin/articles`  | News, notices, achievements, courses, incubator stories: drafts, preview, scheduling, general pictures for articles without a cover | [article-editor.md](./frontend/article-editor.md)      |
| Hero carousel  | `/admin/hero`      | The home page's slides                                                                                                              | [article-editor.md](./frontend/article-editor.md)      |
| Form builder   | `/admin/forms`     | Surveys and requests the admin builds, and their answers                                                                            | [form-builder.md](./frontend/form-builder.md)          |
| Page names     | `/admin/pages`     | Each page's name in menus, its search title, description and link preview image                                                     | [pages.md](./frontend/pages.md#what-the-admin-chooses) |
| Calendar       | `/admin/calendar`  | The semesters' dates and rules; a new term is a copy of the current one, shown once it's made current                               | [calendar.md](./frontend/calendar.md)                  |
| Phone book     | `/admin/phonebook` | The units and their numbers, kept apart from department members                                                                     | [phonebook.md](./frontend/phonebook.md)                |
| Inbox          | `/admin/inbox`     | What `/feedback` and `/consultation` receive: answered or closed, the answer read by the sender at `/track`                         | [inbox.md](./frontend/inbox.md)                        |

Until the cutover, the home page's news also mirrors hut.ac.ir, read by a crawler; the admin's articles are mixed in
([home-feed.md](./backend/home-feed.md)).

## Page Tools

Three ways a page changes, chosen by what the change is, not by who asks.

| Tool            | For                                                                       | Code | Goes live                                | State                                    |
| --------------- | ------------------------------------------------------------------------- | ---- | ---------------------------------------- | ---------------------------------------- |
| Normal editing  | A typo, an old number, a moved link, a photo, a file                      | No   | When saved                               | Built                                    |
| Agentic editing | What the page's schema allows: a row added or taken off, a list reordered | No   | When the admin submits                   | Built locally ([studio.md](./studio.md)) |
| Page builder    | A new page, a new section or field, a different layout                    | Yes  | A commit to `main` when small, else a PR | Built locally ([studio.md](./studio.md)) |

### Normal Editing

The Edit button on a page (a computer, not a phone) turns every value the page shows into its control: text is typed in
place, a photo, link or file opens a small popup. It fixes what's there and never changes the page's shape: nothing is
added or taken off. The server checks each write against the page's schema. Guide:
[page-content.md](./frontend/page-content.md).

### Agentic Editing

A button beside Edit opens the studio on that page, one page at a time. The admin says what they want ("add Dr. X to
the faculty", "these three labs closed"). The agent first checks whether that needs a code change:

- **It doesn't:** the agent changes the page's stored content within its schema, the preview shows the result, and
  nothing is written until the admin submits. A copy of the page's document from before is kept, so one bad request can
  be undone.
- **It does:** the agent explains why, offers to carry the conversation to the page builder, and suggests the smaller
  change the page already allows, if there is one.

As built (studio.md → A Page's Request): «تغییر در استودیو» beside «ویرایش صفحه» opens a studio request on the page,
and the agent is told to change only its content; for code it says so, makes the closest version the page's document
allows if there is one, and points the admin to a new request from the studio's list, which is the page builder.
Carrying the conversation over isn't built.

It runs on the same agent and runtime as the page builder, with its own instructions. Plan:
[cms-plan.md](./future-plan/cms/cms-plan.md) → Next Tasks.

### Page Builder

The studio, for a new page or a change to a page's code: a new section or field, a different layout, a page reshaped.
The agent works in its own copy of the repo and data, the admin sees the real page change as it works, and on submit the
change goes live by what it touched: content only is written at once, small code is committed to `main`, the rest
becomes a PR. A page it builds follows the same rules as ours: a registry entry with its default name and description
([pages.md](./frontend/pages.md) → Adding a Page) and its text in its document. How it works:
[studio.md](./studio.md); what's left: [cms-plan.md](./future-plan/cms/cms-plan.md) → Next Tasks.

## Which Tool

| The admin wants to…                                                  | Tool                                  |
| -------------------------------------------------------------------- | ------------------------------------- |
| Fix a typo, a phone number or an email on a page                     | Normal editing                        |
| Replace a photo or a file a page shows                               | Normal editing                        |
| Add a professor to a department, or take one off                     | Agentic editing                       |
| Reorder a page's labs, or update every office hour on a page at once | Agentic editing                       |
| Add a scholarships section to a department page                      | Page builder                          |
| A page for a new research centre                                     | Page builder                          |
| Change the main menu or the footer                                   | Page builder (shared, so mostly a PR) |
| Post news, a notice or an achievement                                | Article editor                        |
| Change the home page's slides                                        | Hero carousel                         |
| A survey for students                                                | Form builder                          |
| Answer a complaint or a counselling question                         | Inbox                                 |
| Rename a page in the menu, or change what Google shows for it        | Page names                            |
| Change a number in the phone book, or add someone                    | Phone book                            |
| Change the semester's dates                                          | Calendar                              |

## The Agents' Instructions

Not written yet, on purpose. The prompts, the tools each agent may use and their limits are written once a first
version of the studio runs and we've seen its results, its cost and the resources it uses (cms-plan.md → Next Tasks).
Until then, the rules above, `CLAUDE.md` and the studio's rules (`tools/agent-supervisor/box/agents/AGENTS.md`) are
what both agents follow.
