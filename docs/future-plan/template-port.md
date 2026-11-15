# Template Port

Bringing what `../template-start` gained since 2026-10-30 into this site, before the Small CMS's last tools
([cms/cms-plan.md](cms/cms-plan.md) → Build Order). Written 2026-11-14. Parts 1 to 6 are done (2026-11-15); part 7
is next.

## Why

This site started from the template, and the template has moved on: security fixes, an error viewer that can't be
filled up, backups that run by themselves, are tested and leave the server, a way to rebuild a lost server, and a
job queue. Three things make them matter more here than in a new project:

- **The database is the site now.** Every page's text, the articles, the forms and their answers live only in
  Postgres and the image store. Today a backup happens before an update or by hand, and stays on the same disk.
- **It's public and named.** `new.hut.ac.ir` is the university's site, so the sign-in redirect and the unlimited
  `/rpc` body are real exposures, not theory.
- **Its timers run twice during a deploy.** The home feed's sync, the article schedule and the media cleanup are
  in-process timers, and for a moment the old and new containers both run them.

## Rules

- **Port the behaviour, never the file.** This site's copies have drifted (the deploy tool has the seed and step
  commands, the media service the article and page uploads, the handler more procedures). Read the template commit,
  then make the same change on this site's code. Copying a file over ours loses what's ours. **Why:** a copied file
  passes review because it looks right, and fails where the two differ.
- **One part, one commit, deployable alone,** in the order below. **Why:** a part that misbehaves on the server is
  reverted alone, and each deploy changes one thing to watch.
- **Docs move with the code.** Each commit updates the docs the template commit changed (`deployment.md`, the deploy
  tool's own manual, `logging.md`, `jobs.md`, `architecture.md`) and keeps what's this site's own (seeds, deploy steps,
  the home feed). The `how-update-server` skill and `CLAUDE.md` change in the same commit when what they say changes.
  **Why:** the docs are how the next person, or the agent, finds the rule; a rule only in the code is lost.
- **The push order stays.** These commits go after the flat pages' table drop, and the pending push keeps its two
  parts ([README.md](README.md) → Push and deploy). **Why:** the drop is only safe once the server has run the moves.
- **Checked as the template checked it:** `go test` for the tools, the integration tests the commit added, and the
  new deploy commands run once against a local stack before the server sees them.

## Parts

| #   | Part                       | Template commits                                                                         | Where it lands here                                            |
| --- | -------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 1   | Security                   | `1ac894f`                                                                                | `search-params.ts`, `/rpc` handler, rate limit, media, DB pool |
| 2   | Error viewer               | `c193afc`                                                                                | `tools/error-viewer/`, Caddy, `.env`, `logging.md`             |
| 3   | Node 26 and dev defaults   | `c843178`, `2afe3f0` (all but CI), `fc62e0e`                                             | Dockerfile, `.nvmrc`, `compose.dev.yaml`, scripts, hooks       |
| 4   | Deploy tool: backups       | `9043d1a`, `8fe81aa` (docs split), `79e1dea`, `44355fe`, `e770082`, `ea50c21`, `81c7154` | `tools/deploy/`, `deployment.md`, a new `deploy-tool.md`       |
| 5   | Background jobs            | `0770be0`                                                                                | pg-boss; media, home feed sync, article schedule               |
| 6   | Time zones in the database | `9d55ebd` (its migration only)                                                           | Every `timestamp` column becomes `timestamptz`                 |
| 7   | Watching the site          | none: ours, on the error viewer                                                          | `tools/error-viewer/`, the deploy tool's check, `logging.md`   |

Left for later or out:

- **CI and browser tests in CI** (`2afe3f0`'s workflow, `39fe4eb`, `c9526b6`): with the studio, when the agent starts
  pushing to `main` and a check outside the box is worth having ([cms/cms-plan.md](cms/cms-plan.md) → Decisions).
- **Alerts to a chat bot** (the template's `ERROR_VIEWER_NOTIFY_URL`): email instead, here (Alerts by Email); a bot is a
  later option ([README.md](README.md) → Later).
- **The note feature's changes** (`9d55ebd`): the template's example, still here but no feature of the site. Only its
  generic fixes come along, inside the parts above (`FORBIDDEN`'s own message, a malformed body logged as the client's
  error, `aria-describedby` on form errors).
- **`7e133d3` (package updates):** a fresh `pnpm up` here instead, as its own commit, when one is due.

### 1. Security

The template's fixes, each to its place here:

- **Sign-in redirect:** check the path a browser would resolve, so `/.//host` and `/<tab>/host` can't send someone to
  another site (`src/lib/search-params.ts`, with its test).
- **`/rpc` before it's read:** refuse other origins, rate-limit, and cap the body before oRPC decodes it. The cap is
  1 MB, and the upload size for upload procedures: here `media.upload`, `articleDraft.uploadPhoto`,
  `articleDraft.uploadFile` and `page.file`, the last two up to `FILE_MAX_BYTES`, not the image limit.
- **Rate limit:** an IPv6 /64 counts as one client.
- **Uploads:** a cap on one user's unattached uploads, and a cleanup that clears the whole backlog in one run.
- **Database pool:** connection, statement and idle-in-transaction timeouts. Check them against the slowest real query
  first: the archive listing and a department page's first load.

### 2. Error Viewer

Storage capped (an event at 256 KB, the database at `MAX_DB_MB`, so the public key can't fill the disk), sign-in
limited per address before the body is read, sign-out that revokes, and a retried batch insert. Its features: the build
commit as the release (`APP_RELEASE`, set by the deploy tool), "Group alike", browser stacks mapped to source from the
client source maps (which Caddy refuses to outsiders), and an alert for each new kind of error, sent by email here
([Alerts by Email](#alerts-by-email)) where the template posts to a chat. Each new variable goes through all four
places ([deployment.md](../deployment.md) → Adding a Variable).

### 3. Node 26 and Dev Defaults

The Dockerfile's `node:24-slim` becomes `node:26-slim`, with `.nvmrc` and `engines` (this machine already runs 26).
Then the template's safer defaults: Postgres and S3 bound to `127.0.0.1` in `compose.dev.yaml`, the `check`,
`services:down` and `db:reset` scripts, hooks installed only inside a repository, the message files checked on commit
and by `pnpm lint` (the template's `scripts/i18n-check.mjs` from `c6c911e`, without the plugin check, which comes with
part 4's build without jsDelivr), build-only packages in `devDependencies`, and `.gitattributes`, `.dockerignore`.

### 4. Deploy Tool: Backups

In the template's order, each a commit with its rebuilt `deploy/bin/`:

1. **A lock and a clean restore** (`9043d1a`): two actions can't run at once, and a restore starts from an empty
   database.
2. **The manual split** (`8fe81aa`): the deploy tool's own manual moves out of `deployment.md` into `deploy-tool.md`,
   keeping our seed and step commands.
3. **A deploy key** (`79e1dea`): the server clones with a read-only key of its own, so the repository can go private
   (the user's plan) without a personal token on the server. Ours adds a Deploy key action
   (`deploy/deploy.sh deploy-key`) that moves the server's existing https clone onto a key, which the template,
   cloning fresh, doesn't need.
4. **The schedule** (`44355fe`, with `56996a1`, which put back what it cut from `deployment.md`):
   `deploy/deploy.sh schedule on` writes cron jobs: the database every night, the image store weekly, a restore test on
   Sundays (with step 6), and an hourly check (app down, no recent backup, disk 90% full) that mails an alert
   ([Alerts by Email](#alerts-by-email)).
5. **Off-site copies** (`e770082`), **optional:** every backup also goes to an S3-compatible bucket elsewhere, with
   `.env` encrypted beside it (`BACKUP_ENV_PASSWORD`). Here the bucket is SeaweedFS on another university VM. It stays
   optional, and the tool works the same without it, because the university's Veeam already backs up the VMs
   themselves; the copies are for a restore of the database alone, without rolling a whole VM back.
6. **Tested backups and the update preview** (`ea50c21`): `verify` restores the newest dump into a test database;
   `update` shows the commits it brings before it runs.
7. **Recovering a server** (`81c7154`): a new server rebuilt from the off-site copies.

On the server afterwards, from the deploy tool's menu: Email alerts, Schedule on, Off-site backups once the VM's
bucket exists, then Test a backup to see a restore work, and the deploy key before the repository goes private. This
replaces the open "weekly media backup to cron" item in [README.md](README.md).

### 5. Background Jobs

pg-boss, queued in the app's own Postgres (`docs/backend/jobs.md`, new): retries with a growing wait, schedules that
fire once however many containers run, and a job queued in the same transaction as the rows it follows. Moved onto it:

| Today                                                                         | As a job                                              |
| ----------------------------------------------------------------------------- | ----------------------------------------------------- |
| `discardMedia` after a commit (pages, page names, articles, general pictures) | `media.discard`, queued inside the transaction        |
| The media cleanup timer (`src/orpc/media/cleanup.server.ts`)                  | `media.cleanup`, hourly                               |
| The home feed's 30-minute sync (`src/orpc/home-feed/`)                        | `home-feed.sync`, every 30 minutes, until the cutover |
| The article schedule's minute timer (`schedule.server.ts`)                    | `article.publish-due`, every minute                   |

`discardFile` (a page's or an article's PDF) gets the same treatment: `releaseFile` queues `file.discard` in the
transaction. `docs/backend/home-feed.md` and `article-editor.md` say how their timers run; both change. Ours on top
of the template: `quiet` on a job that runs every minute, and `HOME_FEED_SYNC_MINUTES` limited to a part of an hour,
since it's a cron line now.

### 6. Time Zones in the Database

Every `timestamp` column (40 of them) becomes `timestamp with time zone`, read as UTC on the way (`USING ... AT TIME
ZONE 'UTC'`), as the template's migration does. **Why bother:** a database or session set to another zone would
otherwise shift every stored time, silently. The migration rewrites `feed_article` (the whole archive, 11 MB in
development), so it runs in its own deploy, with a dump first, as `update` already takes.

Done (2026-11-15) as `drizzle/0017_time-zones-and-indexes.sql`, with the rest of the template commit's time-zone and
index fixes, since they are the same subject:

- **`countAnswersPerDay`** read `created_at at time zone 'UTC'` first, right only for a zoneless column; it now asks
  for Tehran's day directly.
- **Dates on the page** weren't in one zone after all: `formatDate` used the machine's, so the server (UTC) and a
  browser in Tehran printed different days for an `updatedAt` late in the evening. `APP_TIME_ZONE` (`Asia/Tehran`)
  is now the default of every date helper in `src/lib/locale.ts`, as in the template.
- **Indexes on foreign keys whose parent rows get deleted:** the template's two (`media.uploaded_by`,
  `note.image_media_id`) and ours to `media`, `general_image` and `feed_article` (page meta, general pictures,
  articles' general picture, draft assets, a draft's live row).
- Left out, as planned: the note feature's paging and its millisecond `created_at` for the cursor; nothing here pages
  by a time.

### 7. Watching the Site

The error viewer becomes the site's watcher and the one place alerts are sent from (the user, 2026-11-14). It already
runs all the time and receives every error and slow request, so it adds what it doesn't see yet and decides when
something is bad enough to tell someone. Its own part, after 2 and 4, which bring the mail sender and its settings.

What's settled:

- **The error viewer watches and mails;** a separate service would only ask it for the same data.
- **The deploy tool's hourly check stays, smaller:** the backups, and the error viewer itself, mailing on its own when
  the viewer is down, so the watcher is watched.
- **The VM being off can't be seen from inside it.** Optional: a few lines of cron on the off-site VM that ask the
  site's `/healthz` and mail when it doesn't answer.
- **One mail per problem,** and one when it's over, never one a minute. A daily summary shows it's alive.
- **The error viewer's page shows the state:** what's being watched, what's wrong now, and what was sent.

What's checked and when it's severe (the user agreed these, 2026-11-14):

| Decision                 | Value                                                                                               |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| What's checked           | `/healthz` (app, database, image store); disk; error rate; slow requests; backups (the deploy tool) |
| How often                | `/healthz` each minute; the rest every 5 minutes                                                    |
| Down                     | `/healthz` failing 3 minutes running                                                                |
| Too many errors          | More than 10 server errors (5xx) in 10 minutes, or one new kind of error                            |
| Too slow                 | More than 20 slow requests in 10 minutes (slow is over `LOG_SLOW_REQUEST_MS`, 1 s by default)       |
| Disk                     | 85% full warns, 95% is severe                                                                       |
| Severe vs. worth knowing | Severe (down, disk 95%, a failed backup) mails at once; the rest go in the daily summary            |
| Who gets which           | Severe to everyone in the list; the summary to the first address                                    |
| Quiet hours              | None: the site is small, and a severe mail at night is the one that matters                         |
| Where the limits are set | The deploy tool's Email alerts action, beside the addresses, with these as defaults                 |

These are where it starts. After its first week on the live site, compare them with the error viewer's real numbers
(slow requests and errors per hour) and tune them, so they fire on trouble and not on an ordinary busy morning.

### Alerts by Email

The template sends its alerts (a failed scheduled job, the hourly check's findings, a new kind of error) to a chat
bot. Here they go by email, the one channel the admin and we already read (the user, 2026-11-14). The university's
mail server gives the site an account; everything else is ours to build, since nothing here sent mail. Part 2 brought
the error viewer's sender and the Email alerts action below; part 4 adds the deploy tool's own alerts, which use the
same settings; what's watched is part 7.

- **Sending is ours.** The error viewer sends the alerts (part 7), and the deploy tool its own few, over SMTP (Go's
  `net/smtp`, with STARTTLS or TLS as the server asks), with no mail service in between. **Why the deploy tool too:**
  its alerts (a failed backup, the error viewer down) matter most when the rest is broken, so they can't go through it.
- **Set up from the deploy tool, never by editing `.env`.** A menu action, **Email alerts** (`deploy/deploy.sh mail`),
  asks for the server, port and security, the account and its password, the sender address and the recipients
  (several allowed), sends a test mail, and saves them only once it arrives (`ALERT_SMTP_*`, `ALERT_EMAIL_FROM`,
  `ALERT_EMAIL_TO`). Run again, it shows what's set and changes or removes it. Set up offers it, and the status
  screen shows whether alerts are on. `deploy/deploy.sh mail --test` sends another test mail.
- **Without it,** alerts show only in `cron.log` and the status lines, as the template's do without a chat.

The off-site bucket is set up the same way, by the template's **Off-site backups** action (`deploy/deploy.sh
offsite`): it asks for the VM's endpoint, the bucket and the keys, tests them, and only then saves them.

## Decided

The user's answers, 2026-11-14:

1. **Off-site backups:** a SeaweedFS bucket on another university VM, and optional: Veeam already backs up the VMs.
   Its address and keys are entered through the deploy tool's Off-site backups action.
2. **Alerts:** by email, through an account on the university's mail server; the sending is built here, and the
   settings are entered through the deploy tool (Alerts by Email). A chat bot is a later option
   ([README.md](README.md) → Later).
3. **The repository** is public now and will go private, so the deploy key comes along (part 4).
4. **Part 6:** yes, now.

## Before the Server Steps

Nothing blocks building. Before parts 2 and 4 run on the server: the mail account from the university's mail server,
and, if off-site copies are wanted, the VM with SeaweedFS's S3 gateway and a bucket for the backups.
