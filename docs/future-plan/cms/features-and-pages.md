# Features and Pages

The design and reasoning are in [cms-plan.md](./cms-plan.md).

**Proposed** marks something I added that wasn't in the original request. Remove any you don't want.

## Features

### Foundation

- **Admin login**
  - Better-Auth, the `admin` role and `requireRoleMiddleware` already exist. Nobody logs in yet.
  - Public sign-up should be turned off, since there's only one admin. **Proposed**
- **Admin area**
  - One place linking to the CMS sections, Update mode and Create/Edit.
- **Image upload**
  - Exists (`media.upload`; kinds `avatar`, `image`, `portrait`). Needs a UI.
- **File upload**
  - Doesn't exist. PDFs and Word files for forms, curricula and attachments. Today these link to the old site.
- **Change history** **Proposed**
  - Who changed what and when, with restore. One admin makes mistakes too, and restoring a backup is too blunt for one typo.

### Small CMS

- **News and notices editor**
  - Create, edit, archive. Title, summary, kind, category, topics, date, cover image, Tiptap body, attachments.
  - Also covers achievements, courses and incubator stories, which are kinds of the same article.
- **Home page placement**
  - What appears on the home page once the crawler is gone. See Open Question 6 in the plan.
- **Calendar manager**
  - Semester, dates, kinds, entry years, rules. Includes starting a new semester each term.
  - Moves from `semester.ts` to tables.
- **Phone book manager**
  - Units and entries: add, remove, edit, reorder.
  - Separate from department members, by choice.
- **Blog**
  - Dropped for now ([phase-one/part-three.md](./phase-one/part-three.md)). Was: list and post pages, using the same
    rich-text editor.
- **Submissions inbox** **Proposed**
  - Read feedback and consultation submissions and update their status. They're stored today, but nothing can read them.

### Update Mode

- **Side panel**
  - Lists what the page allows, generated from the page's schema.
- **Live preview**
  - The real page shows edits before saving. Save applies them all together.
- **Content markings**
  - Required, Optional, List, Computed and Fixed, each shown differently on the page.
- **Panel and page linking**
  - Hover in the panel highlights on the page; click on the page opens in the panel; computed values lead to their source.
- **Text fields in both languages**
  - Persian required, English optional (`LocalizedText`).
- **List editing**
  - Add, remove, edit, drag to reorder. Reused by every list.
- **Editable text store**
  - For long text that's now a Paraglide message and can't change without a build.
- **Site settings in the database**
  - Menu, footer, contact details, services and payments, moved out of code.

### Create/Edit

- **Requests list**
  - Each request with its status: Draft, In review, Live.
- **Playground page**
  - Chat panel beside an iframe preview.
- **Preview controls**
  - Page address, phone/desktop, Persian/English, light/dark.
- **Chat with the agent**
  - Attachments, reference URLs, plain-language change summaries.
- **Progress spinner with steps**
  - The last working preview stays visible underneath.
- **Undo**
  - One commit per agent turn.
- **Automatic checks**
  - Lint, typecheck and build before review. Failures go back to the agent.
- **Send for review**
  - Opens a PR on GitHub.
- **Screenshots**
  - Phone and desktop images saved on the request.
- **Reopen**
  - Rebuilds the preview from the branch.
- **Reference pages**
  - "Make something like this page", from a URL.
- **Image generation**
  - GPT images through the agent.
- **Click to point** **Proposed, later**
  - Click an element in the preview to say "change this".

### Infrastructure

- **Go supervisor**
  - Creates and deletes containers, pushes branches, cleans up idle clones.
- **Sandbox container**
  - The isolation settings in the plan, a prebuilt image, and a throwaway Postgres.
- **Limited-internet proxy**
  - Only the AI APIs and the npm mirror.
- **Preview domain**
  - `preview.new.hut.ac.ir`, behind admin login.

## Pages

**Create/Edit applies to every page**, for layout and design changes, so it isn't repeated below. New pages also come
from Create/Edit, including a new department.

### All Pages (Header and Footer)

- **Site settings in the database**
  - Menu sections and links, footer links, related sites, social links, contact details.
  - The header's service search and the footer read the services list.
- **Update mode**
  - Fixed: the logo, the menu drawings.

### `/` Home

- **Update mode**
  - Optional: glance stats (kept by hand today).
  - List: research units.
  - Editable text: hero, section titles and ledes, welcome, incubator.
  - Computed: the semester section, the hero's next date.
  - Fixed: the hero art and drawings.
- **News and notices editor, Home page placement**
  - News, notices, achievements, courses, incubator stories, the campus-life spotlight.
- **Calendar manager**
  - Feeds the semester section.
- **Site settings**
  - The service rail reads the services list.

### `/about`, `/education`, `/research`, `/campus-life`

- **Update mode**
  - Editable text: the lede.
  - Computed: links from the menu, departments or labs from their tables, notices from the feed.
- **Site settings**
  - The menu section that the page shows.
- **News and notices editor**
  - The notices beside the links.
- **Calendar manager**
  - `/education` only: next dates.

### `/departments`

- **Update mode**
  - Computed: every value comes from the departments.
  - The order and the list still come from `DEPARTMENTS` in code, which has to move for a new department to appear.

### `/departments/$departmentSlug`

- **Update mode**
  - Required: name, lede, intro.
  - Optional: quote, founding date, student count.
  - List: faculty, staff, fields and their tracks, labs, documents, milestones.
  - Each faculty item: honorific, name, rank, phone, email, office, homepage, scholar link, photo. Head is chosen from the
    list.
  - Computed: faculty, lab, BSc and MSc counts, rank-tab counts, last updated.
  - Fixed: section headings, drawings.
- **Image upload**
  - Member photos.
- **File upload**
  - Curriculum documents.

### `/departments/$departmentSlug/labs`

- **Update mode**
  - Optional: labs intro.
  - List: labs (name, description, equipment), lab files, supervisors and experts with their notes.
  - Computed: lab count.
  - Fixed: drawings.
- **File upload**
  - Lab files.

### `/offices/$officeSlug`

- **Update mode**
  - Required: name, lede.
  - Optional: intro, place, hours, phone, fax, email.
  - List: duties, notes, people, links, card lists and their items, FAQ, schedules, document sections.
  - Computed: section numbers, notices from the chosen feed category.
  - Fixed: drawings.
- **Image upload**
  - People's photos, book covers.
- **File upload**
  - The office's documents.
- **News and notices editor**
  - The office's notices.

### `/news`

- **News and notices editor**
  - This page is the public archive. Editing happens in the admin area.
- **Update mode**
  - Computed: the list, counts and filters.

### `/articles/$articleId`

- **News and notices editor**
  - An Edit link for the admin. **Proposed**
- **Image upload, File upload**
  - Cover, photos and attachments.

### `/blog`, `/blog/$slug` (new)

- **Blog**
  - Dropped for now with the blog itself ([phase-one/part-three.md](./phase-one/part-three.md)).

### `/calendar` (and `/calendar.ics`)

- **Calendar manager**
  - All dates and rules. `/calendar.ics` follows automatically.
- **File upload**
  - The official calendar's image and PDF.

### `/phonebook`

- **Phone book manager**
  - All units and entries.
- **Update mode**
  - Computed: head counts on the division chips.

### `/documents`

- **Update mode**
  - List: sections, groups, documents.
- **File upload**
  - The forms and regulations.

### `/services`

- **Site settings**
  - List: services and their groups (name, description, link, icon).

### `/payments`

- **Site settings**
  - List: gateways and their groups.

### `/contact`

- **Site settings**
  - The university's address and numbers.
- **Update mode**
  - List: "where to write" tiles.
  - Computed: the offices list, from each office's own details.

### `/publications`

- **Update mode**
  - List: student publications, the journal, their latest issues.
  - Computed: the newest posts, from the archive.
- **News and notices editor**
  - Those posts.

### `/alumni`

- **Update mode**
  - List: documents and stay-in-touch tiles.
  - Computed: the news, from the archive.
- **News and notices editor**
  - That news.

### `/new-students`

- **Update mode**
  - List: first steps.
  - Computed: notices, from the feed.
- **News and notices editor**
  - Those notices.

### `/privacy`

- **Update mode**
  - Editable text: the sections, through the editable text store.
  - Legal text, so changes deserve some care.

### `/feedback`, `/consultation`

- **Submissions inbox** **Proposed**
  - Where submissions get read.
- **Update mode**
  - Editable text: intro text.
  - Fixed: form fields and their validation, which are code.

### `/sitemap`

- **Update mode**
  - Computed: built from the menu and services lists.

### `/studio`, `/studio/$requestId` (new)

- **Admin login**
- **Requests list, Playground page, Preview controls, Chat with the agent, Progress spinner, Undo, Automatic checks, Send
  for review, Screenshots, Reopen, Reference pages, Image generation**

### Admin Area Pages (new)

- **Admin login**
- **News and notices editor, Home page placement, Calendar manager, Phone book manager, Blog**
- **Submissions inbox** **Proposed**
- **Change history** **Proposed**
- **Site settings**

### Not Editable

- `/auth`: login only.
- `/notes`: the template's example. Delete it before launch.
- `/healthz`, `/rpc/$`, `/api/auth/$`, `/robots.txt`: technical routes.
- `/sitemap.xml`: its static page list is in code, so a new page gets added there by the agent in its PR.
