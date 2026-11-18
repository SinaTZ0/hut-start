# Deployment

How the app runs in production: one server, Docker Compose, Caddy in front. Everything lives in `compose.prod.yaml`,
`Dockerfile` and `deploy/`, and `deploy/deploy.sh` sets it up and runs it (The Deploy Tool below).

## The Stack

```text
internet ──80/443──▶ caddy ──┬── /media/<kind>/<id>/<variant>.webp ──▶ seaweedfs (anonymous read only)
                             ├── everything else ──────────────────▶ app:3000 ──▶ db (Postgres)
                             │                                            └─────▶ seaweedfs (app identity)
                             └── $ERRORS_DOMAIN ───────────────────▶ error-viewer:8000 ──▶ SQLite (its own volume)
one-time jobs, before the app starts:  migrate ──▶ db      storage-init ──▶ seaweedfs (admin identity)
```

| Service             | What it does                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `caddy`             | HTTPS (automatic or your own certificate), compression, security headers, the `/media` path                       |
| `app`               | The TanStack Start server (Nitro, `.output/server/index.mjs`) from `Dockerfile`, health-checked on `/healthz`     |
| `migrate`           | Applies pending migrations from `drizzle/` (`deploy/migrate.mjs`), then exits                                     |
| `storage-init`      | Creates the media bucket if it is missing (`deploy/init-storage.mjs`), then exits                                 |
| `db`                | Postgres 17                                                                                                       |
| `seaweedfs`         | S3-compatible image storage with three identities: `anonymous`, `app` and `admin` (below)                         |
| `error-viewer`      | Receives and shows the app's server and browser errors and slow requests (Error Tracking below)                   |
| `studio-supervisor` | Only while the studio is on: makes the admin's page builder's boxes ([deploy-tool.md](./deploy-tool.md) → Studio) |

Only Caddy publishes ports. Postgres and SeaweedFS are reachable from inside the stack only. Each container gets just
the variables it needs, listed in `compose.prod.yaml`. The store's identities (`configs.seaweedfs-s3`) split its
access: `anonymous` may only read the bucket (Caddy's `/media`), `app` may read and write it, and only `storage-init`
gets the `admin` key.

## The Deploy Tool

`deploy/deploy.sh` runs on the server. Without arguments it shows a menu with the stack's status under it; every
action is also a command for cron and scripts (`deploy/deploy.sh help`). The sections below name the action for each
task. The tool's own manual is [deploy-tool.md](./deploy-tool.md): the menu and its status lines, running it over SSH,
its logs, the `.env` check, deploy steps, the database browser and how the tool is built.

## First Deploy

Needs a server with Docker and Compose 2.23.1 or later and git, DNS records for the domain and the error
viewer's subdomain (`ERRORS_DOMAIN`) pointing at it, and ports 80 and 443 free.

```bash
git clone <repo> app && cd app
deploy/deploy.sh          # choose Set up
```

Set up checks the tools and the ports, asks for the two domains, the certificate (HTTPS Certificates below) and the backup
folder, then writes `.env` from `.env.production.example`. The check every deploy runs
(Settings below) fills in the rest: every secret generated (hex, so they're safe inside the database URL and the
store's config), `SENTRY_DSN`, and anything else the tool can't generate asked for. If a database volume is already
there from an earlier install, it asks for that database's original password instead of generating one. It then offers
to open `.env` in an editor, checks that the server can reach the package registries (Package Registries below), builds
the stack and waits for it to turn healthy. It prints the error viewer's password at
the end; it's also in `.env`. Keep a copy of `.env` off the server: without its secrets, a database backup is all
that's left.

To set up from the backups of an earlier server instead, choose Recover (Moving to a New Server below).

Once `.env` exists, Set up is locked. If the first build fails, fix the cause and choose Settings → Apply
(`deploy/deploy.sh apply`).

**Without cloning first, and private repositories.** The binary can run on its own, before the repository is on the
server. Copy it there from your machine and run it:

```bash
scp deploy/bin/linux-amd64/deploy <server>:deploy
ssh -t <server> ./deploy     # choose Set up
```

Set up then clones the repository first and continues with the clone's own tool; the copied binary can be deleted
afterwards. It offers the project's own repository, the URL in `tools/deploy/repository.txt`, which is built into the
binary. When the server can't read the repository, because it's private, Set up gives the server a deploy key:

1. It makes an SSH key for the project in `~/.ssh/<repository>_deploy_ed25519` and prints the public half.
2. You add that line to the repository as a deploy key without write access (on GitHub: Settings → Deploy keys; the
   tool prints the page's address).
3. It checks that git can read the repository with the key, then clones over SSH and records the key in the clone's
   git config (`core.sshCommand`), so Update and the status line keep using it.

A deploy key reads one repository, can't push and belongs to no account, so a server that leaks it gives away less
than one holding an access token. It has no passphrase, because Update runs git with nobody there to type one: it's
protected by the server's file permissions only. The first connection records the git host's key in `known_hosts`
without asking; compare it with the host's published fingerprints if the network between them isn't trusted. To end
the server's access, delete the key on the repository.

**Before a public repository goes private.** A server cloned while the repository was public reads it over https
without a key, and its updates stop the day the repository turns private. Choose Deploy key
(`deploy/deploy.sh deploy-key`) first: it makes the same key, waits until you've added it to the repository, then
points the checkout's `origin` at the SSH URL with the key. Run again, it checks that the key still reads.

**By hand.** Copy `.env.production.example` to `.env`, fill in the domains, `SENTRY_DSN` and every secret
(`openssl rand -hex 32`), then:

```bash
docker compose -f compose.prod.yaml up -d --build
docker compose -f compose.prod.yaml ps   # app should turn "healthy"
curl https://<domain>/healthz            # {"status":"ok"}
```

**The first admin.** `pnpm db:seed` needs the source tree, which the image doesn't have. Sign up on the site, then
choose Make admin (`deploy/deploy.sh admin you@example.com`), or by hand:

```bash
docker compose -f compose.prod.yaml exec db \
  psql -U app -d app -c "update \"user\" set role = 'admin' where email = 'you@example.com';"
```

**Seed.** A new server's database has none of the old site's content. Seed loads it in two parts: All from the menu
(`deploy/deploy.sh seed all`) runs them in the order below, or choose one (`deploy/deploy.sh seed <part>`, each with
its own options). Every part skips what's loaded, so running it again carries on where it stopped. A change to the
seed data after that reaches the server through a deploy step (Deploy Steps below), not by seeding again.

**The pages.** The departments' and offices' pages need no seed: each is a document in the content store
(docs/frontend/page-content.md), and a page with none shows the starting one in its code (`src/content/`), people and
files included but without photos, which are added on the site. What an editor changes is stored and stays.

**The forms, phone book and calendar.** `/documents`, the offices' files, `/phonebook` and `/calendar` are empty until
loaded: Seed → Pages (`deploy/deploy.sh seed pages`, `pnpm db:seed:pages` bundled as `deploy/seed-pages.mjs`). A part
with rows is skipped; `--replace library` loads the library again from `src/db/pages/`. The phone book is loaded once
and then kept at `/admin/phonebook` ([phonebook.md](frontend/phonebook.md)): `--replace phonebook` would delete the
admin's edits. So is the calendar, at `/admin/calendar` ([calendar.md](frontend/calendar.md)): `--replace calendar`
would delete every semester the admin added or changed.

**The news archive.** `/news` lists what the home feed's sync has stored, which on a new server is only what the old
homepage shows. Seed → News archive (`deploy/deploy.sh seed archive`, `pnpm crawl:archive` bundled as
`deploy/sync-feed-archive.mjs`) reads the old site's listings (about 2,400 posts) and then every article's page: an
hour or more the first time. Stopping it is safe: the app's scheduled sync keeps the archive current and reads 20 more
article pages each run (docs/backend/home-feed.md → Archive).

**The home feed now.** Seed → Home feed (`deploy/deploy.sh seed feed`, `pnpm crawl:home` bundled as
`deploy/sync-home-feed.mjs`) reads the old homepage at once instead of waiting for the scheduled sync; `--refresh`
reads every listed article's page again, after a change to how articles are cleaned. It isn't part of All.

## HTTPS Certificates

`TLS_MODE` in `.env` picks where Caddy's certificates come from, for both domains (`deploy/Caddyfile`):

- **`auto`** (the default): Caddy gets them from Let's Encrypt and renews them. Ports 80 and 443 must be reachable from
  the internet, since Let's Encrypt checks the domains over them.
- **`files`**: your own certificate, in `certs/fullchain.pem` and `certs/key.pem`. Caddy can't renew it: replace it
  before it expires (the SSL status line turns yellow 30 days before).

To use your own, choose SSL certificate (or `deploy/deploy.sh cert <folder>`) and give the folder your CA sent. The
tool recognizes the files by their contents, not their names: the certificate for your domain, the private key that
matches it, and the intermediates that link it to a root. It checks that the certificate covers both `DOMAIN` and
`ERRORS_DOMAIN` (a wildcard covers one level: `*.example.com` covers `errors.example.com`, not
`errors.app.example.com`), that it hasn't expired, and that the chain verifies. Only then does it write the two files
(`chmod 600`, in the gitignored `certs/`) and reload Caddy. The folder is left as it was.

Use PEM or DER files (`.crt`, `.pem`, `.cer`, `.key`). A `.pfx` needs exporting first, and a password-protected key
decrypting; the tool prints the `openssl` commands. Never keep a certificate folder inside the repository: `.key`
and `.pfx` files are gitignored as a safety net, but a private key that reaches git has to be revoked.

Replacing an expiring certificate is the same step with the new folder. `deploy/deploy.sh cert auto` goes back to
Let's Encrypt.

## Error Tracking

The error viewer (`tools/error-viewer`, [logging.md](./backend/logging.md)) runs at `https://<ERRORS_DOMAIN>`. It has
to be public, because browsers send their errors there; everything but the event intake and `/healthz` needs a
sign-in with `ERROR_VIEWER_ADMIN_PASSWORD`.

The DSN is known before the first deploy: `SENTRY_DSN=https://<ERROR_VIEWER_PUBLIC_KEY>@<ERRORS_DOMAIN>/1`. Set it in
`.env` with the rest, and errors are reported from the start (the deploy tool sets it, and offers to fix it when it
doesn't match). The viewer also prints it in its log at startup
(`docker compose -f compose.prod.yaml logs error-viewer`). Changing it later needs a redeploy with `--build`, which
Settings → Apply does: the server reads it at startup, but the browser bundle has it baked in at build time.

Until `SENTRY_DSN` is set, nothing is reported; errors are still in the logs. The viewer keeps its SQLite file in the
`error-viewer-data` volume, separate from the app's backups. It deletes events older than 30 days or beyond the
newest 50 000, and the oldest ones once the file passes 1 GB (`ERROR_VIEWER_MAX_DB_MB` in `.env`, in MB), so it can't
fill the disk. Losing the volume loses error history, nothing else.

**Release.** Each build carries the commit it was made from (`APP_RELEASE`, set by the deploy tool for the build), and
the viewer shows it on every event: `release:<commit>` in its search box lists what one build reported. A build
started by hand has none unless you pass it: `APP_RELEASE=$(git rev-parse --short=7 HEAD) docker compose … build`.

**Browser stacks.** The app keeps its client source maps next to the built files, and the viewer reads them from the
app inside the stack (`SOURCEMAP_ORIGIN`) to show a browser error's stack as source files and lines. The maps hold the
source, so Caddy answers `404` for every `.map` path from outside, a trailing `/` included, since the app serves
the map there too (`deploy/Caddyfile`). Keep that rule if you change the Caddyfile, and add the same to any other
proxy you put in front of the app.

### Watching the Site

The error viewer is also the site's watcher ([README](../tools/error-viewer/README.md) → Watching). Each minute it
asks the app's `/healthz` (the app and its database) and the image store's; every five minutes it reads how full
Docker's disk is and counts the server errors and slow requests of the last ten minutes. Its **Watch** page, in the
viewer's top bar, shows each check, the limits, and the problems of the last 30 days with what was mailed.

| Problem                                                         | Severity      | Mailed                      |
| --------------------------------------------------------------- | ------------- | --------------------------- |
| The site or the image store not answering for 3 minutes running | severe        | at once, and when it's over |
| Docker's disk 95% full (`ALERT_DISK_SEVERE`)                    | severe        | at once, and when it's over |
| Docker's disk 85% full (`ALERT_DISK_WARN`)                      | worth knowing | in the daily summary        |
| More than 10 server errors in 10 minutes (`ALERT_LIMIT_ERRORS`) | worth knowing | in the daily summary        |
| More than 20 slow requests in 10 minutes (`ALERT_LIMIT_SLOW`)   | worth knowing | in the daily summary        |
| A new kind of error                                             | worth knowing | in the daily summary        |

A severe problem goes to every alert address, once, and a second mail says when it's over: never one a minute. The
**daily summary** goes to the first address at 08:00 Tehran time: each check now, the problems of the day, its
server errors and slow requests, and the kinds of error seen for the first time, each with its link. It also shows
the watcher is alive: a morning without one means the viewer, or its mail, is down. The limits are set with Email
alerts → Change the limits (below). They're where it starts: after the first week on the live site, compare them
with the viewer's real numbers and tune them, so they fire on trouble and not on a busy morning.

The mails leave the server, and an error's title can hold whatever its message held. Without email alerts the viewer
mails nothing, and problems show only on its page.

**Who watches the watcher.** The deploy tool's hourly check mails when the error viewer isn't running (Backups →
Being told). Neither can see the VM itself go off. A small script on another machine can, such as the off-site
backups' VM, if it has `curl` and a working `mail` command (mailutils, set up to relay). It mails once after two
failed tries in a row, ten minutes, and once when the site is back:

```sh
#!/bin/sh
# ~/watch-site.sh, run by cron every five minutes: */5 * * * * sh ~/watch-site.sh
site=new.hut.ac.ir
to=alerts@example.com
fails=$HOME/.watch-site-fails
if curl -fsS -m 20 "https://$site/healthz" >/dev/null; then
  if [ "$(cat "$fails" 2>/dev/null)" -ge 2 ] 2>/dev/null; then
    echo "https://$site answers again." | mail -s "[$site] Back up" "$to"
  fi
  rm -f "$fails"
else
  n=$(( $(cat "$fails" 2>/dev/null || echo 0) + 1 ))
  echo "$n" >"$fails"
  if [ "$n" -eq 2 ]; then
    echo "https://$site/healthz doesn't answer from outside the server." | mail -s "[$site] Down" "$to"
  fi
fi
```

### Alerts by Email

Alerts go by email from an account on a mail server: the university gives the site one. The error viewer mails what it
watches (Watching the Site above); the deploy tool mails its own: a scheduled job that failed, and what the hourly check
finds (Backups below). Both send over SMTP themselves, with no mail service in between, and the tool reads the settings
from `.env`, so its alerts go out with the error viewer stopped.

Set it up from the menu's **Email alerts** (`deploy/deploy.sh mail`), never by editing `.env`. It asks for the mail
server, its security (`starttls` on port 587, the usual one; `tls` on 465; `none` on 25, for a relay inside the network,
which never gets a password), the port, the account and its password, the address mail is sent from, and who gets it
(several addresses, separated by commas). It then sends a test mail, and saves the settings only once you say it
arrived; then it restarts the error viewer with them, which needs no Apply. Run again, it shows where alerts go and the
watcher's limits, and offers to change either, send another test mail, or turn them off. Set up offers it before the
first build, and the **Alerts** status line says whether they're on. `deploy/deploy.sh mail --test` sends a test mail
with the saved settings, from a script too.

The settings are `ALERT_SMTP_HOST`, `ALERT_SMTP_PORT`, `ALERT_SMTP_SECURITY`, `ALERT_SMTP_USER`,
`ALERT_SMTP_PASSWORD`, `ALERT_EMAIL_FROM` and `ALERT_EMAIL_TO`. The password is kept base64-encoded, so a `$`, `#`,
quote or space in it reaches the error viewer as typed (Compose would read them itself). The limits are
`ALERT_LIMIT_ERRORS`, `ALERT_LIMIT_SLOW`, `ALERT_DISK_WARN` and `ALERT_DISK_SEVERE`; while they're unset Compose gives
the viewer the defaults above. Without the settings, alerts show only in the logs, the status lines and the viewer's
Watch page.

## Package Registries

The images come from Docker Hub, but their builds download packages: npm packages from `registry.npmjs.org` (the app)
and Go modules from `proxy.golang.org` (the error viewer). Where one of them is blocked, the build doesn't fail fast:
pnpm retries for about ten minutes before it gives up. So before each build (Set up, Apply, Update) the tool checks
both from the server, which takes a few seconds:

- npm: a request to every IPv4 address of `registry.npmjs.org`. Every one, because a block can be partial (on one
  server, 2 of 12 answered): a single request could pass while pnpm, which spreads its downloads over all of them,
  hangs. IPv4, because builds run on Docker's network, which has no IPv6.
- Go: one large module zip, which `proxy.golang.org` hands over to `storage.googleapis.com`, the part that answers
  `403 Forbidden` where Google blocks the region. Small modules pass even there.

For one that doesn't answer, it offers a mirror and writes it to `.env`:

| Setting        | Mirror offered                   |
| -------------- | -------------------------------- |
| `NPM_REGISTRY` | `https://registry.npmmirror.com` |
| `GOPROXY`      | `https://goproxy.cn`             |

The build never needs jsDelivr, though `project.inlang/settings.json` names two inlang plugins there: the compiler
tries the CDN first and falls back to the copies committed in `project.inlang/cache/plugins/`
(`docs/frontend/i18n.md`).

Both mirrors are run by third parties in China, so the tool asks instead of switching by itself. Packages are still
checked against the hashes in `pnpm-lock.yaml` and `go.sum`, so a mirror can't swap one. Without a terminal (cron), it
stops before the build and names the setting to add. Once a setting has a value, it isn't checked again: to keep the
default source and skip the check, set it to the default (`NPM_REGISTRY=https://registry.npmjs.org`,
`GOPROXY=https://proxy.golang.org,direct`).

Another mirror works too: set it in `.env` (Settings: edit `.env`, then apply). `NPM_REGISTRY` goes without a trailing
slash, and an npm mirror must also answer corepack's lookup of pnpm itself (`/pnpm/<version>`), which
`mirror-npm.runflare.com` doesn't. If a build still fails on a download, the tool names the setting to add.

## Updating

Choose Update (`deploy/deploy.sh update`). It stops if files on the server were changed (`git pull` could clash with
them). Then it fetches and shows what would arrive, before anything is changed:

- the new commits (the newest 15, and how many more), and a warning when they hold a database migration, which a
  roll back of the app doesn't undo;
- the deploy steps that would run after the build: the ones the commits add and the ones this server still owes
  (Deploy Steps below);
- whether there's room: under 2 GB free on Docker's disk, or less than twice the newest dump free in the backups'
  folder, it lists what takes the space (Docker's build cache and unused images, the backups) and offers to clear
  Docker's leftovers. A build that runs out of disk halfway is harder to read than this.

On a terminal it then asks "Update now?"; `update --yes` skips the question, and without a terminal (cron) there is
none, though too little space still stops it. If the repository refuses the server, it says so and, for a private
repository, prints the deploy key to add again (First Deploy above). After the question it dumps the database
(`db-<time>-pre-update.dump`: a migration can't be undone by going back a commit), pulls, then hands over to the pulled
copy of the tool, which checks `.env` (Settings below), rebuilds, replaces the app without downtime (below) and removes
the stack's old images (only its own). The pulled copy, because its settings registry knows the variables the new
commits added: they're added to `.env` and filled in or asked for before the build. Without a terminal (cron), a new
value it can't generate stops the update after the pull and before the build, naming the variable: the app that was
running keeps running. By hand:

```bash
git pull
docker compose -f compose.prod.yaml up -d --build
```

By hand, Compose builds the new image, runs `migrate` and `storage-init`, and starts the new app container only once
both have succeeded; expect a few seconds of downtime while the app container is replaced.

**Without downtime.** Update and Apply replace a healthy app the way
[docker-rollout](https://github.com/wowu/docker-rollout) does, without installing it:

1. Build the images. A failed build changes nothing.
2. Update every other service (`up --no-deps`, so Compose leaves the app alone), then run `migrate` and
   `storage-init` on the new image. A failing migration stops here: the database is unchanged (pending migrations run
   in one transaction) and the old app keeps serving.
3. Start a second app container on the new image beside the old one, and wait for it to turn healthy. Caddy proxies
   to `app`, which Docker's DNS resolves to both, and retries a request that can't connect for up to 5 seconds
   (`lb_try_duration` in `deploy/Caddyfile`).
4. Stop and remove the old container. On SIGTERM it stops taking requests and gets 25 seconds to finish the ones it's
   serving (`SERVER_SHUTDOWN_TIMEOUT` in `compose.prod.yaml`; Docker kills it after `stop_grace_period`, 30 seconds).

A new container that doesn't turn healthy within 3 minutes is removed, its last log lines are printed, and the old one
keeps serving. The migrations it ran stay applied; the pre-update dump has the database from before them. When the app
isn't running (the first deploy, or after a crash), the tool starts the whole stack at once instead. The deploy also
reloads Caddy, which picks up an edited `deploy/Caddyfile` without dropping connections; Compose wouldn't, since the
Caddyfile is a mounted file. The error viewer is restarted in place when its image changes, so it's down for a few
seconds.

## Deploy Steps

Update brings code and migrations, never data the database already holds. A commit that needs a command on the server
(the phone book in `src/db/pages/` loaded again, the home feed read again after a parsing fix) carries it as a step
file in `deploy/steps/`, and every deploy runs the steps this server hasn't run yet, after the new app is healthy. The
file format is in `deploy/steps/README.md`, and which change needs which command in the `how-update-server` skill;
when steps run, what happens when one fails and how a new server starts are in [deploy-tool.md](./deploy-tool.md) →
Deploy Steps.

A commit that changes a path listed in `deploy/steps/needs-step.txt` must add a step, or say `Deploy-Step: none` on a
line of its message when the server should keep its data; the `commit-msg` hook checks. Rolling back doesn't undo
steps: the data they loaded stays.

## Rolling Back

Every build tags the app's image with the commit it was built from (`template-app:381286c`), and the newest three are
kept (`KeepVersions` in `tools/deploy/internal/stack`); older tags are removed after each deploy, never the running one.
The build cache is trimmed then too, to its 3 GB most recently used (`BuildCacheKeep`), so repeated builds don't fill
the disk. Only `app` builds the image; `migrate` and `storage-init` run the one it built. Choose Roll back
(`deploy/deploy.sh rollback [<version>]`), pick a version, and the tool points the image Compose runs at it and
replaces the app the way Update does, without downtime (an app that's down is simply recreated). It takes seconds:
nothing is built.

Only the app goes back. The checkout, `.env`, the other services and the database stay as they are, and the App status
line turns yellow (`381286c  healthy  (the checkout is 9e5efa5)`) until the checkout runs again. The next Update or
Apply builds and deploys the checkout, so push the fix (or revert the commit) first. Rolling back to the checkout's own
version undoes a roll back.

**The database.** The old version runs on the database as the newer version's migrations left it. That works as long
as they only added things (the two-deploy rule in Database Changes below). When it doesn't, the tool offers the dump
Update took when that version was replaced (the oldest `db-*-pre-update.dump` newer than its image) and restores it
after you type the domain, the same as Restore: the database becomes exactly what the dump holds, without the tables
and the migration history the newer version added, so the next Update applies those migrations again. Everything
written since that dump is lost, so it's off by default.
Without a terminal it only prints the restore command.

## Settings (.env)

`.env` holds the deployment's settings, read by Compose. Choose Settings (`deploy/deploy.sh env`) to check it, edit it
and apply the edit; Set up, Update and Apply run the same check before every build. What the check tidies, fills in
and asks for is in [deploy-tool.md](./deploy-tool.md) → Settings (.env).

### Adding a Variable

A variable the deployment sets goes in four places: `src/env.server.ts` (its schema), the service's `environment` in
`compose.prod.yaml`, `.env.production.example` (with a comment saying what it is), and the deploy tool's settings
registry (`Registry` in `tools/deploy/internal/settings/settings.go`), with the kind that says how the tool gets a
value. Then rebuild the tool (`pnpm deploy:build`, [deploy-tool.md](./deploy-tool.md) → How it's built) and commit the
binary with the rest:

- **Required and can't be generated** (a domain, a third-party API key, an external URL): it must be asked for. Use an
  asking kind (`domain`, `required`, `url`) and add a check to `Validate` (`validate.go`, next to the registry) when a
  value can be wrong in a way worth catching early. Set up, Update and Settings then ask for it instead of the deploy
  failing inside Compose with `set X in .env`.
- **Can be generated or has a default**: an entry of the right kind (`secret:<bytes>`, `password:<n>`, `enum:<a,b>`,
  `int`, `default`, `optional`) is all it needs.

Scope `Script` is for variables Compose doesn't read. A variable left out of the registry still gets asked for when
it's empty, but with a warning that the registry misses it.

## Database Changes

Every schema change ships as a migration: generate it into `drizzle/`, apply it locally with `pnpm db:migrate`, and
commit it with the code that needs it. The rules are in [backend/architecture.md](./backend/architecture.md) →
Database. Production runs exactly these files, through the `migrate` job.

Generated SQL can't move data, so for a rename or a backfill, edit the generated file before committing it (or start an
empty one with `pnpm db:generate --custom`).

The old app keeps running while `migrate` applies a new migration, and keeps serving beside the new one until the new
one is healthy (Updating above). A migration that drops or renames something the old code still reads can fail its
requests in that window. For a busy app, split
such changes over two deploys: first add the new shape and ship code that uses it, then remove the old shape.

## Rate Limiting

The app limits requests per visitor address (`docs/backend/architecture.md` → Rate limiting). Caddy sends the address
in `X-Real-IP` (`deploy/Caddyfile`). The header can be trusted because the app publishes no port, so a visitor can't
reach it without Caddy replacing what they sent. Keep it that way: publishing the app's port would let anyone choose
their own address.

If a production request arrives without the header, the app lets it through without a limit rather than putting every
visitor in one bucket. It reports the problem by changes of state, not per request:

| Log line (`module: "rate-limit"`)                | Level | When                                                                         |
| ------------------------------------------------ | ----- | ---------------------------------------------------------------------------- |
| `client address missing: rate limiting is off …` | error | The first such request. Also sent to the error viewer.                       |
| `client address still missing …`                 | warn  | Every 5 minutes while it lasts, with `requests` counted since the last line. |
| `client address visible again …`                 | info  | The first request with the header after an error was logged.                 |

After fixing the proxy, open any page through it and look for the `visible again` line. Another error or warning
means it isn't fixed. Errors are limited to one per 5 minutes: if addresses go missing again within 5 minutes of the
last error, the new error is logged once those 5 minutes have passed. The Docker healthcheck calls `/healthz` directly
with no header, which is fine: `/healthz` isn't limited.

## Health Check

`GET /healthz` (`src/routes/healthz/`) answers 200 when the app can query Postgres and 503 otherwise, with a 2-second
limit. Docker polls it every 10 seconds; point an uptime monitor at it too. Storage isn't part of the check: an S3
problem only breaks uploads, and a restart wouldn't fix it. Healthy probes are left out of the app's request log.

## Logs

```bash
docker compose -f compose.prod.yaml logs -f app      # one JSON object per line (docs/backend/logging.md)
```

Errors and slow requests are easier to read in the error viewer (Error Tracking above); the logs keep every request. Docker
rotates every service's log at 10 MB, keeping five files.

## Backups

Choose Back up, then database + media, database only, or media only, and the folder (remembered in `.env` as
`BACKUP_DIR`; `./backups` by default, gitignored). Each run keeps the newest `BACKUP_KEEP` (14) of each kind.

- **Database:** `db-<time>.dump`, from `pg_dump -Fc`. The site keeps running.
- **Media:** `media-<time>.tar.gz`, the `seaweedfs` volume, with the uploaded images and files. The store is stopped
  while it's copied, so the copy is consistent; images and files don't load for that time.

**Nightly backups.** Each run of the tool makes one backup and exits; cron, which every Linux server already has,
runs it on a schedule. `deploy/deploy.sh schedule on` (the Schedule action; Set up offers it) writes these jobs into
your crontab, in the server's time zone (`date` shows it), and `schedule off` removes them:

| When              | Job              | What it does                                                  |
| ----------------- | ---------------- | ------------------------------------------------------------- |
| Every night 03:00 | `backup --db`    | A database dump. The site keeps running.                      |
| Fridays 04:00     | `backup --media` | The store's volume. Images and files don't load meanwhile.    |
| Sundays 03:30     | `verify`         | Restores the newest dump into a test database.                |
| Every hour        | `check`          | Looks for trouble nobody is watching for (Being told, below). |

The media backup stops the store while it copies, which is why it's weekly; the store holds the only copy of uploaded
photos and files, so the job matters as much as the nightly one.

Cron has no terminal, so the tool asks nothing: it writes to `BACKUP_DIR` and keeps the newest `BACKUP_KEEP`. The
jobs' output goes to `cron.log` in the backups' folder. The Schedule status line is yellow while nothing is
scheduled, and Last backup turns yellow when the newest backup is older than two days (a week without a schedule).
The usual reason for a job that fails is a user who can't reach Docker: add the user to the `docker` group, or run
`schedule on` as root. A server that had the two backup lines pasted into its crontab by hand, before the tool kept a
schedule, should lose them once `schedule on` has run (it names them), or the backups run twice.

**Tested backups.** A backup that has never been restored is a guess. Test a backup (`deploy/deploy.sh verify`)
loads the newest database dump into a database of its own, `app_verify`, counts the tables and rows that arrived, and
drops it again; the live database isn't touched and the site keeps running. The schedule runs it every Sunday, half
an hour after that night's dump, and a dump that doesn't restore fails the job, which mails the alert addresses. The
Last backup line says when a restore was last tested ([deploy-tool.md](./deploy-tool.md) → Testing a Backup).

**Being told.** With email alerts set up (Alerts by Email above), the tool mails the alert addresses when a scheduled
job fails, and when the hourly check finds the error viewer down, no recent backup, a disk 90% full that isn't
Docker's (the viewer watches that one), or your own certificate within 30 days of running out. The app is the
viewer's to watch, within minutes (Watching the Site above). The check speaks when what it finds changes, not every
hour, and sends an all-clear when it's over. Test the mail with `deploy/deploy.sh check --test`. Without email alerts,
the same shows only in `cron.log` and the status lines. The check runs on the server, so it can't report a server
that's off: Watching the Site has the few lines for a machine outside it.

**Off-site copies, optional.** The backups above are on the server's own disk, so losing the server loses them with
it. The university's Veeam backs up the whole VM, which covers a lost server; off-site copies are for getting the
database or the media back alone, without rolling the VM back. Choose Off-site backups (`deploy/deploy.sh offsite`) to
have every backup copied to an S3-compatible bucket somewhere else: here, SeaweedFS on another of the university's
VMs; Backblaze B2, Cloudflare R2, AWS S3 or MinIO work the same. Create a private bucket there, and keys that may read,
write and delete in it. The tool asks for the endpoint, the bucket and the keys, writes, lists, reads and deletes a
test file, and only then saves them to `.env` (`BACKUP_S3_*`). From then on:

- Each Back up, by hand or from the schedule, uploads what it made under `<DOMAIN>/` in the bucket, and removes all but
  the newest `BACKUP_S3_KEEP` (30) of each kind there. Several projects can share a bucket.
- A copy of `.env` goes along as `<DOMAIN>/env.age`, encrypted with `BACKUP_ENV_PASSWORD`. `.env` holds what nothing
  else does (the database password, the keys sessions are signed with), and after a lost server that password is the
  only way to read the copy: keep it in a password manager, not only on the server. The tool can generate it, and
  shows it once. `age -d env.age` reads the file on any machine with [age](https://age-encryption.org).
- The dumps and archives are uploaded as they are, not encrypted, so the bucket must stay private.
- An upload that fails doesn't undo the backup: the file is still on the server, the command fails, and from cron the
  alert addresses are mailed. The Off-site status line shows when a backup last reached the bucket, and the hourly
  check reports it once that's older than two days (a week without a schedule).

The dumps taken before an Update, a restore or the database browser stay on the server only. A whole server
comes back from the bucket with Recover (Moving to a New Server below).

**Restore.** Choose Restore, pick a backup, and type the domain to confirm. With off-site backups on, the list also has
the backups only the bucket still holds, marked "off-site"; picking one downloads it into `BACKUP_DIR` first. A database
restore first dumps the current database (`-pre-restore`), stops the app, loads the dump into a new, empty database,
gives that one the live database's name and starts the app again. The result is exactly what the dump holds: a table
added after the dump was taken is gone, with its line in the migration history, so the next deploy creates it again. A
restore that fails leaves the database as it was. While the dump loads, both copies are on the disk. A media restore
offers to back up the current media first, then replaces the volume's contents. Without a terminal:
`deploy/deploy.sh restore <file> --confirm <domain>`, where `<file>` is a path, or the name of a backup in
`BACKUP_DIR` or in the bucket.

By hand:

```bash
docker compose -f compose.prod.yaml exec -T db pg_dump -U app -Fc app > "backup-$(date +%F).dump"
# restore, with the app stopped: an empty database first, so nothing newer than the dump is left in it
docker compose -f compose.prod.yaml stop app
docker compose -f compose.prod.yaml exec -T db psql -U app -d postgres \
  -c "DROP DATABASE app WITH (FORCE)" -c "CREATE DATABASE app"
docker compose -f compose.prod.yaml exec -T db pg_restore -U app -d app --no-owner < backup.dump
docker compose -f compose.prod.yaml start app
```

## Moving to a New Server

A VM that's lost comes back first from the university's Veeam backup of it. With off-site backups on (Backups
above), a server can also be rebuilt from the bucket: when Veeam's copy is too old or gone, or to move the site to
another VM. The new server needs what a first deploy needs (First Deploy above), plus three things from outside it:
the bucket's endpoint and keys, and the password of `.env`'s copy (`BACKUP_ENV_PASSWORD`).

```bash
git clone <repo> hut && cd hut
deploy/deploy.sh          # choose Recover (deploy/deploy.sh recover)
```

Recover asks for the bucket and the password, shows the newest database dump and media archive it found, and after
a yes writes `.env`, loads both, and builds and starts the stack ([deploy-tool.md](./deploy-tool.md) → Recovering a
Server). The site comes back as it was when those backups were made:

- **The secrets are the old ones**, so accounts keep working and nobody is signed out.
- **What was written after the backups is gone.** With the nightly schedule that's up to a day of the database and
  up to a week of uploaded photos and files.
- **The error viewer starts empty.** Its reports aren't backed up.
- **Certificates are new.** Caddy gets them from Let's Encrypt once the DNS records point at the new server; your
  own certificate files have to be copied over, and Recover asks for their folder.
- **The schedule is new.** Cron's jobs belong to a server; Recover offers them at the end.

**A planned move.** While the old server still runs, lose nothing by taking the backups last:

1. On the old server, stop the app so nothing is written any more:
   `docker compose -f compose.prod.yaml stop app`.
2. Still there: `deploy/deploy.sh backup --all`, which copies a fresh dump, archive and `.env` to the bucket.
3. On the new server: Recover.
4. Point the DNS records of both domains at the new server.
5. On the old server: `deploy/deploy.sh schedule off` and `docker compose -f compose.prod.yaml down`. Two servers
   with the same domain upload into the same folder of the bucket, and the old one's backups would push the new
   one's out.

**Without a copy of `.env` in the bucket**, the old server's secrets have to come from your own copy of `.env`: put
it in the new checkout, then run `deploy/deploy.sh recover`. Without any copy, the database can still be restored
into a server set up from nothing (Set up, then Restore both backups), with new secrets: everyone is signed out.

Recover is worth trying once before it's needed, on a spare VM: it's the only test of the whole way back.

## Before Going Live

- Turn on email verification and password reset once the project can send email (`src/lib/auth.server.ts`).
- Add a Content-Security-Policy in the app (the inline theme script in `__root.tsx` needs a nonce or hash). Its
  `connect-src` must allow `https://<ERRORS_DOMAIN>`, or browser errors can't be reported. Caddy sets the other
  security headers. The directives it needs are in [hardening.md](./hardening.md).
- Set the site's name, description and link-preview image in `src/lib/site.ts`, and check `/sitemap.xml` lists every
  public page ([seo.md](./frontend/seo.md)).
- Turn the schedule on (`deploy/deploy.sh schedule on`), set up email alerts and test them
  (`deploy/deploy.sh check --test`), and, if a bucket away from the server is wanted, turn on off-site backups
  (`deploy/deploy.sh offsite`), with the password of `.env`'s copy kept somewhere that isn't the server (Backups
  above).
- Go through [hardening.md](./hardening.md) (shared rate limits behind IPv6 or a CDN, the CSP) and fix each item or
  note why it doesn't apply.
