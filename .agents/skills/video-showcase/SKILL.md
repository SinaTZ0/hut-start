---
name: video-showcase
description: How this project makes the old-vs-new website comparison video (hut.ac.ir against new.hut.ac.ir), a narrated-by-captions MP4 of chapters filmed in a real browser. Use whenever the user says "CREATE VIDEO SHOWCASE", asks for a showcase, demo, comparison or before/after video of the site, or asks to re-film, rework, add, reorder or rebuild a chapter of it ("redo chapter 3", "add a chapter for dark mode", "make the navigation part slower"). Films each scene in Windows Edge (about 60 fps) driven from WSL, times page loads honestly on a simulated Fast 4G connection, composes cards, caption bars and clips with a bundled static ffmpeg, and checks every result frame by frame. Everything stays in .tmp-claude/showcase; nothing is committed or published.
---

# Video Showcase

The showcase is a 1920×1080, 30 fps MP4 that walks a reviewer through the university's current site (hut.ac.ir)
and the new one (new.hut.ac.ir), chapter by chapter: a title card, then for each chapter a card and its clips under
a caption bar, then a speed card and an end card. The first full version was built on 2026-11-01; its output is
`.tmp-claude/showcase/out/hut-website-comparison.mp4` and its working notes are `.tmp-claude/showcase/NOTES.md`.
**If that folder exists, read its NOTES.md first**: it holds the latest timings, what the user approved, and what is
still open.

## Hard rules

- **Local only.** Everything lives in `.tmp-claude/showcase/` (gitignored). Never publish the video, a page or a doc
  to claude.ai, and never commit anything for it unless the user asks.
- **Honest.** Same choreography on both sides (same moves, pauses and viewport); a timed step ends only when the page
  is visibly finished; both sides get the same network. Captions are plain statements, and nothing in them claims
  something that wasn't checked on both sites (ask the user when you can't check, e.g. "does the old site have X?").
- **Approved chapters are locked.** When the user approves chapters, note them in NOTES.md and don't re-film or
  rebuild them again. Renumbering (a new chapter) only changes their card's «از n»; say so before doing it.
- **Old-site failures are the old site's.** If hut.ac.ir errors on a scripted flow (it showed «خطای غیر منتظره‌ای به
  وجود آمد» after a filtered search), don't fight it for long: tell the user, and keep the previous clip if they agree.
- **Look at every result.** After filming or composing, pull frames into a contact sheet with ffmpeg and read it
  before saying anything is done (see Verify).

## 1. Set up

From the repo root:

1. If `.tmp-claude/showcase/` is missing or lacks a script, copy them in:
   `mkdir -p .tmp-claude/showcase/{clips,cards,segments,out,tools} && cp .agents/skills/video-showcase/scripts/* .tmp-claude/showcase/`.
   An existing folder is newer than the bundled copy; don't overwrite it. After the work, copy any improved scripts
   back into `scripts/` here so the skill stays current.
2. ffmpeg: the scripts expect a static build at `.tmp-claude/showcase/tools/ffmpeg-7.0.2-amd64-static/` (`ffmpeg`,
   `ffprobe`). If `tools/ff.tar.xz` is there, unpack it; otherwise download an amd64 static build (johnvansickle.com)
   and either unpack it under that folder name or change `FF`/`FP` in `rec-lib.mjs`, `compose.mjs` and `overlay.mjs`.
3. Playwright is the repo's own `@playwright/test` (WSL side). The Windows side has its own copy, installed by
   `win-film.sh` on first use into `C:\Users\sinat\AppData\Local\Temp\hut-rec`.

## 2. The pipeline

| File | Role |
|---|---|
| `plan.mjs` | Running order: cards, clips, the nav chapter, phones; caption text per clip; `CHAPTERS` (the «بخش n از N» count). |
| `cards.mjs` | Renders title, chapter, speed and end cards (1920×1080) and one caption bar (1920×80) per clip into `cards/`. Re-run after any text change. |
| `rec-lib.mjs` | Browser launch, pages, the slow-motion recorder and motion helpers (below). |
| `record.mjs` | Every scene except chapter 2, one entry per clip in `desktop` (plus `phones()`); `node record.mjs [names]`. |
| `nav2.mjs` | Chapter 2's timed walk, both sides, writes `clips/nav-<side>.mp4` + `.json` step times. |
| `overlay.mjs` | Chapter 2's per-frame overlay (browser bars, stopwatches, step chips) into `timers/frames/`. |
| `dark.mjs` | The dark-mode chapter's light/dark stills, wipes and phone pair. |
| `measure.mjs` | Homepage load numbers for the speed card (median of three cold loads). |
| `compose.mjs` | Builds `segments/NN-<name>.mp4` from the plan and joins them into `out/`. `node compose.mjs name …` rebuilds only those segments. |
| `win-film.sh` | `win-film.sh nav [old new]` or `win-film.sh scenes [names]`: films with Windows Node in Edge, then encodes the frames in WSL. |

### rec-lib essentials

- `launch()`: on win32, headed **Edge** (`msedge.exe`) with background throttling off; elsewhere headless Chromium.
  The user's Chrome refuses automated launches while it's open ("Opening in existing browser session"), so Edge is
  the stand-in; offer Chrome only if they close theirs.
- `openPage(browser, {phone})`: desktop 1920×1000 at DPR 1 (screencast frames are CSS pixels), phone 390×844 at
  DPR 2. A real desktop user agent is required: **hut.ac.ir's firewall blocks the default headless UA** ("Web Page
  Blocked!").
- `PAGE_INIT` runs in every document: a slow-motion clock (`__setSlow(f)` slows timers, rAF, `Date.now`,
  `performance.now`), hidden scrollbars (headed windows ignore `--hide-scrollbars`), a drawn pointer (a screencast
  shows none; `__hideCursor()`), and an orange ring on every click.
- `record(page, file)`: CDP screencast with the page `SLOW` (2) times slower, played back at real speed, so motion
  gets twice the frames. `wait(p, ms)` waits `ms` of *clip* time. A full page load starts a new document at real
  speed: call `__setSlow(SLOW)` again after it (see `afterLoad` in record.mjs).
- `recordVariable()` (chapter 2): speed can change mid-clip, so loads run in real time (they're timed) and moves in
  between run slowed. `toVideo(t)` maps epoch times to clip seconds.
- Motion: `prime()` (load, walk the page so lazy images load, back to top), `glide()` (eased scroll), `tour()`
  (screen-sized steps with a pause), `pointAt`/`clickOn` (glide the pointer to a visible element by selector + text
  regex, then click), `typeSlow()`.
- `throttle(page)`: CDP Fast 4G (165 ms latency, 8.1 Mbps down, 1.35 Mbps up).

## 3. Filming

- **Film in Windows Edge** (`win-film.sh`): about 55–70 fps on the RTX 3060. WSL headless reaches ~24 fps while
  scrolling, and WSLg's GPU didn't help (18). WSL headless is fine for stills, probes and diagnostics.
- `win-film.sh` copies `rec-lib.mjs`, `nav2.mjs`, `record.mjs` to the Windows folder, runs them with `CLIPS_DIR=clips`,
  then copies `.json`/`.times.json` back and encodes each `*.mp4.frames` from `/mnt/c` (four at a time). It wipes
  the Windows `clips/` first; back up the WSL clips you're replacing (`clips-<label>/`) before a re-film.
- The log prints `name.mp4 N frames over Ts ≈ F fps` per clip and `SCENE FAILED name message` on errors. Low
  averages on clips with long holds are normal (a screencast only sends frames when something changes).
- Unreleased work (e.g. a new phone layout): build and serve it locally, then point the scene at it:
  `pnpm build`, then `PORT=3000 HOST=0.0.0.0 node --env-file=.env .output/server/index.mjs` (background). Windows
  Edge reaches it as `http://localhost:3000` through WSL's localhost forwarding (`LOCAL_URL`). Stop it afterwards.
- Long runs go in the background; watch the log with a Monitor filtered to `fps|FAILED|Error|encoded`.

### What the user asked for (keep doing it)

- Slow enough to follow: **hold 2 s after every scroll** (`HOLD` in record.mjs), never race through a page.
- **Show functionality before scrolling**: filters, menus, search, folds, a hover on a call link, pagination; then
  open an item and read it. Give the old site the equivalent of what it has (its facet list, its pager).
- Show smoothness (page fades, transitions) as well as speed.

## 4. Chapter 2: the timed navigation walk

Split screen, old on the left, new on the right, each filmed separately in a fresh context with a **cold cache and
Fast 4G on both sides** (the user asked for throttling on the old site; both get it for fairness — say so).
Walk: 1.2 s empty tab → homepage → two-glide scroll → glide to and click a featured article → scroll → click a
second article → back → back. A stopwatch under each side starts at the first interaction and stops when that
side's homepage is fully rendered again; five chips show each step's seconds.

A step is rendered when all hold: the document is parsed and fonts are loaded; no view transition is active or
animating; the destination's title/text matches (path-only URL match: the old site's `?redirect=` carries the
previous URL; the final homepage matches its exact title); viewport `<img>`s are complete; and CSS background pictures
under a grid of viewport points (top visible layer only) have a resource-timing entry with `responseEnd > 0`
(`PAGE_INIT` raises the resource-timing buffer for this). The old homepage's hero background paints top-down for
~10 s on Fast 4G; the 16 s homepage time is real. The old site's times vary a lot between runs; film more than once
if a number looks off. Rebuild: `bash .tmp-claude/showcase/win-film.sh nav old new && node .tmp-claude/showcase/compose.mjs nav`.

## 5. Dark mode chapter (new site only)

- The old site has no dark mode; the card legend says «در این بخش فقط [سایت جدید]» (`newOnly` on the chapter item).
- The site follows the system theme until the header toggle saves a choice, so stills use
  `page.emulateMedia({ colorScheme })`; Playwright contexts default to light, so a filmed toggle starts light.
- **The hero barely changes in dark mode**: switch and show the theme over a content section (the homepage's
  «تازه‌های دانشگاه»), never over the hero.
- Wipes: light still → eased right-to-left reveal of the dark still with a gold divider. A white box sliding over
  a black mask feeds `maskedmerge`, and the divider is overlaid at the same `eval=frame` x, so they line up
  (the first try, `xfade=wipeleft` + a `drawbox` with a `t` expression, drew no divider and its edge drifted from
  the computed position). `REUSE=1` rebuilds clips from existing stills.

## 6. Compose

- Text change → `node cards.mjs`, then `node compose.mjs <segment names>` (names without the `NN-` prefix, e.g.
  `news-new chapter-3`). No names = full rebuild (several minutes).
- Inserting plan items shifts every later segment's `NN-` index: rebuild everything after the insert point by name
  and delete the stale files. Changing `CHAPTERS` changes every chapter card (rebuild `chapter-1 … chapter-N`).
- Segments are clip under caption bar (`vstack`), 0.4 s fades; the phones chapter overlays two phone clips into
  bezels; chapter 2 overlays the two clips onto `overlay.mjs` frames.

## 7. Verify

- Contact sheets: `ffmpeg -i clip.mp4 -vf "fps=1/1.5,scale=480:-1,tile=4x3" -frames:v 1 sheet.png`, then Read the
  sheet. For a moment, `-ss <t> -frames:v 1` and crop/scale into the detail.
- Check: no scrollbar; the pointer is visible where it acts; every click landed (the page changed); text is legible;
  nothing half-loaded at the end of a step; the right theme; captions match what's on screen.
- Sample the final MP4 too, at a few points across the new or changed segments.

## 8. Report

Say what changed per chapter, the new running time and output path, the fps of new clips, anything that failed and
what you did instead, and the open decisions. Update `.tmp-claude/showcase/NOTES.md` (state, timings, approved
chapters, open items) every time.
