# CMS Plan

Status, 2026-11-16: everything but the studio is built ([../../cms.md](../../cms.md) lists every tool). The studio is
half built and runs locally only: requests and boxes, the chat, the preview, `look --person` and a content-only
submit work ([../../studio.md](../../studio.md)); submitting code and the server don't exist yet. Nothing since `ee64a58` is pushed
([../README.md](../README.md) → Push and deploy). How it got here: [cms-history.md](cms-history.md).

## Why

Let the university's one admin run the site without a developer for daily work, and create or change pages by talking
to an agent, with us reviewing any code change that's more than small before it goes live. **The review gate is part
of the business:** it's why the university keeps a Maintenance and Support Agreement with us. Small changes go live
alone; new pages and shared code wait for us, and the agreement should state a review time for them.

## Rules

Each is a decision already made; the reason follows it. Don't reopen one without a new reason.

- **Three tools by what they change.** Edit mode fixes what a page already shows (a typo, an old number, a photo), live
  at once. The Small CMS tools run the site's data (articles, the hero, forms, the inbox, the phone book, the
  calendar), live at once. The studio's agent changes a page's shape: a row added or removed, a section, a field, a
  layout, a new page. **Why:** an admin can't break a layout, and structural change stays behind the review gate.
  Edit mode never gets add or remove controls, and metadata is never edited on the page (`/admin/pages`).
- **One admin,** no per-department accounts or permissions.
- **Content is public, so it can go to AI providers; private tables never can.** The box's database is copied through
  an allow list, and the studio's own tables are never on it (studio.md → The Rules).
- **Every page is code, and its text is data:** each page is its own route file, and what it shows is one document in
  the page store ([page-content.md](../../frontend/page-content.md)). A new page is always code, its text starting as
  its `initial`; a stored page's live document is in the database, never its `initial`.
- **The agent writes real code in a clone of the repo, and page documents in its box's database.** It can do anything
  in the clone; nothing leaves the box until the admin submits.
- **Two ways in, one agent underneath** (the user, 2026-11-14). **Agentic editing** is a button beside Edit on a page:
  the studio opened on that page with instructions for content only; when a request needs code, it says why and
  offers the page builder. **The page builder** is the studio opened for a new page or a code change.
- **How a submitted change reaches the site is decided after the submit, by what changed, never by the agent**
  (below). From the submit on, the request is read only, so nothing can argue the result.
- **A content write never overwrites a newer edit in silence:** a document changed on the site since the request's
  copy is shown to the admin to choose. A copy of each document from before the write is kept, so one bad request can
  be undone.
- **Code and content together:** the commit or PR goes first; content that needs the new code is written once that code
  is live, never before.
- **The phone book stays separate from department members** (the university's choice: easier to manage).
- **Docker for isolation, and only a small Go service touches Docker** (`tools/agent-supervisor/`): the socket is root
  on the host. The app talks to it through a narrow authenticated API.
- **The preview runs sandboxed with no origin of its own, on a host name of its own carrying a secret token** (the
  user, 2026-11-16). The sandbox keeps the agent's code from acting with the admin's session; such a frame sends no
  cookie, so only the URL can say which box it is and that the viewer may see it, and only the host keeps the site's
  paths as they are (cms-history.md → How the Server Routes a Preview).
- **Port the prototype; don't redesign it** (`../sdk-page-builder`). Its chat, preview and `look` were tested; what
  changes is underneath.
- **Every studio procedure is admin only,** in the oRPC middleware; the page's guard only shapes navigation.
- **The studio has the whole screen** at `/admin/studio/$chatId`, its list of requests in the admin sidebar's place.
  Chat, preview and two sidebars don't fit a computer screen.
- **`SUPERVISOR_URL` and `SUPERVISOR_TOKEN` stay optional until the server task;** without them the studio says it
  isn't set up. `main` is deployed long before the studio runs there, and a required variable would stop the server's
  update to ask for a value it can't have yet.
- **Locally first, two boxes at most; the server only when the user asks.** Three boxes crashed the 15 GB development
  machine.
- **DeepSeek Flash only for now** (the user, 2026-11-15). No limits on commands, turns or spending until one is needed:
  Stop and the idle stop end a runaway turn. No undo in the first version: the commit per turn keeps it possible later.
- **The agents' instructions are written after the studio runs** (the user, 2026-11-14): once a first version has shown
  its results, cost and resources. Until then the agent follows `CLAUDE.md` and the studio's rules
  (`tools/agent-supervisor/box/agents/AGENTS.md`), which grew from the test rounds.
- **`it.hut.ac.ir` gets no page and is never a test request:** the user keeps it as the studio's first live demo.

### How a Submitted Change Goes Live

1. **No code changed** (the clone's `git diff` is empty): the change is only to stored page content the page's schema
   already allows. The app writes the documents through the page store with edit mode's schema check, keeping a copy
   of each from before. No commit, no rebuild: live at once, and it's data, so the next server update leaves it alone.
2. **Code changed, score under 3:** the supervisor commits to `main` and pushes, like a co-worker, and the server is
   updated.
3. **Code changed, score 3 or more:** a PR, which we review and merge.

**The score comes from a script, not the agent.** It reads the final diff and adds points by what's touched. A first
table, to tune on real requests:

| The diff touches                                                      | Points           |
| --------------------------------------------------------------------- | ---------------- |
| One page's own files (its route slice, its `src/content/<id>.ts`)     | +1 per page      |
| `messages/*.json`                                                     | +1               |
| Shared components, primitives, `src/styles.css`                       | +2               |
| The registry, navigation, `src/routes.ts` (a new page, a menu change) | +2               |
| Size                                                                  | +1 per 100 lines |

Always a PR, whatever the points: the database schema and `drizzle/`, `src/orpc/` and auth, `deploy/`,
`package.json` and the lockfile, `.env*`, the hooks and CI, and the scoring script and its rules (CODEOWNERS guards
them too, so the agent can't change its own gate).

**A direct commit meets the same bar as ours:** the hooks run (never `--no-verify`), then typecheck, lint, tests and
build in the box; any failure turns it into a PR. If `main` moved, rebase and check again; a conflict turns it into a
PR. One submit is one commit, under the agent's own GitHub account, which a ruleset lets push to `main`; a daily
digest lists what it pushed.

### Dropped Ideas

Don't reintroduce these without a new reason: a drag-and-drop builder or a fixed block catalogue; locked or linked
templates; AI pages stored in the database; one shared preview database for all requests (a second would see the
first's changes); linking the phone book to department members; a side panel listing a page's editable parts;
revisions and change history of page content (the agent keeps a copy before its own writes); a path-based or
port-based preview (cms-history.md → How the Server Routes a Preview).

## Where It Stands

- **Built and committed, not pushed:** the Small CMS, edit mode, page metadata ([../../cms.md](../../cms.md)); the
  supervisor, its box image and gateway; the studio page's slices 1–3: requests and boxes, the chat, the preview and
  `look --person` ([../../studio.md](../../studio.md)); the preview reached by a secret token in its host name,
  rehearsed over HTTPS with Caddy's own CA (cms-history.md → The Preview's Token); slice 4, submit of a request that
  changed page content only, with a page edited on the site meanwhile offered to choose (cms-history.md → Submit,
  Content Only); slice 5, submit with code: checks in the box, one commit to `main` or a PR, pages waiting for their
  code (cms-history.md → Submit With Code), tried on a private trial repository; slice 6, photos and the button
  beside Edit; slice 7, the deploy tool's Studio (not run on the server); the agents' instructions, first pass; and
  the studio's rework (2026-11-20, cms-history.md → Reworking the Studio): the preview at desktop width, a new page's
  place chosen in a form and made before the agent's first turn, plan-first for something else, a request held to
  its page, section links and versions.
- **Checked locally only**, with the browser checks in `tools/agent-supervisor/checks/`. Nothing of the studio runs on
  the server.
- **Waiting on the user:** pushing and deploying `main` (its order is in [../README.md](../README.md) → Push and
  deploy); the server's resize (agreed: 32 GB, 16 cores, an 80 GB+ disk; not confirmed done); the preview domain and
  DNS (Open Questions 1).

## Next Tasks

In this order. Each ends in something checked in a browser with a real turn, so a wrong step shows before the next
builds on it, and each is committed once its checks pass.

### 1. Submit With Code (Slice 5)

**Built so far** (cms-history.md → Submit With Code): the box's branch fetched out into the supervisor's own
repository and diffed against the box's base; the scoring script (`tools/agent-supervisor/score.go`); the checks in the
box, one commit on the base, the push to `main` or a PR branch and the PR (`submit.go`); the request's pages waiting
for its code and written by the admin once it's live (docs/studio.md → Submitting); `CLAUDE.md`'s exception for
`studio/*`. Checked end to end on the private trial repository (`checks/push.mjs`: one commit on `main`, PR #1).
**Left,** on the real repository and only when the user says: the agent account's access and token for it, the
ruleset on `main` (the agent may push, nobody else without a PR) and CODEOWNERS for the scoring script; a rebase
when `main` moved, which is a PR for now.

The checks in the box (lint, typecheck, build), the scoring script, then the supervisor pushes the request's branch and
makes the commit to `main` or the PR (it holds the GitHub token; the agent never sees it). The page says when a change
touches code other pages share (round 5 found the agent doesn't say so itself), and uploads the request didn't use are
left out. Repo changes: `CLAUDE.md`'s exception for `studio/*` branches, the ruleset on `main`, CODEOWNERS for the
scoring script. **Pushing is tried on a throwaway repository first; the real one only when the user says.** Which
GitHub account the agent commits as is the user's to give. **Done when** a small code request ends as one commit, and
one scored 3 or more as a PR.

### 2. Photos, and the Button Beside Edit (Slice 6)

**Built** (cms-history.md → Photos, and the Button Beside Edit; docs/studio.md → Photos, A Page's Request), with the
request's photos in a folder of the supervisor's in place of a SeaweedFS bucket. Checked with a page that has a photo
field (`checks/photos.mjs`); the about page has none, so "put this photo on the about page" is a code request whose
page waits for its code (slice 5) and isn't checked yet. **Left:** photo kinds other than `portrait`, when a page's
field needs one.

The request's bucket in the studio's SeaweedFS (The Request's Data, below): a photo attached in a request becomes
media at submit when a submitted document uses it, and the agent may then set a photo field (round 5's stopgap,
choosing the photo in «ویرایش صفحه», comes out of the box's rules). Agentic editing's button beside Edit opens the
studio on that page with content-only instructions; a new page starts from the request list. **Done when** a request
"put this photo on the about page" ends with the photo live after submit.

### 3. On the Server (Slice 7)

**Built, not run on the server** (2026-11-18; docs/studio.md → On the Server, deploy-tool.md → Studio): the supervisor
in Compose (`studio-supervisor`, `COMPOSE_PROFILES=studio` as the switch), the gateway on the stack's network, the
previews' block in `deploy/Caddyfile`, and the deploy tool's Studio action (preview domain with a DNS check, the
DeepSeek key checked with DeepSeek, boxes by memory, optional GitHub, the box image built there and rebuilt by Update).
Locally, `pnpm studio` starts the supervisor and the app together. **Left:** running it on the server, when the user
says, after the push and deploy; the read-only login for the database copy (the copy uses the app's login: the
supervisor holds the Docker socket, root on the host, so a narrower login guards little).

Only when the user asks, after `main` is pushed and deployed in its order and the server resized. The supervisor, its
Postgres and the gateway in Compose; the previews' HTTPS (below); the deploy tool's menu actions for
the supervisor's settings (its token, the DeepSeek key, the GitHub token), and the two app variables joining Compose,
`.env.production.example` and the deploy tool's registry (`docs/deployment.md` → Adding a Variable); a read-only login
for the database copy; `MAX_RUNNING` by the server's free memory (a box peaks near 5 GB). The npm registry is blocked
there (the deploy tool uses a mirror) and the box image must be built there or carried in.

**The previews' HTTPS**, rehearsed locally (`tools/agent-supervisor/checks/README.md` → HTTPS): the university's
wildcard name pointing at the server (Open Questions 1); `PREVIEW_BASE_URL=https://<that name>` for the supervisor; and
`checks/https/Caddyfile`'s preview block in `deploy/Caddyfile` with the real name, proxying to the gateway (no longer
published on the host's 127.0.0.1 only, but on the Compose network Caddy shares) with the `ask` reaching the
supervisor. Certificates: on demand per name, which Let's Encrypt allows about 50 a week for all of `hut.ac.ir`
(shared with the rest of the university), so a few requests a week; or one wildcard certificate by a DNS challenge if
the university's DNS has an API (a Caddy build with that DNS provider's module).

### 4. The Agents' Instructions

**First pass built** (cms-history.md → The Agents' Instructions): rounds 6–8 through the studio page, and the box's
rules changed for what they showed (step titles and notes in the admin's language, attached photos, the studio's own
files, a page request's closest version, shared code and the agent's own text named in the answer). **Left:** a long
chat, two requests on the same page, deleting a page (none tried yet); the photo request's time (about 8 minutes,
most of it learning the photo field), which a short note in the rules on how a photo field is added might cut.

**From round 10** (cms-history.md → Test Rounds, the reworked studio):

- **A new page's other places:** the menu's office links (`navigation.ts`) and the education section page's office
  list («امور آموزشی», its own content) are kept by hand; only departments are listed from the registry. So a copied
  office is on neither, and the talents answer claimed a place it hadn't checked (AGENTS.md said `section` put it
  under a menu section; corrected). The claim is covered (below). **Built:** the map of where pages are listed
  (`docs/frontend/page-links.md`, from `src/lib/page-links/`: registry readers, the menu and footer, code, document
  lists, counts), checked by a test; `page-doc links <page-id>` reads it against the live documents, and a copy's
  first note gives the agent the page copied's places. **Round 11** (cms-history.md → Test Rounds): both agents used
  it and got every place right, at about twice round 10's time and calls. **Left, from round 11:**
  - **The note asks for counts that don't exist:** `newPageNote` always says a text below counts the group, and
    `describeLinks` leaves the counts out when there are none (offices), so the talents agent searched for one for six
    minutes. Say "No text counts the office pages." and word the note for what's there.
  - **`look` can't open the header menu:** both agents wrote a Playwright script to see it. A `look` option that opens
    a menu section, or a line in AGENTS.md that `/sitemap` shows the menu's links.
  - **The map goes stale through the studio:** a department copy changes it (its slices are counted), and so does a
    changed listed place; aerospace didn't run `pnpm page-links`, and the submit's checks (lint, typecheck, build) don't
    run the test. `new-page` should run it after a copy, and the agent after changing a listed place.
- **Done after round 10** (box AGENTS.md): the note before a batch of commands is named as the one where English
  slips in (a nudge, not a stricter rule: a strict one may cost the agent more than the slips do); a plan's page list
  holds the content, and shared code a planned change needs is allowed and said; a copied office's answer says which
  drawing it shows; a page's place in a menu or a list is claimed only after `look` shows it there.
- **Send showing mid-turn, and an empty first message:** the empty message was the studio tab reloading under
  `vite dev`, when the studio's own source files were edited during the round (20:53:45); the Send flash has no
  reload or event behind it (the box's running status came before the message, and stayed). Not reproduced; a test
  round leaves the app's files alone while it runs.

What each tool's prompt says, the tools each may use, how agentic editing decides a request needs code, and how much of
the docs each reads; also known small gaps: step descriptions in Persian, saying when shared code changed. Decided
after the studio runs end to end, from what the requests show.

### Later

- **The cutover:** the home feed's crawler is removed once the photos and files hotlinked from the old site are copied,
  and the home page needs a rule for which articles it shows (Open Questions).
- **The admin manual** (`admin-manual-guideline/`, Persian), the very last step once every feature is done.

## Design of What's Left

### The Request's Data

Each request works on data of its own, so two requests on the same page never see each other's changes: trying
another version of a page is just another request.

**Its database** is a plain copy, made when the request's box is made, from the live site into the studio's own
Postgres (never the live one): a few MB, seconds, as current as the site. Built (`tools/agent-supervisor/database.go`):

| Copy               | Tables                                                                                                                  | Why                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Whole              | `page_content`, `page_meta`                                                                                             | The documents are what the agent changes; the names are what menus show |
| Whole              | The library, the phone book, hero slides, general pictures, published forms (`form`, `form_version`)                    | Pages show them; they're small and rarely change                        |
| Cut down           | `feed_article`, `feed_placement`: what the home page places, plus the newest 200                                        | What pages show, not the archive, the one table that grows              |
| Only the rows used | `media`                                                                                                                 | The photos stay in the live image store, read from there                |
| Never              | Users (reduced to their id), sessions, accounts, drafts, form answers, messages, `deploy_step`, the studio's own tables | Private, and no page needs them                                         |

**Its media** (slice 6) go in a store of its own, never holding keys to the live store: built as a folder per box in
the supervisor's state, served by the gateway (the plan was a bucket in the studio's SeaweedFS). Photos a page already has are read from the live store; a request stores only
what it adds. At submit, the files the submitted documents still use are copied into the live store as media; a photo
tried and dropped never reaches the site. A design image the agent generates isn't content: it stays in
`public/images` on the branch and is reviewed with the code.

### The Flow After a Turn

1. **After each turn** the bridge commits on the request's branch (`studio/<box id>`); slice 5 pushes it.
2. **Submit:** lint, typecheck and build, phone and desktop screenshots saved, and the change goes one of the three ways
   above.
3. **In review → live:** the request shows its status. Reopening one whose box was deleted starts a box from its
   branch.
4. **Cleanup:** an idle box stops; a stopped box is deleted after a day with its database (built). Deleting a request
   deletes its box and bucket; its branch stays.

### What the Agent Can Do

Read, write and edit files and use the shell in the clone; read reference pages (dsh's web fetch, inside the box's
firewall, untrusted content); `look` at the page (built). Later: `generate_image(prompt)`, GPT images saved to
`public/images` on the branch. Its rules, beyond `CLAUDE.md`: a page stays edit-friendly (its text in the page store,
the interface's in messages); a stored page's live document, never its `initial`; say when shared code changed; say
what changed in plain language (the admin doesn't read code); rebase on `main` before review (waiting PRs will often
touch `routes.ts` and the messages).

### Repo and Server Changes

- `CLAUDE.md` forbids branches: it needs an exception for `studio/*` (slice 5).
- `main` needs a ruleset: a PR for everyone except the agent's own account, which may push its small commits; it can't
  merge or approve a PR.
- The server: 32 GB, 16 cores, 80 GB+ disk (agreed 2026-11-16), so four boxes fit beside the live site.
- A direct agent commit runs `deploy/deploy.sh update` (about 4 minutes); a merged PR is deployed by hand, as now. Seed
  or data changes still need a deploy step (`deploy/steps/`). Backups run before anything risky, as `update` does.

## Open Questions

1. **The preview domain and the university's DNS** (task 3): a wildcard name such as `*.preview.new.hut.ac.ir`
   pointing at the server, and whether the DNS has an API. The user asks the university.
2. **The agent account on the real repository** (slice 5): the account and a private trial repository with its token
   exist (the user, 2026-11-16); giving it access to the real repository, and the ruleset, wait for the user.
3. **The review time in the agreement.** The user and the university.
4. **The menu, the footer and the services catalogue** are code. Recommendation: they stay code, changed by the agent
   and reviewed, since every page shares them.
5. **The scoring table's points and threshold** are a first guess, to tune on real requests.
6. **The home page after the cutover:** what decides which articles appear there. Recommendation: newest per
   category, plus a pin.

## Risks

| Risk                                       | Mitigation                                                               |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| Agent PRs too poor to review cheaply       | Test rounds first; our docs and lint rules help                          |
| A box escapes or reaches production        | The sandbox (studio.md → The Rules); the supervisor the only Docker user |
| Malicious instructions on a reference page | No secrets in the box, no private addresses, the tripwire, PR review     |
| The agent library's API changes            | dsh pinned, kept behind our own small interface                          |
| Admin frustrated by waits                  | Keep the last preview visible; show steps; state review time up front    |
| An agent content write over a newer edit   | A document changed on the site since the copy is shown first             |
| A small direct commit breaks the site      | Our checks before the push; one commit per submit; a daily digest        |
| Disk fills with boxes                      | Prebuilt image, idle stop, deletion after a day, disk caps               |
