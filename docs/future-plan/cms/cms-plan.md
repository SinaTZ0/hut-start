# CMS Plan

Status, 2026-11-14: editing on the page, the article editor (with the hero's carousel) and the form builder are
built, committed and not pushed, and so is page metadata (`/admin/pages`, [pages.md](../../frontend/pages.md#what-the-admin-chooses)).
Next is the template port ([../template-port.md](../template-port.md)), then what's left of the Small CMS (Part 1). The studio (Part 3) comes last, built from the working prototype in
`../sdk-page-builder` (The Prototype).

## Goal

Let the university's one admin run the site without a developer for daily work, and create or change pages by talking
to an agent, with us reviewing any code change that's more than small before it goes live.

## The Three Parts

| Part            | What it's for                                                           | Goes live                                                      |
| --------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------- |
| **Small CMS**   | Articles, the hero, forms; later the calendar and phone book            | Immediately                                                    |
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
  (the ones built earlier were removed), and the agent must make small additions ("add a link to /contact") quick.
- **Metadata has its own admin page, built before Create/Edit** ([pages.md](../../frontend/pages.md#what-the-admin-chooses)). It's
  never edited on the page.

### Dropped Ideas

Don't reintroduce these without a new reason:

- Drag-and-drop builder and fixed block catalog
- Locked or linked templates
- AI pages stored in the database (`.tmp-claude/cms-agent/` has that prototype, kept for reference only)
- Linking the phone book to department members
- A side panel listing a page's editable parts, Update mode's first design: editing on the page itself won
- Revisions and change history of page content (the user, 2026-11-14). The agent keeps a copy before its own writes

## Part 1: Small CMS

Built: the articles the home page shows (news, notices, achievements, courses, incubator stories) with drafts, preview,
scheduling and English ([article-editor.md](../../frontend/article-editor.md)), the hero's carousel (`/admin/hero`), and
the form builder ([form-builder.md](../../frontend/form-builder.md)). Still to build:

- **Calendar manager:** the semester, its dates and rules move from `src/lib/university/semester.ts` to tables, with a
  way to start a new term.
- **Phone book manager:** write procedures and a UI for `directory_unit` and `directory_entry`, kept apart from
  department members.
- **Submissions inbox:** `/feedback` and `/consultation` store what's sent, but nothing reads it (Open Question 6).
- **The cutover:** the crawler is removed, after the photos and files hotlinked from the old site are copied, and the home
  page needs a rule for which articles it shows (Open Question 5).

## Part 2: Edit Mode

Built. It differs from the first design: no side panel, the admin clicks a value on the real page and types or picks
in place. Every page in the registry keeps its text in its own document, edit mode only fixes what's there, and
metadata isn't edited on the page. The guide is [page-content.md](../../frontend/page-content.md).

## Part 3: Create/Edit

### The Prototype

`../sdk-page-builder` (the project next to this one) is a working studio, built as this part's prototype: chat beside
a live preview, one Docker box per chat holding the page project and the agent, the DeepSeek Harness (`dsh`) driven
through its TypeScript SDK, a gateway that adds the model key on the way out so it never enters a box, a commit per
turn, and a `look` skill that screenshots the page. Its `docs/plan.md` marks what was a shortcut for a local prototype
(**prototype only**: no auth, SQLite, internet in the boxes) and its `docs/progress.md` what was tried and measured.

Start the studio from it rather than from this plan's first design. Where the two differ, the prototype has been run
and this plan hasn't: it previews with the box's Vite dev server instead of a build per turn, and its agent is `dsh`
rather than Pi Durable. Checking the server's access and DeepSeek's work on this repo (Build Order) are the first
steps of building it, not separate ones before.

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

**Superseded by the prototype,** which uses the DeepSeek Harness through `@deepseek-ai/dsh-sdk-client` and dropped Pi
Durable (The Prototype). The first recommendation, kept for its reasons:

**Pi Durable, with the exact version pinned.**

- It has read, write, edit and bash tools and a built-in DeepSeek provider.
- It stores runs in SQLite, which fits one long-lived container. Its limits (one process owning storage, no Postgres) only
  mattered when it would have run inside the production app.
- It's experimental and its API changes between releases, hence the pin.
- The chat panel needs a small custom connection, because it doesn't speak `useChat`'s AG-UI protocol out of the box.

TanStack AI's core is stable and was the better fit for the dropped database-page idea, but this plan needs a coding
agent rather than a few narrow tools.

## Repo and Server Changes

- `CLAUDE.md` forbids branches, so it needs an exception for agent branches.
- `main` needs a ruleset: a PR for everyone except the agent's own account, which may push its small commits. It can't
  merge or approve a PR.
- Server: 16 GB, 8 cores.
- Caddy needs the preview domain.
- A direct agent commit runs `deploy/deploy.sh update` (about 4 minutes); a merged PR is deployed by hand, as now. Seed
  or data changes still need a deploy step (`deploy/steps/`).
- The database backups need to run before anything risky, as `update` already does.

## Build Order

1. **Admin login and admin area.** Done.
2. **Edit mode.** Done, on every page.
3. **Page metadata management.** Done (`/admin/pages`, [pages.md](../../frontend/pages.md#what-the-admin-chooses)).
4. **Small CMS:** articles (with general pictures), the hero and forms done; the calendar, the phone book and the
   inbox next (Part 1), after the template port ([../template-port.md](../template-port.md)).
5. **The studio, last** (the user, 2026-11-14), starting from the prototype (The Prototype):
   1. Check access: can the server reach DeepSeek and OpenAI, and push to GitHub (Reference)?
   2. Test DeepSeek on this repo: one real page task in a box. Is the result worth our review time?
   3. Supervisor and sandbox.
   4. The studio page, with the page builder and agentic editing's button beside Edit.
6. **The agents' instructions,** for each tool: the prompts, the tools each may use and their limits. Written only
   once a first version runs and we've seen its results, its cost and the resources it uses (the user, 2026-11-14).
   Until then the agents run on the first list under What the Agent Can Do.

`it.hut.ac.ir` has no page here on purpose: it's kept for showing the page builder to people, built live as its first
demo (the user, 2026-11-14). The admin manual (`admin-manual-guideline/`) is the very last step, once every feature
is done.

## Open Questions

1. Can the server reach DeepSeek, OpenAI and GitHub? OpenAI doesn't list Iran as a supported country and the server is
   already behind upstream filtering, so expect a proxy or gateway.
2. Is DeepSeek's code good enough on this repo? The prototype says yes on a small page project; this repo is larger.
3. Pi Durable: dropped for the DeepSeek Harness in the prototype. Confirm when building.
4. What does "workspace" mean? Asked earlier and never settled. The per-request clones may already cover it.
5. Home page placement: what decides which articles appear there after the crawler goes? Until the cutover, written
   articles are mixed in by date. Recommendation after it: newest per category, plus a pin.
6. Feedback and consultation submissions are stored, but nothing can read them. Who reads them, and where?
7. What's the review time in the agreement?
8. The menu, the footer and the services catalogue are code. Do they stay code, changed by the agent, or move to the
   store? Recommendation: stay code; they're shared by every page, so a change deserves review.
9. The scoring table's points and threshold (Decisions) are a first guess, to tune on real requests.
10. The agents' instructions (Build Order 6): what each tool's prompt says, how agentic editing decides a request
    needs code, and how much of the docs each reads. Decided after the first working version, not before.

## Risks

| Risk                                        | Mitigation                                                            |
| ------------------------------------------- | --------------------------------------------------------------------- |
| Agent PRs too poor to review cheaply        | Test first; our docs and lint rules help                              |
| Clone escapes or reaches production         | Sandbox settings; supervisor as the only Docker user                  |
| Malicious instructions on a reference page  | No secrets in the clone, limited internet, PR review                  |
| Agent library API changes                   | Pin the version; keep it behind our own small interface               |
| Admin frustrated by waits                   | Keep the last preview visible; show steps; state review time up front |
| Agent content write over a newer admin edit | Written at submit onto the live document; a copy kept for undo        |
| A small direct commit breaks the site       | Our checks before the push; one commit per submit; a daily digest     |
| Disk fills with clones                      | Prebuilt image, idle cleanup, disk caps                               |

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
