# Agent Supervisor

A small Go service that makes and removes the studio's boxes: one container per chat, holding a clone of this
repository, a database of its own, the site's dev server and the agent (the DeepSeek Harness, `dsh`), behind limits.
The app calls its API; only it talks to Docker. How the studio fits together is
[docs/studio.md](../../docs/studio.md), what's left [cms-plan.md](../../docs/future-plan/cms/cms-plan.md); the box is the prototype's
(`../sdk-page-builder/docker/box/`), changed for this repository.

**Why it exists:** the first test ran in a box made by hand: `node_modules` copied in (1 GB), the whole local database
(users and form answers too), nine steps typed in order. The studio needs that box made the same way every time, with
nothing private in it. And the Docker socket is root on the host, so the app gets a narrow API instead.

## The Rules

- **Only the supervisor talks to Docker.** It runs the `docker` CLI with argument lists (never a shell) and touches only
  what carries its label (`hut.studio`). Secrets go to `docker` through its environment (`-e NAME`), never on a command
  line.
- **Docker is the record.** A box is its container `hut-box-<id>`: its id is a label, its database's password and its
  bridge's secret are in its environment. The supervisor keeps no database of its own, so nothing can drift apart
  after a crash: what's left over is found by looking at Docker and the studio's Postgres.
- **A box's database holds public content only, on an allow list** (`copiedTables`, `database.go`). Every table is
  created, since the app reads them all, but only the listed ones get rows. **A new table stays empty in boxes until
  it's added there.** Users are kept only for the photos that point at them, with nothing but their id. **Why:** content
  can go to AI providers; private tables never can. `supervisor_test.go` fails if a private table is listed.
- **Each box's database is its own, behind its own login.** One role per box, owner of its one database; the other
  boxes' databases, `postgres` and `template1` refuse it. **Why:** two chats on the same page must never see each
  other's changes.
- **The agent writes page documents only.** A second login per box (`box_<id>_agent`) reads every table and writes only
  `page_content` (`agentWritableTables`); the bridge gives it to the agent as `DATABASE_URL`, and the dev server keeps
  the owner's. **Why:** a submit carries page documents and code, nothing else; a phone book or calendar change made in
  a box would look done in the preview and never reach the site. With the write refused, the agent sends the admin to
  that data's manager instead. It's a signpost, not a wall: the dev server runs as the same user, so its login can be
  found; what guards the site is that a submit carries nothing else.
- **The studio's Postgres is never the live one.** It's a container of the supervisor's (`hut-studio-db`), on the
  boxes' network only. The live database is read once per box, by a short-lived copier container that joins the live
  network for the copy; the studio's Postgres never does.
- **The packages are in the image, not in each box.** The image installs the repository's lockfile at `/work/repo`; the
  bridge checks the chat's code out over them, and every box shares that layer. **Build the image again whenever main's
  lockfile changes:** a box with another lockfile says so in a `bridge.notice`. **Why:** 1 GB per box filled the
  server's disk once. A box now takes about 270 MB of its own (the code and its history 130 MB, Vite's cache 35 MB, and
  105 MB of package metadata the dev server's devtools fetch at start).
- **The code goes in as a git bundle** of `main`, copied into the created box before it starts. The box never sees the
  repository's remote, a token or the host's files. The commit it holds is the box's base, kept as a label
  (`hut.studio.base`).
- **A request's code is read here, never taken from the box's word** (`changes.go`): the box packs its branch as a
  bundle, the supervisor fetches it into its own bare repository (`STATE_DIR/code.git`, borrowing `REPO_DIR`'s
  objects, as `refs/studio/<id>`) and diffs it against the base with its own git config. **Why:** the agent can change
  the clone's config, hooks and refs, `main` included, and can commit by itself; the base and the diff are out of its
  reach. The diff is scored by `score.go`, the gate between one commit and a PR (cms-plan → How a Submitted Change
  Goes Live); it's under `tools/`, which always makes a PR, so the agent can't change its own gate.
- **A request's code is pushed from here as one commit, never as the agent's commits** (`submit.go`): the box formats
  the changed files and runs `pnpm lint`, `typecheck` and `build` (a failure makes a PR, never stops the submit), then
  the supervisor commits the fetched branch's tree on the base under `GIT_AUTHOR_NAME`/`GIT_AUTHOR_EMAIL` and pushes it
  to `main` (score under the threshold, checks passed, the remote's `main` still the base) or to `studio/<id>` with a PR.
  **Why:** what reaches `main` is exactly the tree that was scored and checked, under the studio's name; the token
  (`GITHUB_TOKEN`, in git's environment and the API's header only) never enters a box. One submit at a time: a build
  needs room beside the boxes. Try it on a throwaway remote first; the real repository only when the user says.
- **The model key stays in the gateway.** A box holds a dummy key; the gateway adds the real one and lets through only
  the model and search calls. **The leak tripwire is here too** (`tripwire.go`): the app sends each event it reads
  from a box to `POST /tripwire` before storing it, and blocks the chat on a hit. **Why:** the scan needs the key, and
  here it stays in the supervisor; the app never holds it.
- **A box reaches the internet, but no private address** except, on its own network, the gateway's model port and the
  studio's Postgres (`box/start.sh`, the prototype's firewall). **Why:** the agent reads reference sites (the first
  test read enai.hut.ac.ir). The plan's allow-list proxy would block that; where the plan and the prototype differ,
  the prototype wins (cms-history.md → The Prototype).
- **A preview is reached by its token's host name and nothing else.** The supervisor makes a random token per box (128
  bits, lowercase base32), keeps it as a label, and gives the box the network alias `p-<token>`; the preview is
  `p-<token>.<PREVIEW_BASE_URL's host>`, and the gateway proxies that name to that alias. A name that isn't a box's
  alias resolves to nothing, and the box's id opens no preview. **Why:** the frame can't carry a cookie or a path
  prefix (docs/studio.md → The Preview), so the host name is the only place a secret fits; anyone with the token
  sees the request's work in progress, nobody else. `GET /preview-hosts` lets the public Caddy make a certificate only
  for a live box's name ([checks/README.md](checks/README.md) → HTTPS).
- **A preview runs with no origin of its own.** The studio frames it sandboxed without `allow-same-origin`, so the
  gateway's preview route answers CORS for any origin, gives the box's app the preview's own origin in place of
  `null`, and drops cookies both ways (`gateway/Caddyfile`). **Why:** the page runs code the agent wrote; in the
  admin's browser it must not act with their session (docs/studio.md → The Preview).
- **Limits per box:** 4 cores, 6 GB, 1024 processes; every capability is dropped once the firewall is set, and no new
  privileges. At most `MAX_RUNNING` boxes run at once; one more is refused (409). **A box peaks near 5 GB** (the dev
  server, a type check, Chromium), even for a content edit: set `MAX_RUNNING` so that many fit in the host's free
  memory. Three at once crashed a 15 GB machine in the test rounds.
- **A box stops itself** once the agent is idle and nobody has read its events for `BOX_IDLE_MINUTES` (the bridge).
  **A stopped box is deleted after `DELETE_AFTER_HOURS`,** with its database. Leftovers (a database or login with no
  box, a box with no database) are removed at start and every minute.
- **The studio's rules are the box's, not the repository's** (`box/agents/AGENTS.md`): dsh loads them as user-global
  instructions (`DSH_AGENTS_HOME`), beside the clone's `CLAUDE.md`. **Why:** outside the clone, the agent can't change
  them and they never reach the chat's branch. Each rule covers a weakness the test rounds showed
  (cms-history.md → Test Rounds).
- **A page's content goes through `page-doc`** (`box/tools/page-doc.mts`): `list`, `get` (the document the site shows),
  `set` (saved only if the page's schema accepts it), `check` (every saved document against the code as it is now).
  **Why:** the site shows a saved page's document, not its `initial`; without a way to the database, the agent changed
  `initial` and the live page would never have shown it.
- **The box restarts the dev server when `src/routes.ts`, `tsr.config.json` or `vite.config.ts` change** (about 3 s).
  **Why:** the route tree's plugin reads `src/routes.ts` once, so a new page never showed, and the agent ended up
  killing the dev server itself.
- **What the box's app runs on:** `NODE_ENV=development`, the home feed's crawler off, a fresh auth secret, and no
  image store it can write: its own uploads fail. Its `MEDIA_PUBLIC_URL` is the preview's own `/media`, where the
  gateway serves the request's photos (`media.go`) and redirects the rest to the live site's `MEDIA_PUBLIC_URL`.
- **A request's photos are only ever WebP files under names the supervisor chose,** in `STATE_DIR/media/p-<token>/`,
  which the gateway mounts read only. **Why:** the gateway serves that folder to the admin's browser; whatever the app
  sends, nothing else can be put there to serve. The app makes the live site's copy itself at submit, so these files
  never reach the live store.

## Running It

Locally (Go 1.26+, Docker), from this folder:

1. `box/build.sh` builds the box image `hut-box:dev` (a minute on a machine that built the prototype's; its first
   layers are the same). Again whenever main's lockfile changes.
2. A `.env` here (gitignored) with the settings below. The supervisor reads it at start; the environment wins.
3. `go build -o agent-supervisor . && ./agent-supervisor`. It starts the network, the gateway and the studio's
   Postgres, removes leftovers, and listens on `127.0.0.1:7420`.

Or all of it with the app: `pnpm studio` from the repository root (docs/studio.md → Running It Locally).

On a server it runs in Compose instead, from this folder's `Dockerfile` (`studio-supervisor` in `compose.prod.yaml`),
set up and turned on by `deploy/deploy.sh studio` (docs/studio.md → On the Server). It drives the host's Docker through
the socket, with the checkout mounted at its own host path, since the gateway's bind mounts are host paths.

Checks: `go vet ./...`, `gofmt -l .` and `go test ./...` in this folder.

| Variable                              | Default                          | Meaning                                                                                                                           |
| ------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `SUPERVISOR_TOKEN`                    | (required)                       | The API's bearer token, at least 32 characters; `openssl rand -hex 24`                                                            |
| `REPO_DIR`                            | (required)                       | The repository whose `main` boxes get; `../..` locally                                                                            |
| `DEEPSEEK_API_KEY`                    | (required)                       | The model key, given to the gateway only                                                                                          |
| `SOURCE_DATABASE_URL`                 | (required)                       | The live database, as the copier reaches it (`…@postgres_server:5432/hut-start` locally)                                          |
| `SOURCE_NETWORK`                      | (none)                           | The Docker network that host is on (`todo_network` locally)                                                                       |
| `APP_NETWORK`                         | (none)                           | The network the app and Caddy are on in containers: the gateway joins it, and bridges are `http://hut-studio-gateway/bridge/<id>` |
| `STUDIO_DB_PASSWORD`                  | (required)                       | The studio Postgres's superuser, at least 16 characters                                                                           |
| `MEDIA_PUBLIC_URL`                    | (required)                       | Where the live site's photos are served                                                                                           |
| `LISTEN_ADDR`                         | `127.0.0.1:7420`                 |                                                                                                                                   |
| `BOX_IMAGE`                           | `hut-box:dev`                    |                                                                                                                                   |
| `GATEWAY_PORT`                        | `3421`                           | The gateway on the host's 127.0.0.1: previews and bridges                                                                         |
| `PREVIEW_BASE_URL`                    | gateway's address                | A preview is this with `p-<token>.` before the host: `http://localhost:3421` locally                                              |
| `MAX_RUNNING`                         | `3`                              | Boxes running at once                                                                                                             |
| `BOX_CPUS`, `BOX_MEMORY`, `BOX_PIDS`  | `4`, `6g`, `1024`                | Each box's limits                                                                                                                 |
| `BOX_IDLE_MINUTES`                    | `30`                             | Idle time after which a box stops itself                                                                                          |
| `DELETE_AFTER_HOURS`                  | `24`                             | How long a stopped box is kept                                                                                                    |
| `STATE_DIR`                           | `state`                          | The supervisor's own files: the bare repository branches are fetched into, the photos                                             |
| `GITHUB_REPO`, `GITHUB_TOKEN`         | (none)                           | `owner/name` code is pushed to and PRs opened on, and the agent account's token                                                   |
| `CODE_REMOTE`                         | GitHub's URL                     | Where to push instead (a local bare repository for checks); no PR is opened off GitHub                                            |
| `GIT_AUTHOR_NAME`, `GIT_AUTHOR_EMAIL` | `HUT Studio`, `studio@hut.ac.ir` | The name the studio's commits are made under: the agent's GitHub account                                                          |
| `GITHUB_API_URL`                      | GitHub's                         |                                                                                                                                   |

## The API

Every route but `GET /healthz` and `GET /preview-hosts` needs `Authorization: Bearer <SUPERVISOR_TOKEN>`.

| Call                       | Does                                                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /boxes`              | Copies the database, makes the box, puts the code in, starts it (25–35 s); 409 at the cap                                                                           |
| `GET /boxes`, `/boxes/:id` | Each box's state, `previewUrl`, `bridgeUrl` and `bridgeSecret`                                                                                                      |
| `POST /boxes/:id/start`    | Starts a stopped box, its files as it left them                                                                                                                     |
| `POST /boxes/:id/stop`     | Stops it                                                                                                                                                            |
| `DELETE /boxes/:id`        | Removes the box, its database, login and photos                                                                                                                     |
| `GET /boxes/:id/changes`   | The branch's files against the box's base (`{base, head, files, score: {points, pr, sharedCode, reasons}}`); starts a stopped box (409 at the cap)                  |
| `POST /boxes/:id/submit`   | `{title, request}`: checks the code in the box and pushes it (minutes); `{route: "commit"\|"pr", sha, branch, url, checks, changes, reasons}`; 422 without a remote |
| `PUT /boxes/:id/media/:id` | `{width, height, placeholder, variants: {name: base64 WebP}}`: a photo the admin attached, for the box's pages; 400 if not WebP                                     |
| `GET /boxes/:id/pages`     | `{"pages": [{pageId, updatedAt, content}]}`: every page document in the box's database (stopped or running), for a submit                                           |
| `POST /tripwire`           | `{"leak": bool}`: whether the body (an event read from a box) holds any part of the key                                                                             |
| `GET /preview-hosts`       | `?domain=<host name>`: 200 for a box's exact preview name, 404 otherwise; Caddy's `ask`                                                                             |

A box's turns go to its bridge through the gateway, with `x-bridge-secret`: `GET <bridgeUrl>/health` (the agent's
state and the preview's: wait for `"preview":"ready"` after making a box), `POST <bridgeUrl>/prompt`
(`{ "text", "files"?, "context"?, "model"?, "effort"? }`; a file's `mediaId` and the `context` note are told to the agent), `GET <bridgeUrl>/events?after=<n>` (a live stream), `POST <bridgeUrl>/stop`.
The bridge commits each turn on the branch `studio/<id>`.

## The Box

| Path                | What                                                                                |
| ------------------- | ----------------------------------------------------------------------------------- |
| `box/Dockerfile`    | The image: the prototype's tools, Chromium and dsh, then this repository's packages |
| `box/start.sh`      | The firewall, then the bridge as `box` with no capabilities                         |
| `box/bridge/`       | Checks the code out on first boot, runs the dev server and the agent, logs events   |
| `box/dsh/`          | dsh's overlay: what the agent may write, retries, what's turned off                 |
| `box/skills/look/`  | The agent's screenshots of the page                                                 |
| `box/agents/`       | The studio's rules for the agent                                                    |
| `box/tools/`        | `page-doc`, and the packages of the tools the image installs                        |
| `gateway/Caddyfile` | Previews and bridges in, model calls out with the key                               |
| `checks/`           | The browser checks; `checks/https/` the HTTPS rehearsal                             |

## Not Yet

- **HTTPS for the previews on the server:** rehearsed locally only (`checks/https/`); it needs the university's
  wildcard name (cms-plan → On the Server).
- **A rebase when `main` moved:** such a request goes as a PR for now. **The ruleset on `main`** (the agent's account
  may push, nobody else without a PR) and a daily digest of its commits: on GitHub, with the real repository.
- **Photos in SeaweedFS:** the requests' photos are files in `STATE_DIR` for now, served by the gateway; the plan's
  bucket in the studio's own SeaweedFS if they outgrow a disk folder.
- **Only the `media` rows pages use:** the whole table is copied for now (no files and nothing private in it).
- **A read-only login for the copy** on the live database, on the server.
