# UI SDK Trial

A small, separate workspace that rebuilds the home page and the two public forms (`/feedback`, `/consultation`) on
[UI SDK](https://ui-sdk.dev) (Vercel Labs), to see what its core idea gives an agent on our pages and what it costs us.
First written on 2026-11-19 as a like-for-like port; refocused the same day on the user's word that the UI needn't be
one-to-one and may be improved, so the trial judges the idea rather than a pixel match.

## Why

UI SDK is a library of headless components whose behaviours are declared: each is a `definePrimitive` with its state,
its api methods, its parts and keys, and an `agent` key naming what an agent may call. Its **Agent Bridge** reads those
declarations: `snapshot()` lists the page's components with their state and actions, `query()` finds one by text, and
`act()` runs steps by label through the component's own api (with `allow`, `data-agent-secret`, `data-agent-confirm`,
`subscribe` to watch changes, and WebMCP `registerTools` for a browser's own agent). Vercel's benchmark had an agent fill
a settings form in 7 tool calls instead of 17 with browser tools. Our components are shadcn's on Base UI, and the
studio's agent wrote 14 browser scripts in two requests, one of them to open a menu
(`docs/future-plan/cms/studio-agent-tools.md`).

The bridge sees **only** components built with `definePrimitive`: plain links, cards and buttons are invisible to it.
So the question isn't whether UI SDK can look like our site (our look lives in our tokens and style maps); it's how
much of a page an agent can reach through it, what it takes to make our own parts reachable, and whether that beats an
agent clicking through the accessibility tree. The trial answers:

1. On our three pages, can an agent do real tasks through the bridge, in fewer steps and tokens than with browser tools?
   Measured with **DeepSeek Flash**, the studio's own model, so the numbers say what it would mean for our agent.
2. What can't the bridge see, and what does an own primitive cost to fix that (the captcha, the menu's links)?
3. Does it hold up in Persian: right-to-left keys and placement, focus, screen-reader labels?
4. Could it render on the server, which TanStack Start does for every page?
5. What does it cost: bundle size, code per component, gaps where UI SDK has no equivalent?

## Rules

- **The workspace is its own folder, never the project.** `/home/sina/nodeProject/hut-project/hut-ui-sdk`, its own `git
init`, no remote, never pushed. `hut-start` is only read from (and its dev server called for fixtures and as the
  baseline); nothing in it changes. **Why:** the user wants it small and separate, and the project's rules forbid
  branches and worktrees.
- **Bring only what the three pages need.** Copy the files they import, and stub the rest at the boundary (the API, the
  captcha, edit mode, sign-out, error reporting). No studio, admin, database, auth, server or jobs. **Why:** the point
  is the idea; every extra file is something to keep working that teaches nothing.
- **Use UI SDK's way, not a Base UI-shaped wrapper.** Primitives are rebuilt on UI SDK's React components with our
  tokens and style maps where they fit, but their API may follow UI SDK's, and pages may change to fit or be improved
  (service search as a Combobox, the phone menu as a Drawer). **Why:** a wrapper that keeps Base UI's API hides what UI
  SDK offers and is the most work; the user asked for the idea, not a drop-in swap.
- **The look stays ours, judged by eye.** Same tokens, fonts and right-to-left layout. The report shows screenshots
  beside the real app's and names each difference as intended or a regression; no pixel gates. **Why:** a trial that
  looks foreign can't be judged as a future for the site, but a pixel match answers nothing about agents.
- **No baseline build.** The baseline is the real app on port 3419: its screenshots, and the same agent tasks run on it
  with browser tools. **Why:** two builds side by side was for a like-for-like migration decision, which this no longer
  is.
- **Behaviour gates stay** (Gates, below). **Why:** right-to-left and server rendering are the risks for a Persian,
  server-rendered site, and UI SDK's docs say little about either.
- **Stop and report when a gate fails.** A gate that fails and can't be fixed in the component's own file ends that
  component's trial: it stays on Base UI and the report says why. Never patch around it in a page. **Why:** the
  maintainer's rule (CLAUDE.md → Working Agreement: build the simplest version, skip and report).
- **The model's key is read, never copied.** The agent runs read `DEEPSEEK_API_KEY` from
  `hut-start/tools/agent-supervisor/.env` at run time and call DeepSeek's Anthropic-compatible endpoint
  (`https://api.deepseek.com/anthropic`, as the studio's gateway does). A few dollars in all; stop and report if it
  goes past that. **Why:** the key belongs to the studio, and the trial must not leak or spend it.
- **Success is checked, not claimed.** An agent run passes only if the stub received the right submission or the
  browser reached the right URL. **Why:** a model's "done" is the claim the trial is testing.
- **Persian first.** Every check and agent task runs on the Persian page first; English (`/en`) only if there's time.
  **Why:** the site is Persian first, and RTL is the risk UI SDK's docs don't cover.
- **The project's working agreement still holds:** commit each finished, checked step in the workspace's own git;
  start servers on free ports (never 3000; 3419 is this app's), stop only what you started, by PID; leave nothing
  running at the end of a turn; the report is a local HTML file. Never push or deploy anything.

## References

| Reference                                                                                   | What it's for                                                                                        |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| This plan                                                                                   | The scope, rules, steps and gates.                                                                   |
| `docs/future-plan/cms/studio-agent-tools.md`                                                | Why this came up: how the studio's agent works and where it struggled.                               |
| `docs/frontend/components.md`, `docs/frontend/app-identity.md`                              | Our style maps and look, so the rebuilt components keep them.                                        |
| `docs/frontend/i18n.md`                                                                     | Paraglide, the `/en` prefix, logical classes (`ms-`, `start-`).                                      |
| `src/components/primitive/<name>/`, `src/components/ui/`                                    | Today's components and shadcn's originals, for what each part is meant to do.                        |
| `src/routes.ts`, `src/router.tsx`, `src/routes/__root.tsx`, `src/orpc/client.ts`            | Routes, router, locale rewrite and the API client the workspace replaces with small versions.        |
| `vite.config.ts`, `project.inlang/`, `src/styles.css`, `tsconfig.json`                      | Build, messages, styles and the `#/` alias to copy.                                                  |
| `node_modules/@ui-sdk/core` (`llms.txt`, `core.md`, `rendering.md`, `skills/`)              | UI SDK's docs at the installed version; read these before the website.                               |
| [ui-sdk.dev/docs](https://ui-sdk.dev/docs), its Forms and Server Rendering guides           | Define, render and style a primitive; compose behaviours; forms; SSR.                                |
| [ui-sdk.dev/docs/agents](https://ui-sdk.dev/docs/agents) and "Connect an Agent" → Reference | The bridge: `createAgent`, `snapshot`, `query`, `act`, `subscribe`, `allow`, `data-agent-*`, WebMCP. |
| [github.com/vercel-labs/ui](https://github.com/vercel-labs/ui), `benchmarks/agent/`         | Source, issues (RTL #542, SSR #691) and the benchmark's method.                                      |

## Scope

### Pages

- **`/` (home):** `src/routes/home/` inside the site layout (`src/routes/site_layout/`), with the header
  (`src/components/shared/site-header/*`: main menu, account menu, service search, phone tab bar and sheet) and footer.
- **`/feedback`** and **`/consultation`:** each route, its `components/*-form.tsx` and `schema.ts`, with
  `src/components/shared/form-page/`, `submission-receipt/`, `form-alert/`. Text fields, a select, a radio group, a
  captcha, a send button and a receipt; react-hook-form with zod.

### Components

| Ours today                                    | UI SDK                                           | Used by                    |
| --------------------------------------------- | ------------------------------------------------ | -------------------------- |
| `button`, `input`, `textarea`, `label`        | Button, Input, Textarea, Label                   | forms, everywhere          |
| `field`                                       | Field (validation errors)                        | forms                      |
| `radio-group`, `select`                       | Radio, Select                                    | forms                      |
| captcha (`altcha-widget`)                     | an own primitive                                 | forms                      |
| `navigation-menu`                             | Navigation Menu                                  | header (main menu)         |
| main menu's links                             | an own primitive, if the bridge can't reach them | header                     |
| `dropdown-menu`                               | Menu                                             | header (account, language) |
| `sheet`                                       | Drawer                                           | header (phone menu)        |
| service search (`input` + list)               | Combobox                                         | header                     |
| `tabs`, `collapsible`, `accordion`, `popover` | Tabs, Collapsible, Accordion, Popover            | home, footer               |
| `carousel`                                    | Carousel                                         | home hero (last, optional) |

Everything else (`badge`, `card`, `item`, `breadcrumb`, `alert`, `spinner`, `separator`) stays as it is.

## Steps

Commit in the workspace after each step that passes its checks.

1. **Set up.** `git init`; `package.json` with hut-start's versions plus `@ui-sdk/react`, `@ui-sdk/core`,
   `playwright-core` and `@anthropic-ai/sdk`; install; add the `ui-sdk` skill; read UI SDK's docs from `node_modules`.
2. **Copy and stub, running.** Find the import closure by bundling the three routes with esbuild `--metafile` (`#/` →
   hut-start's `src`); copy those files; write the stubs (each a Vite alias on the same import path), a client-only
   `main.tsx` that calls `createAgent()` before the first render and puts it on `window` in dev, `routes.ts` and a small
   `__root.tsx`. Capture the API answers from 3419 into `public/fixtures/` (ask the user to start the app if it isn't
   running). Primitives start as copies of today's so the pages render. **Check:** `tsc` clean, the pages render, the
   forms send to the stub.
3. **Forms on UI SDK.** Button, Input, Textarea, Label, Field, Radio, Select, and the captcha as an own primitive (state
   `pending` or `solved`, so an agent can see whether to wait). Phone and email `data-agent-secret`, send
   `data-agent-confirm`. Gates.
4. **Header and home on UI SDK.** Navigation Menu, Menu, Drawer, Combobox, Tabs, Collapsible, Accordion, Popover. Take
   a first `snapshot()` of home and list what the bridge can't see; if the main menu's links are among it, try an own
   primitive (its items, and a `go` action through the router) so "go to page X" is one `act`. Gates.
5. **The agent runs** (`scripts/agent-run.mjs`). Playwright opens the page and one DeepSeek Flash loop gets one of two
   tool sets: **bridge** (UI SDK's `agentTools` routed to the page's bridge, `allow` answering confirms) or **browser**
   (an accessibility snapshot with refs, click, fill, select, press: the shape of Playwright MCP), the latter against
   both the real app on 3419 and the workspace. Tasks: fill and send the consultation form; send a feedback complaint;
   from home, open the main menu and go to a named page; switch to English; find a service with the search. Three runs
   each; record success, tool calls, tokens, time and the transcript. Also try `subscribe` and `registerTools`.
6. **Costs.** `vite build`; JS gzip per page; UI SDK's chunk against a bundle of the Base UI parts these pages used;
   lines per component before and after.
7. **Report.** `report/index.html`, standalone (below).

## Gates

Every component in steps 3 and 4 passes these, in Persian, before its commit.

- **Right-to-left:** arrow keys go the way the reader reads (Right is "previous" in tabs and radio groups), popups and
  menus open on the correct side and stay inside the window, the select's list aligns to the start edge.
- **Keyboard and focus:** Tab order, Enter and Space, Escape closes and returns focus, Home and End, typeahead in menus
  and the select.
- **Screen readers:** what axe reports is no worse than the same page on 3419.
- **Server rendering:** `renderToString` of the component in its default and open states runs in Node without touching
  `window` or `document`, with no ids that differ between runs. (A smoke test only: a full one needs TanStack Start.)
- **Its page still works:** the form sends and shows its receipt; the menu's links navigate.

## The Report

- The answer first: where the bridge helps on these pages, and where it can't see.
- The agent runs: per task, bridge against browser tools (success, calls, tokens, time), with the transcripts.
- Per component: moved, moved with a change, or stayed on Base UI, and why; what each own primitive took.
- Screenshots beside the real app's, desktop and phone, light and dark, each difference named.
- Right-to-left, keyboard, axe and server-rendering results; bundle and code size.
- For the real site: where the bridge would pay (visitors' own agents on the public forms through WebMCP, the studio's
  `look` opening menus, the admin's forms), what a move would touch (primitives, stories, `shadcn/*` lint rules, the
  studio's `look`), and a recommendation: move, move some, or don't.
