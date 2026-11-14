# CMS Plan

Status: phase one is built, not pushed: editing on the page ([phase-one/part-one.md](./phase-one/part-one.md),
[phase-one/part-two.md](./phase-one/part-two.md)) and the article editor
([phase-one/part-three.md](./phase-one/part-three.md)). Phase two, the form builder, is planned in
[phase-two/form-builder.md](./phase-two/form-builder.md). Create/Edit isn't started. Last updated 2026-11-06.
Feature details and the per-page breakdown are in [features-and-pages.md](./features-and-pages.md).

Since then (2026-11-14): every page keeps its text in one content store and is edited in place
([../flat-pages/plan.md](../flat-pages/plan.md)), and page metadata gets its own admin page before Create/Edit starts
([../metadata/plan.md](../metadata/plan.md)).

## Goal

Let the university's one admin run the site without a developer for daily work, and create new pages by talking to an
agent, with us reviewing that code before it goes live.

## The Three Parts

| Part            | What it's for                             | Who publishes    | Time to live             |
| --------------- | ----------------------------------------- | ---------------- | ------------------------ |
| **Small CMS**   | News, notices, calendar, phone book, blog | Admin            | Immediately              |
| **Update mode** | Changing content on existing pages        | Admin            | Immediately              |
| **Create/Edit** | New pages and design or code changes      | Us, after review | When we merge and deploy |

Rule of thumb: if it changes data, it's the CMS or Update mode. If it changes code, it's Create/Edit.

## Decisions

- **One admin.** No per-department accounts or permissions.
- **Content is public**, so it can be sent to AI providers. Private tables never can (see Sandbox).
- **The agent writes real code in a clone of the repo**, and for a page that's already stored, its content too. It can
  do anything in the clone. A new page is always code; its text starts as the page's `initial`.
- **The agent edits existing pages as well as building new ones** (the user, 2026-11-14). Anything edit mode can't do
  (a row added or taken off, a new section, a different layout) is an agent request.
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
- **Existing pages stay as code.** Their content moves to the database where needed, not the pages themselves.
- **In-place editing fixes what's there; the agent changes a page's shape** (the user, 2026-11-14). An admin edits any
  text, link, number, photo or file a page already shows, to correct a mistake or bring it up to date. A new row, a
  removed row, a new section or a different layout is a Create/Edit request. Edit mode has no add or remove controls
  (the ones built earlier were removed), and the agent must make small additions ("add a link to /contact") quick.
- **Metadata has its own admin page, built before Create/Edit** ([../metadata/plan.md](../metadata/plan.md)). It's
  never edited on the page.

### Dropped Ideas

Don't reintroduce these without a new reason:

- Drag-and-drop builder and fixed block catalog
- Locked or linked templates
- AI pages stored in the database (`.tmp-claude/cms-agent/` has that prototype, kept for reference only)
- Linking the phone book to department members

## Part 1: Small CMS

Forms in an admin area, for content that changes often.

- `feed_article` and `feed_placement` are already what an editor will write to (`docs/backend/home-feed.md`), and
  article bodies are already Tiptap JSON. So news and notices mostly need write procedures, an editor and a rich-text UI.
- `directory_unit` and `directory_entry` exist and only need write procedures and a UI.
- The calendar lives in code (`SEMESTER`, `CALENDAR_RULES` in `src/lib/university/semester.ts`) and has to move to tables.
- The blog doesn't exist yet: no table, no route.
- At cutover, the crawler is removed. Images and files hotlinked from the old site have to be copied first.

## Part 2: Update Mode

The admin opens a page in Update mode and sees a side panel listing everything that can change, next to the real page
showing the edits before they're saved.

```text
┌ Update: Electrical Engineering ──┐┌───────────────────────────┐
│ ▸ Intro: name, lede, quote, text ││                           │
│ ▸ Student count: 500             ││                           │
│ ▾ Faculty (16)            [+ Add]││      The real page,       │
│   ≡ Dr. Babaei Touski (Head) ✎ 🗑 ││      showing the edits    │
│   ≡ Dr. Delavari             ✎ 🗑 ││      before they're saved │
│ ▸ Labs (9)               [+ Add] ││                           │
│ ▸ Documents              [+ Add] ││                           │
│ [Cancel]        [Save 2 changes] ││                           │
└──────────────────────────────────┘└───────────────────────────┘
```

### Content Types

Each page declares a schema of its editable sections, and the panel and page markings are generated from it.

| Type         | Allowed                    | Example                     | Marking on the page                    |
| ------------ | -------------------------- | --------------------------- | -------------------------------------- |
| **Required** | Edit only                  | «مهندسی برق»                | Dashed outline, pencil                 |
| **Optional** | Edit or clear              | Quote, student count        | Dashed outline, pencil and clear       |
| **List**     | Add, remove, edit, reorder | Faculty, labs               | Outline with `+ Add`, ✎ 🗑 on each item |
| **Computed** | Nothing                    | 9 labs, rank-tab counts     | Lock icon, opens the source list       |
| **Fixed**    | Nothing                    | «اعضای هیئت علمی», drawings | None; changed through Create/Edit      |

- Hovering a panel section highlights it on the page and scrolls to it. Clicking on the page opens it in the panel.
- Each type has its own icon as well as a color, so color is never the only cue.
- Computed values explain themselves: «Counted automatically from Labs».

### Moving Content to the Database

Departments, offices and the document library are already in tables. These are still in code:

- Menu, footer, related sites, social links, contact details (`navigation.ts`)
- Services (`services.ts`) and payments (`payments.ts`)
- Home stats and research units (`routes/home/content.ts`), first steps (`routes/new-students/content.ts`)
- Long text in Paraglide messages. There are 868 Persian messages and 113 are 60+ characters. Those 113 are a starting
  point, since most UI labels should stay as messages.

## Part 3: Create/Edit

### The Page

`/studio`, admin only. The wrapper runs in the production app and only the iframe comes from the clone. If the agent
breaks its build, the chat still works and the admin can ask it to fix the problem.

```text
┌────────────────────────────────────────────────────────────────────┐
│ ‹ Requests    Computer Engineering page    ● Working…  [Send review]│
├──────────────────────┬─────────────────────────────────────────────┤
│ CHAT                 │ /departments/ce  ↻   Phone|Desktop  fa|en  ☀|☾│
│                      │ ┌─────────────────────────────────────────┐ │
│ You: like this page, │ │                                         │ │
│ with this data…      │ │       The real page from the clone      │ │
│                      │ │       (iframe, replaced after a build)  │ │
│ Agent: Page created. │ │                                         │ │
│ ▸ Changes  ↶ Undo    │ │                                         │ │
│ ✓ Checks passed      │ │                                         │ │
│ [Ask for a change…📎]│ └─────────────────────────────────────────┘ │
└──────────────────────┴─────────────────────────────────────────────┘
```

### The Flow

1. **Start:** the supervisor creates a container from a prebuilt image with `node_modules`, clones `main` and builds.
2. **Each prompt:** the last working preview stays visible under a spinner showing the steps (Writing page → Checking →
   Building). The agent works, then checks and the build run, and the preview swaps in.
3. **After each turn:** the supervisor commits and pushes to the request's branch. Undo goes back one commit.
4. **Build fails:** errors go back to the agent for a limited number of retries. If it still fails, the last good preview
   stays and the admin is told.
5. **Submit:** lint, typecheck and build run, phone and desktop screenshots are saved, and the change goes one of
   the three ways under Decisions (content only, a commit to `main`, or a PR). Then the clone is deleted.
6. **In review → Live:** the request shows its status. Reopen rebuilds the preview from the branch.
7. **Cleanup:** an idle clone is deleted after a set time, such as 24 hours. Its branch stays.

Building each time instead of running a dev server is simpler, and the preview matches production. The cost is a wait
on every change. The last timed build took about 135 s while swapping on the old 1.6 GiB server; 8 cores and 16 GB should
beat that, but it's unmeasured.

### What the Agent Can Do

- Read, write and edit files and use the shell in the clone
- `read_page(url)`: read a reference page. Its content is untrusted and private addresses are blocked
- `generate_image(prompt)`: GPT images, saved to `public/images` on the branch so they get reviewed in the PR

Agent rules, added to its context:

- Follow `CLAUDE.md` and the docs flows.
- Every new page declares its Update mode sections, so fixing a typo never needs a PR.
- Warn when a change touches shared code, such as a primitive, because it affects other pages.
- Say what changed in plain language. The admin doesn't read code.
- Rebase on `main` before review and fix conflicts. Waiting PRs will often touch `routes.ts` and the message files.

### Go Supervisor

A small Go service (`tools/agent-supervisor/`, like `tools/error-viewer/`). Docker socket access is effectively root on
the host, so the app can't have it.

- Only creates, deletes and reports on containers from one fixed image
- The app calls it through a narrow authenticated API
- Holds the GitHub token and does the pushing, so the agent never sees it
- Enforces the idle timeout and removes orphaned clones after a crash

### Sandbox

PR review protects production, not the clone. The preview runs AI code before anyone reviews it, and the agent has a
shell and reads outside web pages. So each container gets:

- **No access to production:** no Docker socket, `.env` or production volumes, and not on the production Docker network
- **Limited internet:** a Docker `internal` network plus a small proxy allowing only the AI APIs and the npm mirror
- **Limited privileges:** non-root, `cap_drop: ALL`, `no-new-privileges`
- **Resource caps:** CPU, memory, processes and disk, so a build can't slow the live site. For example 4 cores and 6 GB
- **Its own throwaway Postgres** with public content only, never `user`, `session`, `account`, `verification`,
  `feedback_message` or `consultation_request`
- **The home feed crawler switched off**

The preview gets its own domain (`preview.new.hut.ac.ir`), behind admin login, so AI code there can't act with the
admin's session. gVisor is an optional later hardening step, untested on this server.

Clones are about 1 GB if each one installs its own `node_modules` (923 MB), and that server has filled its disk once, which
is why the image is prebuilt.

### Agent Library

**Recommendation, not yet confirmed: Pi Durable, with the exact version pinned.**

- It has read, write, edit and bash tools and a built-in DeepSeek provider.
- It stores runs in SQLite, which fits one long-lived container. Its limits (one process owning storage, no Postgres) only
  mattered when it would have run inside the production app.
- It's experimental and its API changes between releases, hence the pin.
- The chat panel needs a small custom connection, because it doesn't speak `useChat`'s AG-UI protocol out of the box.

TanStack AI's core is stable and was the better fit for the dropped database-page idea, but this plan needs a coding
agent rather than a few narrow tools.

## Repo and Server Changes

- `CLAUDE.md` forbids branches, so it needs an exception for agent branches.
- `main` needs branch protection, so the agent's token can't merge.
- Server: 16 GB, 8 cores.
- Caddy needs the preview domain.
- Deploys stay manual. Seed or data changes in a PR still need a deploy step (`deploy/steps/`).
- The database backups need to run before anything risky, as `update` already does.

## Build Order

1. **Check access:** can the server reach DeepSeek and OpenAI, and push to GitHub?
2. **Test DeepSeek:** give it one real page task on a throwaway clone. Is the result worth our review time?
3. **Admin login and admin area**
4. **Small CMS**, needed for the cutover anyway
5. **Update mode:** start with departments, then offices, then content that's still in code
6. **Page metadata management** ([../metadata/plan.md](../metadata/plan.md)), after the flat pages and before the agent
7. **Supervisor and sandbox**
8. **Studio page**

Steps 1 and 2 are cheap and can change the plan, so they come first.

## Open Questions

1. Can the server reach DeepSeek, OpenAI and GitHub? OpenAI doesn't list Iran as a supported country and the server is
   already behind upstream filtering, so expect a proxy or gateway.
2. Is DeepSeek's code good enough on this repo?
3. Pi Durable: confirm the recommendation?
4. What does "workspace" mean? Asked earlier and never settled. The per-request clones may already cover it.
5. Blog: its own table and URLs, or a new kind of `feed_article`? Recommendation: a new kind, since editor, archive and
   article page already exist. **Settled in part three: no blog for now.**
6. Home page placement: what decides which articles appear there after the crawler goes? Recommendation: newest per
   category, plus a pin. **Part three mixes written articles in by date until the cutover; after it, still open.**
7. Feedback and consultation submissions are stored, but nothing can read them. Who reads them, and where? See
   features-and-pages.md.
8. What's the review time in the agreement?

## Risks

| Risk                                       | Mitigation                                                            |
| ------------------------------------------ | --------------------------------------------------------------------- |
| Agent PRs too poor to review cheaply       | Test first; our docs and lint rules help                              |
| Clone escapes or reaches production        | Sandbox settings; supervisor as the only Docker user                  |
| Malicious instructions on a reference page | No secrets in the clone, limited internet, PR review                  |
| Pi Durable API changes                     | Pin the version; keep it behind our own small interface               |
| Admin frustrated by waits                  | Keep the last preview visible; show steps; state review time up front |
| Admin edit in production vs seed in a PR   | Seeds only add what's missing; never overwrite admin content          |
| Disk fills with clones                     | Prebuilt image, idle cleanup, disk caps                               |

## Reference

Server access check, run on the server. `401` means the API is reachable. Also try `git ls-remote` on the repo with a token
that can push.

```sh
curl -sS -m 15 -o /dev/null -w "%{http_code}\n" https://api.deepseek.com/models
curl -sS -m 15 -o /dev/null -w "%{http_code}\n" https://api.openai.com/v1/models
```

Sources for the library choice, read 2026-11-03; both move fast, so recheck before building:

- [Pi Durable README](https://github.com/earendil-works/pi/tree/main/packages/durable) (1.5.0)
- [Cloudflare's Pi docs](https://developers.cloudflare.com/agents/harnesses/pi/), which list its current limits
- [TanStack AI 1.0](https://tanstack.com/blog/tanstack-ai-1-0)
- [DeepSeek tool calls](https://api-docs.deepseek.com/guides/tool_calls/)
