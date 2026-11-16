# Studio Checks

Browser checks for the studio page (`/admin/studio`), run by hand against the local app and supervisor
([docs/studio.md](../../../docs/studio.md) → Running It Locally). They drive the page as the admin would, with real
boxes and, where a turn runs, real DeepSeek calls. They aren't tests the suite runs: each needs Docker, the box image,
the supervisor and the model key.

| Check         | What it shows                                                                                                                                                                                                | Model turns | Takes |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ----- |
| `boxes.mjs`   | Slice 1: New request makes a box; Stop, Start and Delete match the supervisor's `GET /boxes`                                                                                                                 | none        | 1 min |
| `studio.mjs`  | Slices 2 and 3: the sandboxed preview, phone and English, a content change showing as saved, history after a reload, `look --person` from this tab, a compile error, the divider in RTL, Select area, rename | two         | 6 min |
| `look.mjs`    | `look --person` alone, with how long each answer took                                                                                                                                                        | one         | 3 min |
| `cleanup.mjs` | Deletes every request in the local studio, with its box and database                                                                                                                                         | none        | 10 s  |

Run from the repository root with the app's `.env` (seed admin, `DATABASE_URL`, `SUPERVISOR_URL`, `SUPERVISOR_TOKEN`):

```sh
node --env-file=.env tools/agent-supervisor/checks/studio.mjs
node --env-file=.env tools/agent-supervisor/checks/cleanup.mjs
```

Screenshots and `results.json` go to `.tmp-claude/studio-checks/<check>/`. `report.mjs studio` turns a run into a local
HTML page with its screenshots.

- **Run `cleanup.mjs` after each check:** a check leaves its request and box behind for you to look at. At most two
  boxes run at once on a development machine (three crashed a 15 GB one).
- **Rebuild the box image first** when anything under `tools/agent-supervisor/box/` or the lockfile changed
  (`box/build.sh`): a box runs the image's bridge, skills and packages, not the working tree's.
- **The code in a box is the committed `main`** (the supervisor bundles it): an uncommitted change to the site doesn't
  reach a box, while the studio page itself is the working tree's (the dev server).
- **Select area** needs Chromium's new headless mode with `--auto-accept-this-tab-capture` (`lib.mjs` does that); the
  old headless shell can't share a tab.
- The checks only read the local database, except that the agent's content change lands in its box's copy, never in
  the local site.
