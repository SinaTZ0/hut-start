# Studio Checks

Browser checks for the studio page (`/admin/studio`), run by hand against the local app and supervisor
([docs/studio.md](../../../docs/studio.md) → Running It Locally). They drive the page as the admin would, with real
boxes and, where a turn runs, real DeepSeek calls. They aren't tests the suite runs: each needs Docker, the box image,
the supervisor and the model key.

| Check         | What it shows                                                                                                                                                                                                                                                              | Model turns | Takes |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----- |
| `boxes.mjs`   | Slice 1: New request makes a box; Stop, Start and Delete match the supervisor's `GET /boxes`                                                                                                                                                                               | none        | 1 min |
| `studio.mjs`  | Slices 2 and 3: the sandboxed preview, phone and English, a content change showing as saved, history after a reload, `look --person` from this tab, a compile error, the divider in RTL, Select area, rename                                                               | two         | 6 min |
| `tokens.mjs`  | Task 1: two requests' previews each answer as their own box by their token's host name; HMR's socket connects; a wrong token, a box id and a deleted box get no page; the `ask` says yes only to a live box's name                                                         | none        | 3 min |
| `submit.mjs`  | Slice 4: nothing to submit before a turn; a lab added in a request, the same page edited in edit mode meanwhile, offered to choose; the lab live after submit; a copy kept; the request read only                                                                          | one         | 4 min |
| `code.mjs`    | Slice 5's first part: code committed in a box by hand (as an agent committing by itself, `main` moved to hide it) is still listed; one page's code would be one commit, the stylesheet a PR with the shared-code warning; a stopped box is started to read it              | none        | 3 min |
| `push.mjs`    | Slice 5: code committed in a box by hand; one page's code checked in the box and pushed to `main` as one commit on the base, its waiting page then written; a page plus the stylesheet pushed as a PR, its page (a field the live schema doesn't know) refused as not live | none        | 8 min |
| `photos.mjs`  | Slice 6: «تغییر در استودیو» beside Edit opens a request on that page, its preview there; a photo attached is put on the page by the agent, served in the preview from the request's store (the site's redirected), and in the live store and on the page after submit      | one         | 5 min |
| `look.mjs`    | `look --person` alone, with how long each answer took                                                                                                                                                                                                                      | one         | 3 min |
| `cleanup.mjs` | Deletes every request in the local studio, with its box and database                                                                                                                                                                                                       | none        | 10 s  |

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
  the local site; and `submit.mjs` and `push.mjs`, which write the chemistry labs page on the local site, and
  `photos.mjs` the discipline office's (its one photo empty, so no photo of the site's is let go of): each saves that
  page's document first and puts it back at the end, whatever happens; `photos.mjs` also deletes the photo it brought
  to the local store.
- **`push.mjs` pushes** to the supervisor's remote: a local bare repository (`git init --bare
.tmp-claude/studio-remote.git`, `main` pushed to it, `CODE_REMOTE` set to its path) or a throwaway GitHub repository,
  never the real one. With `CHECK_REMOTE=<that path>` it also reads the commit and the PR branch back; on GitHub it
  records the commit's and the PR's links. A remote's `main` must be the box's base (the committed `main` here):
  push it there first, and reset it after a run, whose commit on `main` makes the next request a PR.

## HTTPS

On the server the studio is HTTPS, so its previews must be too: a page served over HTTPS can't frame an `http` one.
The server's public Caddy will make a certificate for each preview name the first time it's opened (on demand), after
asking the supervisor whether the name is a live box's. `https/Caddyfile` plays that Caddy locally: Caddy's own CA in
place of Let's Encrypt, `*.localhost` in place of the university's wildcard name, port 3443 in place of 443. It
rehearses everything but the real DNS name and certificates.

1. Copy the Caddy binary out of the gateway's image once (it's a static binary):
   `id=$(docker create caddy:2.10.2-alpine) && docker cp $id:/usr/bin/caddy .tmp-claude/bin/caddy && docker rm $id`.
2. Start the supervisor with `PREVIEW_BASE_URL=https://localhost:3443`, and the app with
   `BETTER_AUTH_URL=https://localhost:3443` (the environment wins over `.env`).
3. From the repository root, in the background:
   `.tmp-claude/bin/caddy run --config tools/agent-supervisor/checks/https/Caddyfile --adapter caddyfile`. Its CA and
   certificates go to `.tmp-claude/studio-checks/https/caddy/`.
4. Run any check with `CHECK_APP_URL=https://localhost:3443` (the browser accepts the local CA's certificates).
   `tokens.mjs` then also lists the names Caddy made certificates for: the studio's and the live previews' only. A
   name that isn't a live box's fails the TLS handshake; a deleted box's name, already certified, gets a 502.

Locally the previews' photos don't show over HTTPS: they come from `MEDIA_PUBLIC_URL`, `http://localhost:8333`, which
an HTTPS page blocks as mixed content. On the server that's the site's own HTTPS `/media`. A fresh box compiles its
first page for up to two minutes over either.

Stop the three by their PIDs afterwards, and start the supervisor and the app again without those variables.
