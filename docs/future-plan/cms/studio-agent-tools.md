# The Studio Agent's Tools

Ready-made tools and instructions that let the studio's agent (DeepSeek Flash, in its box) build a page in fewer
steps. What follows came from reading two requests step by step on 2026-11-18: a new aerospace page with a photo (one
turn, 12.4 minutes), and a "why HUT" page linked from home, then given its own theme (three turns, 24.6 minutes).

## Why

Both pages came out right. The agent is slow, not wrong, and the time goes into steps rather than tools: the aerospace
turn took 140 tool calls in 12.4 minutes, and the tools ran about 4 of them (`look` 111 s, lint and typecheck 106 s).
The rest is the model choosing the next step, one at a time. So the lever is **fewer steps**. A tool that does eight
steps in one saves more than a faster tool does, and removes eight places for a weaker model to go wrong.

| Turn                | Calls | Reads before first edit | First edit after | `look` runs | Check runs | Own browser scripts |
| ------------------- | ----- | ----------------------- | ---------------- | ----------- | ---------- | ------------------- |
| Aerospace           | 140   | 57                      | 3 m 40 s         | 11          | 7          | 2                   |
| Why HUT 1 (build)   | 88    | 28                      | 2 m 52 s         | 9           | 4          | 0                   |
| Why HUT 2 (a theme) | 102   | 13                      | 3 m 21 s         | 11          | 6          | 12                  |

## Rules

- **A tool answers in a few lines.** One line per check or per finding, the details only for what failed. **Why:**
  every line the agent reads costs tokens and attention; it already pipes most output through `tail`.
- **A tool knows the box, so the agent doesn't have to.** The preview's address, which photos can't load from the box,
  where the browser library is. **Why:** the instructions say these things, and the agent still spent steps
  rediscovering them.
- **Give the agent a declared way in, not screenshots and clicks.** `page-doc` already does this for page content: the
  agent changes a page through a command that checks the change, not by clicking edit mode. The same idea for checks,
  looking and building a page. **Why:** a declared interface is shorter to use and hard to misuse.
- **A tool earns its place by steps it saved in a real request.** Each one below names the steps it replaces. **Why:**
  every tool is one more thing in the instructions; one that isn't used is only noise.
- **Instructions name what the box lacks and what to use instead.** **Why:** a model that knows what's there doesn't
  try what isn't.

## What the Agent Struggled With

1. **Learning how to add a page, every time.** 57 and 28 reads before the first edit: `page-content.md`, `pages.md`,
   `cms.md`, a sample page, the page registry in 2–3 parts, message naming. Then 6–10 small edits found by grep to wire
   the page into `src/routes.ts`, `src/lib/pages.ts`, `src/content/pages.ts` (import and entry) and both message files.
2. **Learning the components.** About 15 reads in aerospace (the hero, the card twice to find its exports, the badge,
   section headings, the photo, the editable photo, the band styles) and 8 in why HUT. Then it restyled a `Badge`, which
   the lint rule refused.
3. **`look` couldn't do what it needed, so it wrote browser scripts.** 14 of them, to open a menu, see dark mode,
   measure the hero's height at three widths and read colours and shadows. The first script in each request failed
   (`playwright` isn't importable from the repo), and finding where `look` gets it took about 6 calls.
4. **`--at` on the wrong element.** An id on a section's heading gave a 490×59 screenshot of the heading; it retried
   with `section:nth-of-type(3)` or `section[aria-labelledby=…]`.
5. **`look` calls expected things problems.** Every look at the home page lists 17 hut.ac.ir photos the box can't
   reach, and the attached photo counted as "2 problems to fix". The instructions say both are expected; the agent still
   spent steps confirming them with `--person`.
6. **Checks typed by hand, 18 times, each a different line.** Typecheck takes 23–35 s each run. Prettier came late:
   twice it found an unformatted file just before ending. `lint:tw` printed other files' findings.
7. **Missing commands:** `python3`, `curl` and `psql` each cost a failed call.
8. **Built first, asked after.** The admin wrote "ask me anything you need"; the agent built for 9 minutes, then asked
   where the link goes and whether it's in the menu. The answers undid part of the turn.
9. **A page's own theme went into `src/styles.css`,** which every page loads.
10. **A claim not checked in that turn:** "it opens correctly in both languages", after looking only at Persian.

## The Tools

In order of value for the effort. All of them live in the box image (`tools/agent-supervisor/box/`), so a change
reaches new requests after the image is built again (`pnpm studio` does it on its next start).

### 1. The Image

Add `curl` and `python3` to the box's `apt-get install`. Add `postgresql-client` only once the agent's database login
is confirmed to read, not write, outside what `page-doc` writes; writing page content stays `page-doc`'s alone. Make
`playwright-core` importable from the repo (`NODE_PATH`), so a script the agent writes runs on the first try.
_Replaces:_ struggles 7, and the failed first run of 3.

### 2. `check`

One command for every check before a turn ends: typecheck, lint, `lint:tw` on the changed files only, `prettier
--write` on the changed files, `page-doc check`, and the page registry test. One line each: `ok`, or the first errors.
The instructions' "before you end" becomes `check`. _Replaces:_ struggle 6, about 10 calls a request.

### 3. `look`, Grown

- `--theme dark` and `--lang en` (in place of `--path /en/…`).
- `--click "<button name>"`: press a button by its accessible name before the screenshot (a menu).
- `--width <px>` beside `--device`.
- `--measure <selector>`: the element's top and height and the window's height, as text, no screenshot.
- `--at` on a heading takes the section it heads.
- Photos the box can't reach (hut.ac.ir, the media host) go on one line, "not reachable from the box (expected)", and
  don't count as problems.

_Replaces:_ struggles 3, 4 and 5, the 14 scripts and their failed starts.

### 4. A Component Catalog

One line per primitive and shared component: what it's for, its main props, a short example, and what not to do
("`Badge` owns its colour: pick a variant"). Generated from the components' own doc comments and stories, so it can't
drift; the instructions link it, or a `components` command prints it. _Replaces:_ struggle 2, 8–15 reads and the lint
round.

### 5. `new-page`

Scaffold a page in one call: `new-page why-hut --path /why-hut --like privacy --name "…" --name-en "…"`. It copies the
example page's content and route files under the new name, and adds the route line, the registry entry, the document
entry and the name messages. The agent then writes only what the page shows. _Replaces:_ struggle 1, the 30–60
orientation reads and about 8 wiring edits. The biggest single saving: new pages are the studio's main job.

### 6. `msg`

`msg set why_hut_title --fa "…" --en "…"`: a message in both files, in place, formatted. _Replaces:_ the naming greps,
the `python3` and heredoc edits of struggle 1.

### 7. The Instructions (`box/agents/AGENTS.md`)

- A short "Adding a page" recipe: the files, and which page to copy for which kind (plain text: privacy; with a photo
  and sections: a department). Or just "use `new-page`" once it exists.
- What the box has and lacks: "no `psql`: use `page-doc`", and whatever the image still lacks after step 1.
- When the admin invites questions, or where something goes is open (where a link sits, in the menu or not, a look of
  its own), ask 1–3 short questions first, each with a suggested answer, then build.
- Say only what this turn checked: a claim in the answer names a check done after the last change.

### 8. Folder Guides

A short `AGENTS.md` in the folders the agent works in, saying how that folder works, the steps, and 2–3 real files to
copy: `src/routes/` (adding a page), `src/content/` (a page's document), `messages/` (naming, both files),
`src/components/primitive/` and `src/components/shared/` (what each is for and what not to do; the catalog of 4 can
live here). Each stays short and points at real files rather than pasting code; the rules and their reasons stay in
`docs/`, linked. A small test checks that every file a guide names exists, so they can't drift silently. Codex reads
the same files, and a one-line `CLAUDE.md` beside each (`@AGENTS.md`) lets Claude Code read them too.

dsh already loads them (`@deepseek-ai/dsh-agent-instructions`, checked in the box image on 2026-11-19): it reads
`AGENTS.md` or `CLAUDE.md` below the repo's root and adds a folder's to the context when a tool touches a file there.
But only its file tools count (read, write, edit), and the agent read nearly everything through `bash` (`sed`, `cat`,
`grep`), so a guide would arrive at the first write, after the orientation it was meant to save. So the box's
instructions also list the guides ("before working in `src/routes/`, read `src/routes/AGENTS.md`") and ask the agent to
open files with the read tool.

## Open Questions

- **A page with its own theme** (why HUT): should pages get one at all? If so, its colours and classes live in the
  page's slice (a stylesheet the route imports, scoped to the page), not `src/styles.css`. A design call before a tool
  one.
- **Ready-made page sections** (a hero with a photo, numbered reasons, a band of figures, a row of links): the agent
  would pick and fill sections instead of writing 11–13 thousand characters of route per page. Faster and more
  consistent, but less free; why HUT asked for a page unlike the others. Worth a plan of its own after the tools above.
- **Agent-browser** (vercel-labs): a browser CLI for agents that stays open between commands (snapshot with refs,
  click, eval, screenshot). Tried on 2026-11-19 in a box of its own, on round 9's conference page and on an edit
  (folding the research page's link groups on a phone), two runs a side. The agent learned it in 2–3 calls and wrote
  no browser scripts (baseline: 3 and 11 on the edit), but turns took as long (edit 10–14 min against 9.5–15; new
  page 14.5–15 against 9–15.5) with as many calls, and on the new page `look` still did most of the looking. The time
  is in the reading before the first edit, which a browser tool can't touch. So it stays the fallback if scripts
  persist after `look` grows; setting it up takes the package, `AGENT_BROWSER_EXECUTABLE_PATH` on the box's headless
  shell, `AGENT_BROWSER_SOCKET_DIR` inside the workspace (dsh's sandbox writes nowhere else) and
  `AGENT_BROWSER_NO_VERSION_CHECK=1`. Two of the four edit runs folded the site footer too or instead, from "the
  links at the bottom of the page": a case for asking first (7).

## Considered and Set Aside

- **More reasoning effort:** the turns aren't wrong, they're long, and a higher level makes each step slower.
- **UI SDK's Agent Bridge for building pages:** the bridge lets an agent operate a page's controls by name instead of
  clicking (Vercel's benchmark: filling in a settings form). Our agent builds pages and judges how they look; of its 14
  scripts, one operated a control. Whether to move the components themselves to UI SDK is a separate question.
