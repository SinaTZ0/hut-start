# UI SDK Trial

A small, separate workspace that shows the home page and the two public forms (`/feedback`, `/consultation`) with our
components rebuilt on [UI SDK](https://ui-sdk.dev) (Vercel Labs) instead of Base UI, to see how it looks and behaves
before deciding anything for the real site. Written on 2026-11-19 to start in a new session.

## Why

UI SDK is a library of headless components whose behaviours (keyboard, focus, popups, selection, the accessibility
labels) are declared so an agent can work them: its **Agent Bridge** lists a page's controls, their state and the
actions each takes (`snapshot`, `query`, `act`), and Vercel's benchmark had an agent fill a settings form in 7 tool
calls instead of 17 with browser tools. Our site's components are shadcn's, on Base UI, and the studio's agent wrote 14
browser scripts in two requests, one of them to open a menu (`docs/future-plan/cms/studio-agent-tools.md`).

Moving every component would touch every page, admin tool, story and lint rule, on a library in beta. So first a trial,
small enough to throw away: three pages, only the components they need, outside the project. It answers:

1. Does it look the same? Our look lives in our style maps, so it should; anything that differs is a finding.
2. Does it behave as well in Persian: right-to-left keyboard and placement, focus, screen-reader labels?
3. Could it render on the server, which TanStack Start does for every page?
4. What does the Agent Bridge give an agent on these pages, compared with clicking through them?
5. What does it cost: bundle size, code per component, gaps where UI SDK has no equivalent?

## Rules

- **The workspace is its own folder, never the project.** `/home/sina/nodeProject/hut-project/hut-ui-sdk`, its own `git
init`, no remote, never pushed. `hut-start` is only read from (and its dev server called for fixtures); nothing in it
  changes. **Why:** the user wants it small and separate, and the project's rules forbid branches and worktrees.
- **Bring only what the three pages need.** Copy the files they import, and stub the rest at the boundary (the API, the
  captcha, edit mode, sign-out, error reporting). No studio, admin, database, auth, server or jobs. **Why:** the point
  is to see the components; every extra file is something to keep working that teaches nothing.
- **Copied files stay as they are, except the components under trial.** Routes, page components, shared components and
  styles are copied unchanged, so a difference on screen comes from the component swap and nothing else. The only edits
  outside `primitive/` are the stubs and the workspace's own root, router and entry. **Why:** a fair comparison.
- **Each component keeps its API.** Same exports, props, variants, `data-slot`s and `*.styles.ts` maps as today; only
  what's under it changes from Base UI to UI SDK. **Why:** pages mustn't change, which is also what a real move would
  need.
- **Both versions run in the workspace.** The original components are copied as they are, and one alias picks which set
  the build uses (`PRIMITIVES=base` or `sdk`). Two dev servers, same pages and data, side by side. **Why:** a like-for-
  like comparison, bundle size included; the real app (port 3419) is only the first check that the copy is right.
- **Stop and report when a gate fails.** A gate (Gates, below) that fails and can't be fixed in the component's own file
  ends that component's trial: it stays on Base UI and the report says why. Never patch around it in a page. **Why:**
  the maintainer's rule (CLAUDE.md → Working Agreement: build the simplest version, skip and report).
- **Persian first.** Every check runs in Persian (right-to-left) first; English (`/en`) only if there's time. **Why:**
  the site is Persian first, and RTL is the risk UI SDK's docs don't mention.
- **The project's working agreement still holds:** commit each finished, checked step in the workspace's own git;
  start servers on free ports (never 3000; 3419 is this app's), stop only what you started, by PID; leave nothing
  running at the end of a turn; the report is a local HTML file. Never push or deploy anything.

## References

Read before starting, each for its purpose.

| Reference                                                                                   | What it's for                                                                                                                  |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| This plan                                                                                   | The scope, rules, steps and gates.                                                                                             |
| `docs/future-plan/cms/studio-agent-tools.md`                                                | Why this came up: how the studio's agent works and where it struggled.                                                         |
| `docs/frontend/components.md`                                                               | How our primitives are built: style maps (`defineStyles`, `joinStyles`), `data-slot`s, variants. The refactor keeps all of it. |
| `docs/frontend/app-identity.md`                                                             | The look, so a screenshot difference can be judged.                                                                            |
| `docs/frontend/i18n.md`                                                                     | Paraglide, the `/en` prefix, logical classes (`ms-`, `start-`).                                                                |
| `src/components/primitive/<name>/`                                                          | The components to rebuild: `<name>.tsx`, `<name>.styles.ts`, `<name>.stories.tsx`.                                             |
| `src/components/ui/`                                                                        | shadcn's untouched originals, for what each part is meant to do.                                                               |
| `src/routes.ts`                                                                             | The route tree; the workspace declares the same layout and three routes.                                                       |
| `src/router.tsx`, `src/routes/__root.tsx`                                                   | How the router, query client and locale rewrite are set up; the workspace writes a small client-only version.                  |
| `src/orpc/client.ts`                                                                        | The API client the pages import; the workspace replaces it with a fixture client of the same shape.                            |
| `vite.config.ts`, `project.inlang/`, `src/styles.css`, `tsconfig.json`                      | Build, messages, styles and the `#/` alias to copy.                                                                            |
| [ui-sdk.dev/docs](https://ui-sdk.dev/docs)                                                  | Quick start, Define a Primitive, Render a Primitive, **Style a Component**, Compose Behaviors.                                 |
| [ui-sdk.dev/docs/components](https://ui-sdk.dev/docs/components)                            | The 55 components; each page's API, parts and keyboard behaviour.                                                              |
| [ui-sdk.dev/docs/agents](https://ui-sdk.dev/docs/agents) and its "Connect an Agent" pages   | The Agent Bridge: `createAgent`, `snapshot`, `query`, `act`, `allow`, `data-agent-*`, WebMCP.                                  |
| [github.com/vercel-labs/ui](https://github.com/vercel-labs/ui), `benchmarks/agent/`         | Source, issues (RTL, SSR) and the benchmark's task and method.                                                                 |
| The `ui-sdk` skill: `npx skills@latest add vercel-labs/ui --skill ui-sdk`, in the workspace | Teaches the session UI SDK's behaviours and how they fit; install it first.                                                    |

## Scope

### Pages

- **`/` (home):** `src/routes/home/` (`home.tsx`, `content.ts`, `icons.ts`, `components/*`), inside the site layout
  (`src/routes/site_layout/`), which brings the header (`src/components/shared/site-header/*`) and the footer. The
  header is the richest part: the main menu's panels, the account menu, service search, the phone tab bar and sheet.
- **`/feedback`** (suggestions and complaints) and **`/consultation`** (counselling appointment): each route and its
  `components/*-form.tsx`, `schema.ts`, with `src/components/shared/form-page/`, `submission-receipt/`, `form-alert/`.
  Each has text fields, a select, a radio group, a captcha, a send button and a receipt.

### Components Under Trial

| Ours (`src/components/primitive/`) | Today                            | UI SDK             | Used by                    |
| ---------------------------------- | -------------------------------- | ------------------ | -------------------------- |
| `tabs`                             | `@base-ui/react/tabs`            | Tabs               | home                       |
| `collapsible`                      | `@base-ui/react/collapsible`     | Collapsible        | home                       |
| `accordion`                        | `@base-ui/react/accordion`       | Accordion          | footer (phone)             |
| `popover`                          | `@base-ui/react/popover`         | Popover            | header                     |
| `dropdown-menu`                    | `@base-ui/react/menu`            | Menu               | header (account, language) |
| `sheet`                            | `@base-ui/react/dialog`          | Drawer (or Dialog) | header (phone menu)        |
| `navigation-menu`                  | `@base-ui/react/navigation-menu` | Navigation Menu    | header (main menu)         |
| `input`                            | `@base-ui/react/input`           | Input              | forms, service search      |
| `textarea`                         | plain `<textarea>`               | Textarea           | forms                      |
| `label`                            | plain `<label>`                  | Label              | forms                      |
| `field`                            | our own layout parts             | Field              | forms                      |
| `radio-group`                      | `@base-ui/react/radio-group`     | Radio              | forms                      |
| `select`                           | `@base-ui/react/select`          | Select             | forms                      |
| `button`                           | `@base-ui/react/button`          | Button             | everywhere                 |
| `carousel`                         | `embla-carousel-react`           | Carousel           | home hero (last, optional) |

**Stay as they are:** `badge`, `card`, `item`, `breadcrumb` (Base UI only for its `render` prop: `useRender`,
`mergeProps`), `alert`, `spinner`, `separator`, and `toast` (only edit mode uses it, which is stubbed). They keep
`@base-ui/react` installed; the report says whether UI SDK has a `render` helper that could replace it.

## The Workspace

```text
hut-ui-sdk/
  package.json            # versions copied from hut-start's package.json
  vite.config.ts          # React, Tailwind 4, TanStack Router plugin (virtual routes), Paraglide; `#/` alias;
                          #   `#/components/primitive` → src/primitive-base or src/primitive-sdk by PRIMITIVES
  tsconfig.json
  project.inlang/         # copied; messages from messages/fa.json and en.json (copied whole)
  messages/
  public/images/ ...      # only the images the three pages use; fixtures/ (the captured API answers)
  src/
    main.tsx              # client-only entry: QueryClient, router, and (sdk build) createAgent() before render
    routes.ts             # rootRoute(__root) → layout(site_layout) → index(home), /feedback, /consultation
    routes/__root.tsx     # the workspace's own: no Start shell, just <Outlet />, theme class, dir="rtl"
    routes/...            # copied unchanged: home, feedback, consultation, site_layout
    primitive-base/       # our components today, copied unchanged (the baseline)
    primitive-sdk/        # the same components on UI SDK (the trial)
    components/shared/... # copied unchanged, except the stubbed ones
    stubs/                # orpc client, captcha, editable, sign-out, error reporting
    styles.css            # copied unchanged
  scripts/
    capture-fixtures.mjs  # reads the API answers from hut-start's dev server once
    shots.mjs             # screenshots of both builds (and the real app) at fixed states
    checks.mjs            # keyboard, RTL, axe, renderToString per component
    bridge-demo.mjs       # the Agent Bridge on the forms and the menu
  report/index.html       # the result
```

### Stubs

Each replaces a module by the same import path (a Vite alias), so the copied files don't change.

- **`#/orpc/client`:** the same `client` and `orpc` exports, built with `createORPCClient(new RPCLink({ url, fetch }))`
  where `fetch` answers from `public/fixtures/<procedure>.json` (the raw `/rpc` response, so dates and other types come
  back through oRPC's own serializer). `feedback.submit` and `consultation.submit` answer with a made-up receipt after
  a short delay, shaped by their contracts (`src/orpc/feedback/`, `src/orpc/consultation/`). Type it against a small
  contract of just the procedures used, not `#/orpc/contract`, which would pull in every feature.
- **`#/hooks/use-captcha-check`:** always solved; the `<altcha-widget>` isn't loaded.
- **`#/components/shared/editable/*`:** pass-through: `Editable` renders its value, `EditablePage` its children,
  `useEditing()` is `false`. Edit mode is out of scope.
- **`#/hooks/use-sign-out`, `#/lib/error-reporting.browser`:** no-ops.

Anything else the import closure pulls in that needs the server (`*.server.ts`, `@tanstack/react-start`, `env`) gets a
stub the same way, and the report lists it. To see the closure before copying, bundle the three route files with
esbuild's `--metafile` (with `#/` resolved to `hut-start/src`) and list its inputs.

### Fixtures

`scripts/capture-fixtures.mjs` asks hut-start's dev server (the user's `pnpm dev` or `pnpm studio`, on port 3419) for
each procedure once and saves the raw response: `POST /rpc/<path>` with the oRPC RPC body (`{"json": <input>}`), for
`page.get` (`home`, `feedback`, `consultation`), `homeFeed.get`, `calendar.current` and `session.viewer` (signed out:
`null`). If the app isn't running, ask the user to start it rather than starting it yourself. Feed photos on hut.ac.ir
load in a person's browser but may not in a headless one; that's the same in both builds, so it doesn't affect the
comparison.

## Steps

Commit in the workspace after each step that passes its checks.

1. **Read and set up.** Read the References. In the new folder: `git init`, `package.json` with hut-start's versions
   (React 19.3, Vite 8, Tailwind 4, TanStack Router and Query, Paraglide, lucide, cva, tailwind-merge, embla, Base UI)
   plus `@ui-sdk/react` and `@ui-sdk/core`, `pnpm install`, then install the `ui-sdk` skill.
2. **Copy and stub, with Base UI.** Copy the pages, layout, shared components, styles, images and messages; write the
   stubs, `main.tsx`, `routes.ts` and `__root.tsx`; capture the fixtures. Run with `PRIMITIVES=base`.
   **Check:** `tsc` clean; screenshots of `/`, `/feedback`, `/consultation`, desktop and phone, light and dark, match
   the real app's at 3419 apart from what the stubs remove (edit buttons, signed-in parts). Fix the copy until they do.
   This is the baseline; nothing is a finding until it holds.
3. **One component at a time, on UI SDK,** in `primitive-sdk/`, in this order (simplest first, the forms before the
   main menu so a late stop still leaves a result): `button`, `input`, `textarea`, `label`, `field`, `radio-group`,
   `select`, `tabs`, `collapsible`, `accordion`, `popover`, `dropdown-menu`, `sheet`, `navigation-menu`, then
   `carousel` if there's time. Each one: same API and style map, its Gates below, a commit. A component that fails a
   gate stays a copy of the Base UI one, with a note.
4. **The Agent Bridge.** In the sdk build, `createAgent()` in `main.tsx` before the first render, exposed on `window`
   in dev. `scripts/bridge-demo.mjs` (Playwright): on `/feedback`, `snapshot()`, then fill and send the form with one
   `act()` of steps by label; then the same with clicks and typing through Playwright, counting the calls each takes.
   Do the same for opening the main menu and choosing a link. Save both transcripts for the report. Mark sensitive
   fields as the docs say (`data-agent-secret` for the phone number and email, `data-agent-confirm` on send) and note
   what that changes.
5. **Report.** `report/index.html`, standalone: what was built; per component a row (works, works with a change, stays
   on Base UI, and why); side-by-side screenshots of both builds at each state, desktop and phone, light and dark; the
   keyboard and RTL results; axe results for both; bundle sizes (`vite build` with each `PRIMITIVES`, JS gzip per
   page); lines of code per component before and after; the bridge transcripts and call counts; and a recommendation:
   move, move some, or don't, with what a full move would take.

## Gates

Every component in step 3 passes all of these, in Persian, in the sdk build, before its commit.

- **Looks the same:** screenshots of its states (closed, open, focused, selected, disabled, invalid) match the base
  build's, light and dark. A pixel difference in rendering is fine; a different size, colour or placement isn't.
- **Right-to-left:** arrow keys go the way the reader reads (Right is "previous" in tabs and radio groups), popups and
  menus open on the correct side and stay inside the window, the select's list aligns to the start edge.
- **Keyboard and focus:** what Base UI's version does (Tab order, Enter and Space, Escape closes and returns focus,
  Home and End, typeahead in menus and the select) still works.
- **Screen readers:** the roles, names and states the axe check sees are no worse than the base build's.
- **Server rendering:** `renderToString` of the component in its default and open states runs in Node without touching
  `window` or `document`, and its markup has no random ids that would differ from the browser's. (A full SSR test needs
  TanStack Start; the report says this is a smoke test only.)
- **Its page still works:** the form sends (to the stub) and shows its receipt; the menu's links navigate.

## Questions the Report Answers

- Which components moved cleanly, which needed changes in their own file, which stayed on Base UI and why?
- Did anything about the look change, and was it fixable in the style map?
- RTL: works, works with a workaround in the component, or missing in UI SDK (then: is there an issue upstream)?
- Server rendering: any component that can't render outside a browser?
- The bridge: calls and tokens to fill a form or open a menu, with and without it; what it can't do (it sees UI SDK
  components only, not our plain links and buttons).
- Bundle size and code size, before and after.
- For the real site: what a full move would touch (components, stories, lint rules, the studio's `look` tool), and a
  recommendation.
