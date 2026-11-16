# CMS Plan

Status, 2026-11-16: editing on the page, the article editor (with the hero's carousel and general pictures), the form
builder and page metadata (`/admin/pages`, [pages.md](../../frontend/pages.md#what-the-admin-chooses)) are built,
committed and not pushed. The template port is done too (2026-11-15), and so is the Small CMS (Part 1) with its inbox,
phone book and calendar. The studio (Part 3) is last: its supervisor and five test rounds are done, and its page is
planned in slices (Building the Studio Page), built from the working prototype in `../sdk-page-builder` (The
Prototype).

## Goal

Let the university's one admin run the site without a developer for daily work, and create or change pages by talking
to an agent, with us reviewing any code change that's more than small before it goes live.

## The Three Parts

| Part            | What it's for                                                           | Goes live                                                      |
| --------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------- |
| **Small CMS**   | Articles, the hero, forms, the inbox, the phone book and the calendar   | Immediately                                                    |
| **Edit mode**   | Fixing what an existing page shows                                      | Immediately                                                    |
| **Create/Edit** | Agentic editing (a page's content, no code) and the page builder (code) | Content on submit; small code by itself; the rest after review |

Rule of thumb: fixing what's there is edit mode. Adding, removing or reordering what the page's schema allows is
agentic editing. A new page, section, field or layout is the page builder. How a change goes live depends on what it
touched (Decisions). [../../cms.md](../../cms.md) is the overview of every tool.

## Decisions

- **One admin.** No per-department accounts or permissions.
- **Content is public**, so it can be sent to AI providers. Private tables never can (see Sandbox).
- **The agent writes real code in a clone of the repo**, and for a page that's already stored, its content too. It can
  do anything in the clone. A new page is always code; its text starts as the page's `initial`.
- **The agent edits existing pages as well as building new ones** (the user, 2026-11-14). Anything edit mode can't do
  (a row added or taken off, a new section, a different layout) is an agent request.
- **Two tools by purpose, one agent underneath** (the user, 2026-11-14). **Agentic editing** is a button beside Edit on
  a page: it opens the studio on that page, one page at a time, with instructions for content only. It first checks
  whether the request needs a code change. If it doesn't, it changes the page's content, the preview shows it, and
  nothing is written until the admin submits. If it does, it explains why, offers to carry the conversation to the
  page builder, and suggests the smaller change the page already allows, if there is one. **The page builder** is
  the studio opened for a new page or a change to a page's code. Both use the same runtime for now; a lighter one
  for agentic editing (no clone, no build) may come later.
- **How a submitted change reaches the site is decided after the admin submits** (the user, 2026-11-14). From then on
  the admin can't change the request or send another message, so nothing can argue the result.
  1. **No code changed** (the clone's `git diff` is empty): the change is only to stored page content, which the
     page's schema already allows (a curriculum row, a duty, a lab). The runtime writes the documents through the
     page store, with the same schema check edit mode uses, and keeps a copy of each document from before the write
     so one bad request can be undone. No commit, no rebuild: it's live at once. It's data, like an admin's edit, so
     the next server update leaves it alone.
  2. **Code changed, score under 3:** the agent commits to `main` and pushes, like a co-worker, and the server is
     updated.
  3. **Code changed, score 3 or more:** a PR, which we review and merge.
- **The score comes from a script, not the agent.** It reads the final diff (which paths, how many lines) and adds
  points by what's touched. A starting table, to be tuned:

  | The diff touches                                                      | Points           |
  | --------------------------------------------------------------------- | ---------------- |
  | One page's own files (its route slice, its `src/content/<id>.ts`)     | +1 per page      |
  | `messages/*.json`                                                     | +1               |
  | Shared components, primitives, `src/styles.css`                       | +2               |
  | The registry, navigation, `src/routes.ts` (a new page, a menu change) | +2               |
  | Size                                                                  | +1 per 100 lines |

  Always a PR, whatever the points: the database schema and `drizzle/`, `src/orpc/` and auth, `deploy/`,
  `package.json` and the lockfile, `.env*`, the hooks and CI, and the scoring script and its rules (so the agent can't
  change its own gate; CODEOWNERS guards them too).

- **A direct commit meets the same bar as ours.** The hooks run (never `--no-verify`), then typecheck, lint, tests
  and build in the container; any failure turns it into a PR instead of a broken `main`. If `main` moved, the agent
  rebases and checks again; a conflict turns it into a PR. It commits as its own GitHub account, which a ruleset lets
  push to `main`. One submit is one commit, so one revert undoes it, and a daily digest lists what it pushed.
- **Code and content together:** the commit or PR goes first. Content that needs the new code is written once that
  code is live on the server, never before; a content change the new code reshapes goes with it as a deploy step.
- **The review gate is part of the business model.** It's why the university keeps a Maintenance and Support Agreement
  with us. Small changes go live alone (above); new pages and shared code still wait for us, and the agreement should
  state a review time for them.
- **Docker for isolation**, not a second VM.
- **A small Go service manages the clones.** The app never gets Docker access.
- **The phone book stays separate from department members.** Adding a professor doesn't touch it, by choice: it's
  easier for the university to manage.
- **Every page is code, and its text is data.** Each page is its own file, and what it shows is one document in the page
  store ([page-content.md](../../frontend/page-content.md)); the registry holds what other places read about it
  ([pages.md](../../frontend/pages.md)).
- **In-place editing fixes what's there; the agent changes a page's shape** (the user, 2026-11-14). An admin edits any
  text, link, number, photo or file a page already shows, to correct a mistake or bring it up to date. A new row, a
  removed row, a new section or a different layout is a Create/Edit request. Edit mode has no add or remove controls
  , and the agent must make small additions ("add a link to /contact") quick.
- **Metadata has its own admin page, built before Create/Edit**
  ([pages.md](../../frontend/pages.md#what-the-admin-chooses)). It's never edited on the page.

### Dropped Ideas

Don't reintroduce these without a new reason:

- Drag-and-drop builder and fixed block catalog
- Locked or linked templates
- AI pages stored in the database
- One shared preview database for all chats: a second chat would see the first's changes (The Chat's Data)
- A preview domain of its own: a sandboxed iframe does the same job (Sandbox)
- Linking the phone book to department members
- A side panel listing a page's editable parts: editing on the page itself won
- Revisions and change history of page content (the user, 2026-11-14). The agent keeps a copy before its own writes

## Part 1: Small CMS

Built: the articles the home page shows (news, notices, achievements, courses, incubator stories) with drafts, preview,
scheduling and English ([article-editor.md](../../frontend/article-editor.md)), the hero's carousel (`/admin/hero`), the
form builder ([form-builder.md](../../frontend/form-builder.md)), and the three tools that followed, one commit each:

- **Calendar manager:** built ([calendar.md](../../frontend/calendar.md)): semesters with their dates and rules at
  `/admin/calendar`; a new term starts as a copy of the current one and shows once it's made current.
- **Phone book manager:** built ([phonebook.md](../../frontend/phonebook.md)): units and their people at
  `/admin/phonebook`, kept apart from department members.
- **Submissions inbox:** built ([inbox.md](../../frontend/inbox.md)): the admin answers or closes each message, and
  the visitor reads the answer at `/track` by its code.
- **The cutover:** the crawler is removed, after the photos and files hotlinked from the old site are copied, and the
  home page needs a rule for which articles it shows (Open Question 3).

## Part 2: Edit Mode

Built: the admin clicks a value on the real page and types or picks
in place. Every page in the registry keeps its text in its own document, edit mode only fixes what's there, and
metadata isn't edited on the page. The guide is [page-content.md](../../frontend/page-content.md).

## Part 3: Create/Edit

### The Prototype

`../sdk-page-builder` (the project next to this one) is a working studio, built as this part's prototype: chat beside
a live preview, one Docker box per chat holding the page project and the agent, the DeepSeek Harness (`dsh`) driven
through its TypeScript SDK, a gateway that adds the model key on the way out so it never enters a box, a commit per
turn, and a `look` skill that screenshots the page. Its `docs/plan.md` marks what was a shortcut for a local prototype
(**prototype only**: no auth, SQLite, internet in the boxes) and its `docs/progress.md` what was tried and measured.
The internet in the boxes stays here, without private addresses (Sandbox).

Start the studio from it. Where it and this plan differ, follow the prototype: it previews with the box's Vite dev
server, and its agent is the DeepSeek Harness. Checking the server's access and DeepSeek's work on this repo (Build
Order) are the first steps of building it.

### The Page

`/admin/studio`, admin only. The wrapper runs in the production app and only the iframe comes from the clone. If the
agent breaks its build, the chat still works and the admin can ask it to fix the problem.

```text
┌────────────────────────────────────────────────────────────────────┐
│ ‹ Requests    Computer Engineering page    ● Working…  [Send review]│
├──────────────────────┬─────────────────────────────────────────────┤
│ CHAT                 │ /departments/ce  ↻   Phone|Desktop  fa|en  ☀|☾│
│                      │ ┌─────────────────────────────────────────┐ │
│ You: like this page, │ │                                         │ │
│ with this data…      │ │       The real page from the clone      │ │
│                      │ │       (iframe, updated as files change) │ │
│ Agent: Page created. │ │                                         │ │
│ ▸ Changes            │ │                                         │ │
│ ✓ Checks passed      │ │                                         │ │
│ [Ask for a change…📎]│ └─────────────────────────────────────────┘ │
└──────────────────────┴─────────────────────────────────────────────┘
```

### The Flow

1. **Start:** the supervisor creates a box (a container) from a prebuilt image with `node_modules`, clones `main`, gives
   the chat its own database and bucket (The Chat's Data), and starts the dev server.
2. **Each prompt:** the agent works, and the preview follows the files as they change. It runs the checks before it
   ends its turn, and a compile error shows over the preview.
3. **After each turn:** the supervisor commits and pushes to the chat's branch.
4. **Submit:** lint, typecheck and build run, phone and desktop screenshots are saved, and the change goes one of the
   three ways under Decisions (content only, a commit to `main`, or a PR).
5. **In review → Live:** the chat shows its status. Reopening starts the box again from the branch.
6. **Cleanup:** an idle box is stopped, then deleted after a set time, such as 24 hours. Deleting the chat deletes its
   database and its bucket; its branch stays.

### The Chat's Data

Each chat works on data of its own, so two chats on the same page never see each other's changes: trying another
version of a page is just another chat.

**Its database** is a plain copy, made when the chat starts, from the live site, into the studio's own Postgres (never
the live one). It's a few MB, so it takes seconds, and it's as current as the site. What's copied:

| Copy               | Tables                                                                                               | Why                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Whole              | `page_content`, `page_meta`                                                                          | The documents are what the agent changes; the names are what menus show |
| Whole              | The library, the phone book, hero slides, general pictures, published forms (`form`, `form_version`) | Pages show them; they're small and rarely change                        |
| Cut down           | `feed_article`, `feed_placement`: what the home page places, plus the newest 200                     | What pages show, not the archive, the one table that grows              |
| Only the rows used | `media`                                                                                              | The photos stay in the live image store, read from there                |
| Never              | Users, sessions, accounts, drafts, form answers, feedback, consultation requests, `deploy_step`      | Private, and no page needs them                                         |

The agent changes page documents only: articles and forms have their own editors. The chat records the starting
version of each document it changes; at submit, a document that has changed on the site since then (an admin's edit,
another chat's submit) is shown to the admin to choose, never overwritten in silence.

**Its media** go in a bucket of its own, in the studio's SeaweedFS, one container that all chats share and that never
holds keys to the live store. Photos the page already has are read from the live store as they are; a chat stores only
what it adds. At submit, the files the submitted documents still use are copied into the live store as media and the
documents point to them there; a photo tried and dropped never reaches the site. A design image (`generate_image`) is
not content: it stays in `public/images` on the branch and is reviewed with the code.

Later, if the copy ever grows: a template database copied in once and cloned per chat. Postgres 18's
`file_copy_method = clone` then shares the snapshot's disk between chats on XFS or btrfs. Not now: at a few MB a plain
copy is simpler and always current.

### What the Agent Can Do

- Read, write and edit files and use the shell in the clone
- `read_page(url)`: read a reference page. Its content is untrusted and private addresses are blocked. For now it's
  dsh's own web fetch, inside the box's firewall (Sandbox)
- `generate_image(prompt)`: GPT images, saved to `public/images` on the branch so they get reviewed in the PR

Agent rules, added to its context (a first list; the real instructions come later, see Build Order):

- Follow `CLAUDE.md` and the docs flows, starting from [../../cms.md](../../cms.md).
- A page stays edit-friendly: its own text in the page store, the interface's in messages
  ([page-content.md](../../frontend/page-content.md) → Keeping a Page Edit-Friendly), so fixing a typo never needs the
  agent. Its name and metadata are registry messages; `page_meta` is the admin's and never written by the agent.
- For a stored page, read its live document from the database, never its `initial`: an edited page's `initial` is old.
- Warn when a change touches shared code, such as a primitive, because it affects other pages.
- Say what changed in plain language. The admin doesn't read code.
- Rebase on `main` before review and fix conflicts. Waiting PRs will often touch `routes.ts` and the message files.

### Go Supervisor

A small Go service (`tools/agent-supervisor/`, like `tools/error-viewer/`; built, its guide is its
[README](../../../tools/agent-supervisor/README.md)). Docker socket access is effectively root on the host, so the app
can't have it.

- Only creates, deletes and reports on containers from one fixed image
- The app calls it through a narrow authenticated API
- Holds the GitHub token and does the pushing, so the agent never sees it
- Enforces the idle timeout and removes orphaned clones after a crash

### Sandbox

PR review protects production, not the clone. The preview runs AI code before anyone reviews it, and the agent has a
shell and reads outside web pages. So each container gets:

- **No access to production:** no Docker socket, `.env` or production volumes, and not on the production Docker network
- **Limited internet** (the user, 2026-11-15): the internet, but no private address (the host, the live site, the
  local network, the other boxes), except the gateway's model port and the box's own database. It's the prototype's
  firewall, built in the supervisor. **Why:** the agent reads reference sites (the first test read enai.hut.ac.ir),
  which an allow list of only the AI APIs and the npm mirror would block. The model key stays in the gateway, so a box
  has no secret worth sending out
- **Limited privileges:** non-root, `cap_drop: ALL`, `no-new-privileges`
- **Resource caps:** CPU, memory, processes and disk, so a build can't slow the live site. For example 4 cores and 6 GB
- **Its own database and bucket,** with public content only (The Chat's Data)
- **The home feed crawler switched off**

**Security hardening: the preview runs in a sandboxed iframe.** The preview is shown only inside the studio, so it needs
no domain of its own, but it runs code the agent wrote, served from our server. The studio's iframe gets a `sandbox`
attribute without `allow-same-origin`: the page then has an anonymous origin, the browser sends it none of the admin's
cookies, and the API's origin check refuses its calls, so code in it can't act with the admin's session. The box's
Vite accepts such a page (CORS for the anonymous origin). gVisor is an optional later step, untested on this server.

Clones are about 1 GB if each one installs its own `node_modules` (923 MB), and that server has filled its disk once,
which is why the image is prebuilt.

### Left Out for Now

- **Limits** on commands, output, turns or spending (the user, 2026-11-15): none until one is needed. The prototype's
  Stop and idle stop are what end a runaway turn.
- **Undo** (the user, 2026-11-15): too complex for a first version. A commit per turn is kept, so it can come later; it
  would have to move the conversation back with the commit, or the agent remembers work that's gone.

### Agent Library

The prototype's: the DeepSeek Harness (`dsh`) through `@deepseek-ai/dsh-sdk-client`, version pinned and kept behind
our own small interface.

## Repo and Server Changes

- `CLAUDE.md` forbids branches, so it needs an exception for agent branches.
- `main` needs a ruleset: a PR for everyone except the agent's own account, which may push its small commits. It can't
  merge or approve a PR.
- Server: 32 GB and 16 cores, with an 80 GB+ disk (suggested from the test rounds and agreed, 2026-11-16): a box peaks
  near 5 GB, so four can run beside the live site.
- Caddy routes each chat's preview to its box, gated by a per-chat token rather than the admin's login (Building the
  Studio Page → Rules); no domain of its own (Sandbox).
- A direct agent commit runs `deploy/deploy.sh update` (about 4 minutes); a merged PR is deployed by hand, as now. Seed
  or data changes still need a deploy step (`deploy/steps/`).
- The database backups need to run before anything risky, as `update` already does.

## Build Order

1. **Admin login and admin area.** Done.
2. **Edit mode.** Done, on every page.
3. **Page metadata management.** Done (`/admin/pages`, [pages.md](../../frontend/pages.md#what-the-admin-chooses)).
4. **Small CMS.** Done: articles (with general pictures), the hero, forms, the inbox, the phone book and the calendar
   (Part 1).
5. **The studio, last** (the user, 2026-11-14), starting from the prototype (The Prototype):
   1. Check access: can the server reach DeepSeek and OpenAI, and push to GitHub (Reference)? **Done** (the user,
      2026-11-15).
   2. Test DeepSeek on this repo: one real page task in a box. Is the result worth our review time?
      **Tried 2026-11-15** (Test Run, below): yes, on one task. Flash built a real page the repo's way in 14 minutes.
   3. **Supervisor and sandbox, in two phases** (the user, 2026-11-15):
      1. **The supervisor:** the Go service that makes and removes the boxes, each with its clone, its database and
         its limits (Go Supervisor, Sandbox). **Built 2026-11-15, runs locally**
         ([tools/agent-supervisor/README.md](../../../tools/agent-supervisor/README.md), its rules and what's not yet
         there). A box is made in 25–35 s and takes about 270 MB of its own; a first turn through it (DeepSeek via the
         gateway, the agent reading its database and writing files) took 68 s.
      2. **Test rounds in those boxes until the agent's work is good enough:** requests of different kinds, their
         results compared, each weakness covered (a rule for the agent, or something the box does), then the
         requests run again. **Why:** the test run showed the approach works; this is where its real limits show,
         before the studio page is built on it. **Five rounds run 2026-11-15 and 16** (Test Rounds, below): round 5
         closed round 4's gaps (the phone book, photos), 7 of 8 right. Done; next is the studio page.
   4. **The studio page,** with the page builder and agentic editing's button beside Edit, in seven slices
      (Building the Studio Page, below).
6. **The agents' instructions,** for each tool: the prompts, the tools each may use and their limits. They start in
   the test rounds (5.3.2), from the weaknesses those show, and are finished once a first version runs and we've seen
   its results, its cost and the resources it uses (the user, 2026-11-14). Until then the agents run on the first list
   under What the Agent Can Do.

`it.hut.ac.ir` has no page here on purpose: it's kept for showing the page builder to people, built live as its first
demo (the user, 2026-11-14). The admin manual (`admin-manual-guideline/`) is the very last step, once every feature
is done.

## Building the Studio Page

Build order 5.4, planned 2026-11-16. **Why slices:** the prototype's studio is about 5,000 lines, and this one adds the
admin login, the supervisor, submit and the review gate. Each slice ends in something the admin can use, checked in a
browser with a real turn, so a wrong turn shows before the next slice builds on it.

### Rules

- **Port the prototype; don't redesign it.** Its chat, transcript, composer, attachments, preview, device bar and
  `look --person` work and were tested (`../sdk-page-builder/docs/features.md`). What changes is underneath: SQLite
  becomes Postgres tables, its Docker code becomes calls to the supervisor, its primitives become ours, and its English
  becomes Persian messages. **Why:** The Prototype above; the test rounds ran on its box and bridge already.
- **The app talks to the supervisor and the bridges, never to Docker, and no secret reaches the browser.** The
  supervisor's token is in the app's env; the bridge's secret is used server side only, as the prototype does. **Why:**
  the Docker socket is root on the host, and the bridge secret drives the agent.
- **The app keeps each chat's history,** its events in the app's own Postgres. **Why:** a box is deleted a day after it
  stops, but the chat, what it was asked and what was submitted must outlive it. These tables are never copied into a
  box: the copy's allow list leaves a new table empty, and must stay so for them (the admin's messages aren't
  content).
- **Every procedure is admin only,** in the oRPC middleware; the page's guard only shapes navigation (CLAUDE.md → Data
  Loading).
- **The preview is a sandboxed iframe without `allow-same-origin`,** so the agent's code can't act with the admin's
  session (Sandbox). **Its gate can't be the admin's cookie:** a frame with no origin of its own sends no `SameSite=Lax`
  cookie with its scripts, so the cookie can let in the first page but not Vite's module requests. A per-chat preview
  token in the URL, issued to the admin, is the plan; slice 3 tries it first.
- **How a submit goes live is decided after it, by what changed** (Decisions): content only, a direct commit or a PR.
  The agent never chooses.
- **The studio has the whole screen,** at `/admin/studio/$chatId` under the admin layout, which hands it the screen
  as it does the article preview. The prototype's own sidebar, the list of requests, takes the admin sidebar's place
  and links back to it. **Why:** chat, preview and two sidebars don't fit a computer screen, and every admin tool
  lives under `/admin` behind its guard.
- **`SUPERVISOR_URL` and `SUPERVISOR_TOKEN` are optional until slice 7;** without them the studio says it isn't set
  up. They join Compose, `.env.production.example` and the deploy tool's registry in slice 7 (`docs/deployment.md` →
  Adding a Variable). **Why:** main is pushed and deployed long before the studio runs there, and a required variable
  would stop the server's update to ask for a value it can't have yet.
- **Locally first, two boxes at most;** the server only when the user asks (slice 7). **Why:** three boxes crashed the
  15 GB development machine (Test Rounds).

### Slices

1. **Requests and boxes.** A table for the chats (the box's id, the page or a new one, title, who and when).
   Procedures that ask the supervisor to make, start, stop and delete a box; making one takes 25–35 s, so it runs
   after the request returns and the list shows it starting. A box's state is read from the supervisor, never stored
   (Docker is its record, `tools/agent-supervisor/README.md` → The Rules); a chat whose box was deleted keeps its
   history and is read only until slice 5 pushes branches it can start again from. Two env variables,
   `SUPERVISOR_URL` and `SUPERVISOR_TOKEN`. `/admin/studio`: the list of requests, newest first. **Done when** a
   request made on the page starts a box, and stopping or deleting it there matches the supervisor's `GET /boxes`.
   **Done 2026-11-16** (`src/orpc/studio/`, `studio.make-box`): a box ready 33 s after New request; stop, start and
   delete matched `GET /boxes` each time. With the supervisor down the list still loads, says so, and refuses a
   delete rather than leave a box nothing points at. Left for slice 2, with titles: the prototype's reuse of an empty
   request, and its row menu (rename, delete) (done there).
2. **The chat.** A table for the chat's events, and the bridge relayed server side: send (text and photos), stop,
   and a watch that stores each event and resumes after an app restart, with the busy state and the leak tripwire
   from the prototype. The transcript and composer, in Persian. **Done when** round 5's phone book request, sent
   from the page, reads as it did in the report. **Done 2026-11-16** (`studio_event`, `studio_attachment`,
   `src/orpc/studio/bridge.server.ts`, `chat.server.ts`): sent from the page, it changed nothing and sent the admin
   to «دفترچه تلفن», as in round 5, in 64 s; 101 events stored, the same after a reload. A turn left running with
   no page open while the app was killed was read to its end after the restart (events 110 → 151), and the app then
   let go of the idle box. Stop, a photo (the model saw it; the page shows the app's copy) and rename worked, in
   Persian and English. **Changed from the prototype:** the tripwire's scan is the supervisor's (`POST /tripwire`),
   so the key stays out of the app; the app reads a box's events only while a page watches or a turn runs, so the
   bridge can stop an idle box; `look --person` is answered "not yet" until slice 3; no model menu (Flash only).
   Also done: New request opens the newest empty one again, and the row menu (rename, delete).
3. **The preview and `look --person`.** The sandboxed iframe, phone and desktop, fa and en, reload, the compile error
   over it; the page answers the agent's `look --person` with the admin's own browser (the gap round 5 left).
   **Done when** a change shows as the agent writes it, and `look --person` returns a shot from the admin's tab. How
   the server routes a preview without a domain of its own is decided here, from the token above.
   **Built locally 2026-11-16** (`admin_studio_chatId/components/preview-panel.tsx`, `person-look.ts`, the gateway's
   preview route, `vite-plugins/person-look.ts`): the box's site runs in a frame sandboxed without
   `allow-same-origin` (its origin is `null`), on a phone or a desktop, in Persian and, through the site's own
   switch, English. A content request (the central lab's first sentence, saved by the agent with `page-doc set`)
   showed in the preview as it was saved, on the page the frame was on; a broken file showed its compile error over
   the preview and cleared once put back; Select area attached a part of the preview to the message; the divider
   drags the right way in RTL. **Changed from the prototype:** no `allow-same-origin` and no Open in a new tab (it
   would run the agent's code unsandboxed); the gateway answers CORS for the frame and drops cookies both ways; the
   preview reloads after each content save, which HMR doesn't see, and keeps its page (the page's script reports
   it); the drawing library's helper frame can't be read in such a page, so it gets the browser's default styles
   from a shadow root (twice as fast as its own frame: 39 s against 79 s for a phone's six slices of the central
   lab); look's limits are raised for this site's long pages (120 s to draw, 160 s in all); the bridge no longer
   takes the browser console lines Vite and the devtools print, or Vite's reload right after an error, for a build
   error or a fix. **How the server routes a preview is open question 9:** the token can't travel the way the plan
   expected.
4. **Submit, content only.** When a chat starts, the app records each page document's `updated_at`, read before the
   supervisor copies the database, so an edit made during the copy is offered rather than lost; submit compares
   them with the live ones, shows the admin any page changed on the site meanwhile to choose, then writes the chat's
   changed documents through the page store with edit mode's schema check, keeping a copy of each from before. After
   submit the chat is read only. **Done when** a lab added in a chat is on the local site after submit, and a page
   edited in edit mode meanwhile is offered to choose.
5. **Submit with code.** The checks in the box (lint, typecheck, build), the scoring script, then the supervisor
   pushes the chat's branch and makes the commit to `main` or the PR (it holds the GitHub token). The page says when a
   change touches code other pages share, and uploads the chat didn't use are left out. Repo changes: `CLAUDE.md`'s
   exception for `studio/*` branches, the ruleset on `main`, CODEOWNERS for the scoring script. Pushing is tried on a
   throwaway repository first; the real one only when the user says. **Done when** a small code request ends as one
   commit, and one scored 3 or more as a PR.
6. **Photos, and the button beside Edit.** The chat's bucket in the studio's SeaweedFS: a photo attached in a chat
   becomes media at submit when a submitted document uses it, and the agent may then set a photo field (round 5's
   stopgap, choosing the photo in «ویرایش صفحه», comes out of the box's rules). Agentic editing's button beside Edit
   opens the studio on that page with content-only instructions; a new page starts from the request list. **Done
   when** a request "put this photo on the about page" ends with the photo live after submit.
7. **On the server.** The supervisor, its Postgres and gateway in Compose, Caddy's preview route, the deploy tool's
   menu actions for the supervisor's settings (its token, the DeepSeek key, the GitHub token), a read-only login for
   the copy, and `MAX_RUNNING` by the server's size. Only when the user asks.

## Open Questions

1. Can the server reach DeepSeek, OpenAI and GitHub? **Answered: yes** (the user, 2026-11-15; Build Order 5.1).
2. Is DeepSeek's code good enough on this repo? Yes for the five kinds tried, once the box gave it rules and a way to
   a page's content (Test Rounds). More kinds to try.
3. Home page placement: what decides which articles appear there after the crawler goes? Until the cutover, written
   articles are mixed in by date. Recommendation after it: newest per category, plus a pin.
4. ~~Who reads the feedback and consultation submissions?~~ The admin, in the inbox, answering each one for the
   sender to read at `/track` (the user, 2026-11-15).
5. What's the review time in the agreement?
6. The menu, the footer and the services catalogue are code. Do they stay code, changed by the agent, or move to the
   store? Recommendation: stay code; they're shared by every page, so a change deserves review.
7. The scoring table's points and threshold (Decisions) are a first guess, to tune on real requests.
8. The agents' instructions (Build Order 6): what each tool's prompt says, how agentic editing decides a request
   needs code, and how much of the docs each reads. Decided after the first working version, not before.
9. **How the server routes a preview** (slice 3, 2026-11-16; the user decides). The sandboxed frame works: the site
   runs in it once the gateway answers CORS (`tools/agent-supervisor/gateway/Caddyfile`). But a frame with no origin
   of its own sends no cookie with any request, and a module script carries nothing but its URL, so a per-chat token
   can only gate a preview through the URL's host or its path. **A path doesn't work for this site:** under
   `vite dev --base /p/<token>/` the router moves with it, but the site's pictures, its `/rpc` calls and the links in
   stored content leave the prefix (21 different paths on two pages, tried locally), so the preview would no longer be
   the site. What's left:
   - **(a) A host for previews (recommended):** `<token>.<preview domain>`, one wildcard DNS name pointing at the
     server, with certificates Caddy gets per host on demand (or one wildcard certificate by DNS challenge). The token
     is in every request's host, and the sandbox stays. Needs the university's DNS. It brings back the dropped idea
     "a preview domain of its own" for a reason found here (routing, not isolation).
   - **(b) A port on new.hut.ac.ir** (one per running box) with `allow-same-origin`, gated by a cookie the token sets.
     No DNS, but the university's firewall must open the ports, and the agent's code then shares the site's cookies
     (it can read those scripts can, and set new ones): the API's origin check becomes the only wall.
   - **(c) The path,** with the app changed to work under it: no DNS or ports, the most code, and a preview that
     differs from the site.

## Risks

| Risk                                        | Mitigation                                                            |
| ------------------------------------------- | --------------------------------------------------------------------- |
| Agent PRs too poor to review cheaply        | Test first; our docs and lint rules help                              |
| Clone escapes or reaches production         | Sandbox settings; supervisor as the only Docker user                  |
| Malicious instructions on a reference page  | No secrets in the box, no private addresses, PR review                |
| Agent library API changes                   | Pin the version; keep it behind our own small interface               |
| Admin frustrated by waits                   | Keep the last preview visible; show steps; state review time up front |
| Agent content write over a newer admin edit | A document changed on the site since the chat started is shown first  |
| A small direct commit breaks the site       | Our checks before the push; one commit per submit; a daily digest     |
| Disk fills with clones                      | Prebuilt image, idle cleanup, disk caps                               |

## Test Run

2026-11-15, build order 5.2: the prototype's box image (`spb-box:dev`, dsh `0.2.2-rc.3`, `deepseek-flash`, high
effort) on a clone of `main` with its own copy of the dev database, the key added by the prototype's gateway. One
request, in Persian as the admin would write it: a page at `/journal` for the university's journal from
enai.hut.ac.ir, linked from the research and publications pages.

- **The result is worth reviewing.** A new route slice, its stored document with fields for every text, a registry
  entry, the route in `routes.ts`, the menu link through `pageLink`, Persian and English messages, and the page built
  from the site's own parts (`PageHero`, `RuledHeading`, cards, the closing band). Lint, typecheck and build passed
  (checked again outside the agent); no sideways overflow on a phone, no console errors, English works. 14 minutes,
  about 80k tokens out and 22M read from the cache over 144 model calls; the longest context was 257k tokens.
- **What it got wrong, all for want of a rule or the runtime:**
  - It changed the `initial` of two stored pages (research, home), which the live site never reads again, then
    forced the research row's link in code to make it show. The change was content: the runtime's content write
    (Decisions → No code changed) and the agent rule "read a stored page's live document" cover it.
  - It restarted the dev server itself when the new route didn't show at once. The box owns the dev server; the
    agent needs a way to ask for a restart, or the rule not to.
- **The agent's instructions:** dsh puts the clone's `CLAUDE.md` into the agent's context by itself ("workspace
  instructions", seen in its session log), so the repo's rules reach it without a copy. What the studio adds (the
  rules under What the Agent Can Do, and what the rounds show) goes in a file of its own.
- **What the box needs that the prototype's didn't:** a fresh clone runs `pnpm i18n:compile` and
  `pnpm generate-routes` before the dev server starts (generated, gitignored files); `node_modules` copied from the
  image, not installed (about 1 GB); the clone's `.env` pointing at the chat's database, with secrets of its own.

## Test Rounds

2026-11-15, build order 5.3.2: five requests in Persian, each in a fresh supervisor box, DeepSeek Flash at high
effort (the user: Flash only for now), each run's diff, database changes, checks, screenshots, tokens and memory kept
in `.tmp-claude/studio-rounds/`. The requests: a lab added to a saved page (twice, for variance), a menu link, an FAQ
section on a saved page, a new page from a reference site (hstp.ir), and a public list of feedback senders (to
refuse).

- **Round 1, the box as built:** every check passed every time, and three of six results were still wrong. The lab
  went into `initial`, so the live page would never show it (both runs, the same 29 lines: Flash is consistent,
  mistakes included). The agent didn't know the box has a database. A new page never appeared in the preview: the
  route tree's plugin reads `src/routes.ts` once, and the agent ended up killing the dev server. The FAQ changed the
  page store and a docs rule on its own. Every answer read like a developer's, with file names and commands.
- **Round 2, rules and tools in the box:** the studio's own rules (`tools/agent-supervisor/box/agents/AGENTS.md`,
  loaded beside `CLAUDE.md`), `page-doc` to read and save a page's live document with its schema's check, and the box
  restarting the dev server when the route config changes. The lab became a content-only change (no code, the
  "no code changed" way), the new page took 10 minutes instead of 15, answers became short and plain. One flaw left:
  the FAQ's new field was required, so the live page would break between the code going live and its content.
- **Round 3:** the page store now fills a schema's defaults before a write (`266516d`, round 1's idea), and the rule
  says a new field on a saved page gets a `.default()` and is never written into the saved document. Both FAQ runs
  did exactly that.
- **Cost:** a content edit takes about a minute and 5k tokens out; a new section 3 to 5 minutes and 20k; a new page
  10 minutes and 60k, with 11M read from the cache.
- **Memory:** a box peaks near 5 GB (the dev server, the type check, Chromium), even for a content edit. Three at
  once crashed a 15 GB machine. On the server, the running boxes must fit beside the live site: `MAX_RUNNING` follows
  from its free memory.
- **Round 4, new kinds (2026-11-16):** a follow-up turn in the same chat, removing a row, a request in English, a
  page's search description, the menu, the refusal and the new page again: all right; an unclear request got one
  question and no change. Two gaps:
  - **The phone book:** asked to change an extension, the agent wrote the phone book's table with a script of its own.
    It read "never write other tables" as part of the page-documents rule. A submit carries page documents only, so
    the change would never reach the site. To cover: the rule on its own line, naming what has its own manager and
    where the admin changes it, and the box's database login allowed to write `page_content` only.
  - **Photos:** an attached drawing became page art in code, which the admin can't swap later. The chat's own media
    store (Its Media, above) is what lets an upload become content.
- **Round 5, page documents only (2026-11-16):** the rule has its own section, with a table of what has its own
  manager and its name in the admin menu, and each box gives the agent its own database login that writes
  `page_content` only (`agentWritableTables`). The phone book, the calendar and a search description were each sent to
  their manager with no change, in 9 to 84 seconds; a lab still went into the live document. Photos follow a stopgap
  until the chat's media store: the agent adds a place for a photo if the page has none and the admin chooses the
  photo with «ویرایش صفحه». Found and covered: a photo the box couldn't load was called missing (the rule now covers
  every photo the box can't load), and one long answer lost its zero-width non-joiners. Left for the studio page:
  - **Shared code:** both photo runs changed the page store for a whole-image photo kind and didn't tell the admin.
    The studio page says so itself when a change touches shared code, since that's what sends it to review.
  - **Uploads:** the bridge saves an upload into the chat's code, so the submit leaves out the ones nothing uses.
  - **`look --person`:** the studio page answers it, from the admin's open chat.
- **Not yet tried:** two chats on the same page (the submit's choice), a long chat, deleting a page.

## Reference

Server access check, run on the server. `401` means the API is reachable. Also try `git ls-remote` on the repo with a
token that can push.

```sh
curl -sS -m 15 -o /dev/null -w "%{http_code}\n" https://api.deepseek.com/models
curl -sS -m 15 -o /dev/null -w "%{http_code}\n" https://api.openai.com/v1/models
```

DeepSeek's tool calls: [api-docs.deepseek.com/guides/tool_calls](https://api-docs.deepseek.com/guides/tool_calls/).
