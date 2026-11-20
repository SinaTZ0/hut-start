# The Studio

The admin's page builder: at `/admin/studio`, the admin asks an AI agent for a new page or a change to one, in
Persian, and watches it work in a live preview of the site beside the chat. Each request gets a **box**, a Docker
container holding a clone of `main`, a copy of the site's public data and the agent. Nothing reaches the live site
until the admin submits, and then only the way the plan's rules allow ([cms-plan.md](future-plan/cms/cms-plan.md) →
How a Submitted Change Goes Live).

This guide is how the studio works as built, and how to run and check it locally. What's left to build, and why it's
built this way, is in [cms-plan.md](future-plan/cms/cms-plan.md); how it got here (the prototype, the test rounds) is
in [cms-history.md](future-plan/cms/cms-history.md). The supervisor's own rules and API are in its
[README](../tools/agent-supervisor/README.md).

## The Rules

Each holds for any change to the studio. The reason follows each one.

- **The app never talks to Docker, only to the supervisor and the boxes' bridges.** Access to the Docker socket is root
  on the host.
- **No secret reaches the browser.** The supervisor's token is in the app's env; a box's bridge secret is used on the
  server only (`src/orpc/studio/bridge.server.ts`). The bridge secret drives the agent.
- **The model key never enters a box or the app.** Only the gateway holds it and adds it to the agent's model calls,
  and the supervisor scans every event the app reads from a box for any part of it (`POST /tripwire`): on a hit the
  request is blocked and its box stopped. The agent reads outside web pages, which may carry instructions to leak it.
- **Private tables never reach a box.** The supervisor copies the live database through an allow list
  (`tools/agent-supervisor/database.go`); a new table stays empty in every box until it's listed. The studio's own
  tables (`studio_chat`, `studio_event`, `studio_attachment`, `studio_page_copy`) hold the admin's messages and the
  site's past documents: never list them.
- **The agent writes page documents only.** Its database login in the box may write `page_content` and nothing else;
  the phone book, the calendar, articles and forms have their own managers, and a submit carries page documents only.
- **A request's photos never touch the live store until submit,** and then only the ones a written page uses, made
  again from the app's own copy of the attachment (never the box's files). The agent's code and its box are untrusted;
  a tried and dropped photo must not become the site's.
- **The preview runs sandboxed, with no origin of its own** (`sandbox` without `allow-same-origin`). It runs code the
  agent wrote, and no review has seen it yet: it must not be able to act with the admin's session.
- **Every studio procedure is admin only,** in the oRPC middleware.
- **At most two boxes at once on a development machine.** A box peaks near 5 GB; three crashed a 15 GB machine.
- **DeepSeek Flash only** for now (the user, 2026-11-15): no model menu, no Pro.
- **Keep the prototype's parts** (`../sdk-page-builder`): its chat, device frame, glow, Select area and `look` were
  tested. What changed is underneath (Postgres for SQLite, the supervisor for its Docker code, this app's primitives,
  Persian) and the room around them (below).
- **The admin chooses where a new page goes and what it's called, the system makes it, the agent fills it.** The
  admin types a copy's names and address in the new-request form; nothing suggests them, and `new-page` makes the page
  before the agent's first turn. The agent is DeepSeek Flash: every decision it doesn't make is one it can't get
  wrong, and the wiring (route, registry, document entry, names) is where it spent its time (53 reads before its first
  edit on a new department, 2026-11-18).
- **The form offers Change and Copy beside each page, not a choice per kind of page.** A form per kind (department,
  office, section page) is a feature to keep for each kind; the agent's rules already know the groups
  ([pages.md](frontend/pages.md) → Groups).
- **Something else plans before it builds,** and builds only after the admin agrees. A request that fits no group still
  needs the same decision made in the open: in round 9 the agent built for nine minutes, then asked where the link
  goes, and the answer undid part of the turn.
- **A request is held to its page:** a new route other than its own makes the code a PR (Submitting). A rule the model
  can ignore is a wish.
- **The preview shows the page as most visitors see it:** the desktop layout by default, scaled to fit. A preview
  narrower than 1280 px shows a layout few visitors on a computer ever see.
- **The page gets the room:** one 48 px bar over the preview, the request's title and actions in the chat column, the
  list of requests closed while a request is open, a quiet grey sidebar. The prototype showed the difference is the
  space around the same parts, not the parts.
- **No phone layout.** The admin, the studio with it, is laid out for a computer only (the user, 2026-11-20): a layout
  no admin uses is work and code to keep.

## How It Fits Together

```text
 admin's browser                     the app (this repo)                    host                      box (one per request)
┌──────────────────────┐  oRPC   ┌──────────────────────────┐  HTTP   ┌──────────────┐  docker  ┌────────────────────────┐
│ /admin/studio/$id    │◀──────▶│ src/orpc/studio/          │───────▶│ supervisor    │────────▶│ bridge (port 7070)      │
│  chat  │  preview ───┼───┐    │  supervisor.server.ts     │        │ (Go, :7420)   │         │  dsh agent ── gateway ──┼─▶ DeepSeek
│        │  (sandboxed)│   │    │  bridge.server.ts ────────┼──┐     └──────────────┘         │  Vite dev server (5173) │
└──────────────────────┘   │    │  studio_* tables          │  │     ┌──────────────┐         │  clone of main          │
                           │    └──────────────────────────┘  └───▶│ gateway       │────────▶│  box's own database     │
                           └──────────────────────────────────────▶│ (Caddy, :3421)│         └────────────────────────┘
                                                                    └──────────────┘
```

| Part                 | Where                                                                                       | What it does                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Studio page          | `src/routes/admin_studio*/`                                                                 | The list of requests (sidebar), the chat, the preview                                                                                     |
| Studio API           | `src/orpc/studio/`                                                                          | Requests and boxes (`service.server.ts`), the chat (`chat.server.ts`), the bridge relay (`bridge.server.ts`), submit (`submit.server.ts`) |
| Tables               | `src/db/schema.ts` → `studio_chat`, `studio_event`, `studio_attachment`, `studio_page_copy` | A request, every event its box logged, the admin's attached files, the documents a submit replaced                                        |
| Supervisor           | `tools/agent-supervisor/` ([README](../tools/agent-supervisor/README.md))                   | Makes, starts, stops and deletes boxes; copies the database; the tripwire; deletes stopped boxes after a day                              |
| Gateway              | `tools/agent-supervisor/gateway/Caddyfile`                                                  | The only way in or out of the boxes' network: previews and bridges in, model calls out with the key                                       |
| Box image            | `tools/agent-supervisor/box/`                                                               | `hut-box:dev`: the bridge, dsh, Playwright, `page-doc`, the `look` skill, the studio's agent rules (`agents/AGENTS.md`)                   |
| The page's look hook | `vite-plugins/person-look.ts`                                                               | In a box only: adds `look --person`'s script to the site's pages                                                                          |

### A Request

1. **New request** makes a `studio_chat` row and asks the supervisor for a box in the background (`studio.make-box`,
   25–35 s). The box gets a git bundle of `main`, its own database copied from the live one, and limits (4 cores, 6 GB).
   A box's state is read from the supervisor each time, never stored: Docker is its record.
2. **What it's for** comes before the chat, while the box is made (`new-request-form.tsx`, `studio.choose`): the
   site's pages in the page picker's groups, each with Change, Copy on departments, offices and standalone pages, and
   Something else under them. Copy asks the new page's names (fa, en) and its address, all typed by the admin; an
   address of the wrong shape for its group (`/departments/<slug>`, `/offices/<slug>`), or one a registry page, the
   site's own routes or another request's copy has, is refused (`copyTarget` in `src/lib/new-page/target.ts`). The
   choice is stored on the request (`studio_chat.kind`, `page_id`, `new_page_path`, `new_page_name`), names a change or
   a copy after its page, and goes to the agent with each message as a note (`requestContext` in `chat.server.ts`). A
   request that hasn't chosen takes no message; New request opens the newest one nobody wrote in again, its choice
   cleared.
3. **A copy's page is made by the box, before the agent's first turn** (`studio.new-page`, retried until the box
   answers; the first message carries it too). The bridge runs the clone's own `pnpm new-page` (`src/lib/new-page/`):
   the page's route slice and document file copied under the new id, with its route line, registry entry, content
   store entry and name messages (a department brings its labs page). It's committed as turn 0 and reported as
   `page.making`, then `page.made` or `page.failed` (a failed copy is undone). The preview goes to the new page and
   says it's a copy until the agent's first change; the bridge adds to the agent's note what was made and what still
   names the copied page (AGENTS.md → A Copied Page), or, if it failed, that the page is the agent's to make.
   **Something else plans first** (The Rules): until the admin agrees, each message
   goes to the box as `planning`, and the bridge undoes whatever that turn changed (the clone is reset to the turn's
   start, uncommitted; `page-doc set` refuses meanwhile). The agent's answer ends with a `studio-plan` block (the new
   page as a copy of a registry page at an address with its names, or none, and the pages it changes;
   `src/orpc/studio/plan.ts`), which the chat shows as a card with Agree. Agree (`studio.agreePlan`) reads the newest
   plan from the stored events, checks its new page as Copy does, makes the request a copy of it (its page made as
   above) or only marks it agreed (`studio_chat.plan_agreed_at`), and sends the agreement as the admin's message.
4. **A message** goes to the box's bridge (`POST /prompt`), with attached files: an image goes to the model, and the
   bridge saves every file in the clone's `public/uploads/`. The app keeps its own copy in `studio_attachment`. A
   JPEG, PNG or WebP also becomes a photo a page can use (Photos, below). A
   stopped box is started first, as it is when its request is opened (at the two-box cap the page says so and keeps
   Start). One turn at a time.
5. **Events:** the app reads the bridge's event stream while a page watches the request or a turn runs. Each event is
   scanned by the tripwire, stored in `studio_event` (resuming after `studio_chat.last_n`, so an app restart catches up
   on what the box logged meanwhile: `resumeEventStreams` in `src/server.ts`), then passed to the open pages
   (`studio.watch`, an event iterator). With no page open and the agent idle, the app lets go, and the bridge stops the
   box after `BOX_IDLE_MINUTES`. The page maps events to the transcript in `transcript-model.ts`.
6. **The agent** (dsh, DeepSeek Flash) works in the clone with the repo's `CLAUDE.md` and the studio's rules
   (`box/agents/AGENTS.md`, loaded beside it). It changes a stored page's content with `page-doc` (the live document,
   checked by the page's schema; `page-doc links` says where a page is listed by hand), and code by editing files. The bridge commits each turn on `studio/<box id>` and
   saves it as a version the chat can go back to (Versions, below).
7. **Submit:** «ثبت در سایت» asks the server what it would do (`studio.review`, `src/orpc/studio/submit.server.ts`),
   then writes the pages or sends the code (`studio.submit`) and stops the box. See Submitting below.

### Submitting

A request whose agent changed only page documents goes live at once (cms-plan.md → How a Submitted Change Goes Live, 1):

- **What changed** is read from the box's database through the supervisor (`GET /boxes/:id/pages`): a document whose
  date isn't the one the live page had when the box was made (`studio_chat.page_dates`, read just before the copy) and
  which differs from the live one now. Documents of pages the site doesn't have are left out.
- **Code:** the supervisor's diff of the box's branch against the commit the box was made from
  (`GET /boxes/:id/changes`): the branch is packed in the box, fetched into the supervisor's own repository and compared
  there, so neither the agent's own commits nor a moved `main` hide anything. Any file in it, the admin's attachments in
  `public/uploads/` left out, makes the request code. **A request is held to its page:** the supervisor also lists the
  routes the branch's `src/routes.ts` has that the base's doesn't, and any but the request's own (a copy's page, and a
  department's labs page with it; none for a change or something else) is listed in the dialog and makes the code a
  PR whose text names it. The dialog lists the files, says what the gate decided (one commit
  after the checks, or our review), whether other pages share the code, and which pages would wait for it. A stopped
  box is started to read it.
- **A page edited on the site meanwhile** (its live date isn't the recorded one) is shown with its date, and the admin
  chooses whose version stays. The write checks again with the row locked; a page changed after the review sends the
  admin back to choose.
- **The write** goes through the page store (`replacePage`): the page's schema checks the whole document, photos and
  files are taken on and let go as in edit mode, and the document it replaces is kept in `studio_page_copy` (which
  outlives the request) so a bad request can be undone. All pages or none; a refused document names its page.
- **After it** the request is read only (`studio_chat.submitted_at`): it takes no message, and its box is stopped.
- The agent must be idle with all its events stored; a request made before submit existed (no page dates) can't be
  submitted.

A request that changed code sends it, «ارسال کد» (cms-plan.md → How a Submitted Change Goes Live, 2 and 3):

- **The supervisor does it** (`POST /boxes/:id/submit`, `tools/agent-supervisor/submit.go`), one submit at a time: in
  the box, Prettier on the changed files (committed there, as our hooks would), then `pnpm lint`, `pnpm typecheck`,
  `pnpm build`; then it fetches the branch, scores it, and makes one commit of its tree on the box's base under the
  studio's name (`GIT_AUTHOR_NAME`, `GIT_AUTHOR_EMAIL`). Under the threshold, every check passed and the remote's
  `main` still the base: pushed to `main`. Otherwise pushed to `studio/<box id>` and opened as a PR on GitHub, its text
  saying why (the score's reasons, the failed checks with their output's end, `main` moved). The token
  (`GITHUB_TOKEN`) is only the supervisor's; the box never sees it. It takes minutes (the build alone is a few).
- **Meanwhile** the request is read only (`studio_chat.submitted_at` and `sending_at`, «در حال ارسال»); a push that
  fails clears both, to submit again. After it, `studio_chat.code` says where the code went, and the page links to it.
- **Its pages wait** (`studio_chat.waiting_pages`, the documents as the box held them): they may need the new code,
  so they're never written before it's live (cms-plan.md → The Rules). «نوشتن صفحه‌ها» writes them as a content submit
  does, conflicts and copies included, once the admin knows the code is live. A document the live schema refuses, or
  would cut short (it drops a field the new code adds), is refused as not live yet, and nothing is written.
- **Without a remote** (`CODE_REMOTE` or `GITHUB_REPO` unset on the supervisor) code can't be submitted; the dialog says
  sending code isn't set up.

### Versions

Each turn the agent finished (not a planning turn), and the copy a copy request starts with, is a **version**: the
turn's commit and the page text together, so a restore never leaves a document its page's schema no longer accepts
(`bridge.mjs` → Versions, `box/tools/page-versions.mts`).

- **What's kept:** on first boot the bridge keeps every page document as the box's database started
  (`/work/state/pages-start.json`). After each turn it saves `/work/state/versions/<n>.json`: the commit's sha and each
  document that differs from its start (`null` for one no longer stored), and logs `version.saved`; a turn that
  changed nothing saves none. Versions stay in the box's state, not in the repository: a turn that changed only page
  text has no code to commit, and the PR carries none of it.
- **Restore to here** (بازگشت به اینجا), under each turn that saved one other than the version the request is at,
  between turns only (`studio.restore` → the bridge's `/restore`). The bridge sets the tracked files to the version's
  commit (`git read-tree -u --reset`; the admin's uncommitted uploads stay), checks each document the version wants
  (its own, or else its start's, or none) against the restored code's schema, writes them in one transaction, commits
  the code as `restore: back to "…"`, and saves that as a new version. A document that fails the check puts the files
  back and nothing changes. Restoring the later turn undoes a restore.
- **The chat** shows a line where the restore happened and reloads the preview; **the agent** is told with its next
  message that the work after that turn is undone, so it reads files and documents again rather than trusting its
  session's memory.
- **No preview of an old version without restoring it:** it would need a second dev server per box. A box made before
  versions keeps its start text from its next boot, after its changes.

### Photos

A photo the admin attaches can go on a page (cms-plan.md → The Request's Data):

- **On send** the app makes it the site's `portrait` variants (the kind a page's photo field takes, as an upload in
  edit mode would) under a new id, and gives them to the supervisor (`PUT /boxes/:id/media/:mediaId`), which keeps
  them in `STATE_DIR/media/p-<token>/` and adds the photo's row to the box's database. The id is recorded on the
  attachment (`studio_attachment.media_id`) and told to the agent in the message's `<attachments>` note; the agent
  sets a page's photo field to it with `page-doc` (its rules, `box/agents/AGENTS.md` → Photos).
- **In the preview** the box's `MEDIA_PUBLIC_URL` is the preview's own `/media`: the gateway serves the request's
  photos from that folder and redirects any other to the live store, so its pages show both.
- **At submit** (content, or waiting pages once their code is live) the app reads which photos the documents use;
  each that's one of the request's and not on the site yet is made again from the attachment and stored in the live
  bucket under the same id, unattached (`bringPhotos` in `submit.server.ts`, `storeImage` in `media/service.ts`). The
  write attaches it to its page as edit mode would. A photo a write then refuses is the hourly cleanup's. An id that's
  neither the site's nor the request's is refused by the write.
- **Deleting the box** (or the reaper, for a folder with no box) deletes its photos. A GIF, a screenshot or any other
  file is the agent's to read only; at push, an attachment in `public/uploads/` that no other file names is dropped
  from the commit.

### A Page's Request

On a page made with `EditablePage`, an admin gets «تغییر در استودیو» beside «ویرایش صفحه»
(`src/components/shared/editable/edit-mode.tsx`). It makes a request on that page (`studio.create` with `pageId`,
stored in `studio_chat.page_id` with `kind` change, as the studio's Change does) and opens it, the preview starting on
the page. Each of its messages tells the agent,
in a `<request>` note the chat doesn't show, that only this page's content changes; when the admin asks for code, the
agent says so, makes the closest version the page's document already allows if there is one (questions and answers as
one of an office page's titled lists), and points them to a new request from the list for the full version. Not
enforced at submit: a request whose agent changed code anyway goes the code's way.

### The Preview

The box's Vite dev server, reached through the gateway at `p-<token>.<preview domain>` (locally
`http://p-<token>.localhost:3421`), framed by `components/preview-panel.tsx`:

- **The token is the preview's only key:** 128 random bits the supervisor makes per box, in the host name because the
  frame can't carry a cookie or a path prefix (below). The gateway proxies the name to the box's network alias
  `p-<token>`; any other name, the box's id included, reaches nothing. Anyone holding the URL sees the request's work
  in progress, which is why the app gives `previewUrl` to the admin only.
- **Sandboxed without `allow-same-origin`:** the page's origin is `null`. The browser sends it no cookies, it has no
  storage, and its calls to the live site fail the API's origin check. So the gateway's preview route answers CORS for
  any origin, replaces `Origin: null` with the preview's own origin (the box's app checks it too), and drops cookies
  both ways. The site's own code must not assume cookies or storage exist (`src/lib/client-id.ts` falls back).
- **Changes show as they're made:** a file the agent saves reaches the page by HMR; a page's content it saves with
  `page-doc set` is in the box's database, which HMR doesn't see, so the preview reloads after each successful save
  (`Transcript.contentSaves`). A reload keeps the page the frame was on: the page's script (`page-client.mjs`) reports
  it with `spb-preview:location`, checking its address once a second (the Navigation API fires nothing in a frame
  with no origin). The report only feeds Reload; it never changes the frame's address, which would reload the frame
  on each move.
- **One bar, like a browser's:** the address field (the frame's path, the dev server's state as a dot) opens a page
  picker read from the page registry: the request's own pages, then the site's by menu section, in folding groups,
  with a search. Then the device, Select area, Reload and Fill window. The request's title, state and actions are in
  the chat column's header, and the list of requests is closed while a request is open.
- **It follows the request's page:** the frame opens on the page the request is for (a change's page, a copy's
  original until its copy is made), or the home page for something else. It moves to a copy's new page once
  `page.made` arrives, and each time the agent looks at another page (`look.mjs --path`, read from its steps as
  `Transcript.agentPath`, without the query or `/en`). The admin can still browse elsewhere, because the frame moves
  only when the agent's page changes.
- **Page links in the answer:** a turn that changed pages ends with them, each a markdown link to its path with what
  changed below it (`AGENTS.md` → Your Answer to the Admin). The chat shows a link to a site path as a button that
  opens the page in the preview (`show-in-preview.ts`), never in the studio's own tab. The link carries the section
  it changed as its fragment (`/departments/ee#department-documents`: the section's `id`, or its heading with `-` for
  spaces): the page's script in the box (`page-client.mjs`) scrolls there once the page has settled and draws a ring
  over the section that fades out. An `id` is matched first, then a heading, loosely (spaces, `-`, the zero-width
  non-joiner and case aside); a fragment that names nothing leaves the page at its top. The reload after a content
  save keeps the fragment, so the frame comes back to the section.
- **Devices:** the laptop (1280 px) until another is picked, fitted to the panel's width so the site's desktop layout
  shows; responsive, phone, tablet, other desktops or a typed size, kept per browser. English through the site's own
  language switch inside the frame. The studio is laid out for a computer only.
- **A compile error** the dev server reports shows over the page (the bridge reads Vite's output: `preview.status`).
  The bridge ignores the browser messages the dev server prints (`[Client] …`, `(client) [console.…]`) and Vite's
  reload in the second after an error.
- **Select area** captures the tab (Chrome and Edge ask once), lets the admin drag over a still, and attaches the PNG
  to the message as a `screenshot`: the model sees it, the clone doesn't keep it.
- **No Open in a new tab:** top level, the agent's code would run unsandboxed.

**On the server** the previews need the university's wildcard name (such as `*.preview.new.hut.ac.ir`) and HTTPS,
since an HTTPS page can't frame an `http` one. The public Caddy makes a certificate per preview name on first use,
after the supervisor's `GET /preview-hosts` says it's a live box's; that's rehearsed locally with Caddy's own CA
([checks/README.md](../tools/agent-supervisor/checks/README.md) → HTTPS). Why the host and not a path:
cms-history.md → How the Server Routes a Preview.

### `look --person`

The agent's `look` skill screenshots the page in the box's own browser. With `--person` it asks the admin's browser
instead, which reaches sites the box can't:

1. `look.mjs` asks the bridge, which sends a live `look.request` event (never stored).
2. The app passes it to every open tab of the request; with none, it answers "not open" at once.
3. The tab (`person-look.ts`) opens the page in a hidden frame, sandboxed like the preview, named `spb-look`. The
   page's script scrolls through it and draws up to six slices with modern-screenshot.
4. The first tab to finish posts the PNGs through `studio.lookResult`, and the app passes them to the bridge.

In a page with no origin, modern-screenshot's helper frame can't be read, so `page-client.mjs` gives it the browser's
default styles from a shadow root instead. Limits: 120 s to draw, 160 s in all (the bridge), 175 s for `look.mjs`. A
phone's six slices of `/offices/central-lab` take about 40 s.

## Running It Locally

**`pnpm studio`** runs it all: it rebuilds the box image when `tools/agent-supervisor/box/` or the package files
changed (the image carries a fingerprint of them, `build.sh --hash`), builds and starts the supervisor, waits for it,
then starts the app on port 3419 (3000 belongs to another project on this machine). The supervisor's log lines are
prefixed `supervisor │`. Ctrl+C stops both. The gateway and the studio's Postgres containers stay up. It needs:

1. **Docker** with the local Postgres and SeaweedFS the app uses already running.
2. **The supervisor's `.env`** in `tools/agent-supervisor/` (the variables in its README; it holds the DeepSeek key, so
   never print or commit it). A changed gateway Caddyfile recreates the gateway at start.
3. **The app's `.env`** with `SUPERVISOR_URL=http://127.0.0.1:7420` and the supervisor's `SUPERVISOR_TOKEN`. Without them
   the studio says it isn't set up.

Then sign in as the seed admin (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` from `.env`) and open `/admin/studio`. To run
the parts by hand instead: `tools/agent-supervisor/box/build.sh` for the image, `go build -o agent-supervisor . &&
./agent-supervisor` in `tools/agent-supervisor/`, and `pnpm exec vite dev --port 3419`. Stop them by their PIDs, never
with `pkill -f`. A box runs the image's bridge, skills and packages, never the working tree's.

- **A box gets the committed `main`:** an uncommitted change to the site doesn't reach a box. The studio page itself is
  the working tree's.
- **Migrations:** never `drizzle-kit migrate` / `pnpm db:migrate` on the local database (it was built by `db:push`);
  apply a new migration's SQL with a small script (`.tmp-claude/apply0021.mjs` is the pattern).
- **Model use:** every turn calls DeepSeek on the user's key. Allowed for checks, but say what a round cost.
- **Never use `it.hut.ac.ir` as a test request:** it's the user's live demo of the studio.

## On the Server

The deploy tool sets it up and turns it on or off: Studio in its menu (`deploy/deploy.sh studio`,
[deploy-tool.md](deploy-tool.md) → Studio). What's different from a development machine:

- **The supervisor runs in Compose** (`studio-supervisor` in `compose.prod.yaml`), in the `studio` profile, with
  `restart: unless-stopped`. `COMPOSE_PROFILES=studio` in `.env` turns it on, and gives the app its `SUPERVISOR_URL`.
  It reaches Docker through the host's socket, and starts the gateway and the studio's Postgres itself, as it does
  locally. The checkout is mounted at its own host path (`CHECKOUT_DIR`), because the gateway's bind mounts are host
  paths.
- **The gateway joins the stack's network** (`APP_NETWORK`): the app reaches the bridges at
  `http://hut-studio-gateway/bridge/<id>`, and Caddy passes the previews to it.
- **Previews are HTTPS** on `p-<token>.<STUDIO_PREVIEW_DOMAIN>`, behind a wildcard DNS record pointing at the server.
  Caddy makes each name's certificate the first time it's opened (`on_demand`), only after the supervisor's
  `/preview-hosts` says it's a live box's (`deploy/Caddyfile` → Studio Previews). Let's Encrypt allows about 50 new
  names a week for all of `hut.ac.ir`, so that's a few requests a week.
- **Boxes get the server's checkout's `main`**: the version the site runs.
- **A box's database is copied with the app's own login** (`SOURCE_DATABASE_URL`), through the allow list as locally.
- **The box image is built on the server** through its mirrors, and again by Update when it isn't this version's.

## Checking It

The browser checks are in [tools/agent-supervisor/checks/](../tools/agent-supervisor/checks/README.md): `boxes.mjs`
(slice 1), `studio.mjs` (slices 2 and 3, two model turns), `tokens.mjs` (the preview's token), `submit.mjs` (slice 4,
one model turn; it writes a page on the local site and puts it back), `code.mjs` and `push.mjs` (slice 5, no model
turns; `push.mjs` pushes to the supervisor's remote, so only ever a throwaway one), `photos.mjs` (slice 6, one model
turn; it writes a page on the local site and a photo to the local store, and puts both back), `look.mjs`,
`cleanup.mjs`, and `report.mjs` for a local HTML report; any of them over HTTPS with the rehearsal there. A test round of the agent's work (many requests, compared) ends with that kind of report, with before and
after screenshots of each change. Leave the app's own files alone while a round runs: `pnpm studio` serves the
studio with `vite dev`, so an edit reloads the open studio tabs, and a message typed there is lost (round 10's empty
first message). The Go side: `go vet ./...`, `gofmt -l .`, `go test ./...` in
`tools/agent-supervisor/`.

## Known Gaps

- **Sending to a fresh box** waits up to 90 s for its bridge; the text stays in the composer meanwhile (prototype's).
- **The first-change glow** shows on a request's first turn whatever it does (the prototype's "first page" glow).
- **An attached photo is cropped as a portrait** (`portrait`'s variants, 192 × 240 and 480 × 600): the one kind
  every page's photo field takes now, people's photos and the press's covers. A lab or event photo would want
  another kind, which needs that field to say so first.
- **The agent's own `look` doesn't show the request's photos,** as it didn't show the site's: the box can't reach the
  preview's host name. `look --person` does.
- **The first `look --person` on a fresh box** can pass the tab's 120 s drawing limit while the dev server compiles
  the page's modules for the first time; the agent then uses its own `look`. Warm it takes about a minute.
- **Submit's copies have no undo yet:** `studio_page_copy` keeps each replaced document, but nothing puts one back
  except a script.
- **Right after a box is made** the submit dialog says the workspace is still starting until its bridge answers (up to
  a minute or two while it checks the code out and starts the dev server).
- **A moved `main` makes a PR:** a rebase would need the checks again, so a code request whose base isn't the remote's
  `main` any more goes to review even when it's small. On the server `main` moves only when something is pushed during
  a request's life; locally the stand-in remote moves with every commit check.
- **Waiting pages are written by hand:** nothing tells the app when a request's code is live, so the admin presses
  «نوشتن صفحه‌ها»; a page whose new fields the live schema doesn't keep is refused until then, but one whose code only
  changed how it looks would be written early (harmless: the old code shows it).
- **A send cut off by an app restart** leaves the request marked as sending; nothing clears it yet but a script.
- **The TanStack Devtools** can't read `localStorage` in the preview frame and log an error there; harmless.
- **A copied page isn't on the hand-kept lists:** the registry puts it in `sitemap.xml` and an office on the contact
  page, and a department in the menu's departments, on `/departments` and on the department cards. But the menu's
  other links (`navigation.ts`), the footer's, other pages' lists of links (the education page's «امور آموزشی», its
  own content) and the texts that count the departments are kept by hand, so a new page is on none of them until the
  agent adds it. The copy's first note tells the agent where the page copied is listed (`page-doc links`, from the
  map in `docs/frontend/page-links.md`); in rounds 11 and 12 the agents used it and reached every place, and checked
  the menu's links on `/sitemap` (`look` can't open the header's menu).
