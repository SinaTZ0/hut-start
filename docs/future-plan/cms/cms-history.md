# CMS History

How the CMS got where it is: what was tried, measured and decided along the way. Read it for the why behind a rule in
[cms-plan.md](cms-plan.md); the plan is what's next, [../../studio.md](../../studio.md) is how the studio works now.
Newest last.

## The Prototype

`../sdk-page-builder` (the project next to this one) is a working studio, built as the studio's prototype: chat beside
a live preview, one Docker box per chat holding the page project and the agent, the DeepSeek Harness (`dsh`) driven
through its TypeScript SDK, a gateway that adds the model key on the way out so it never enters a box, a commit per
turn, and a `look` skill that screenshots the page. Its `docs/plan.md` marks what was a shortcut for a local prototype
(no auth, SQLite, internet in the boxes) and its `docs/progress.md` what was tried and measured. The studio started
from it (the user, 2026-11-14): where it and the plan differed, the prototype won. The internet in the boxes stayed,
without private addresses.

## Build Order So Far

1. **Admin login and admin area.**
2. **Edit mode,** on every page ([page-content.md](../../frontend/page-content.md)).
3. **Page metadata** (`/admin/pages`, [pages.md](../../frontend/pages.md#what-the-admin-chooses)).
4. **The Small CMS:** articles with general pictures and the hero ([article-editor.md](../../frontend/article-editor.md)),
   forms ([form-builder.md](../../frontend/form-builder.md)), then one commit each (2026-11-15): the inbox
   ([inbox.md](../../frontend/inbox.md)), the phone book ([phonebook.md](../../frontend/phonebook.md)) and the calendar
   ([calendar.md](../../frontend/calendar.md)).
5. **The studio** (the user, 2026-11-14: last):
   1. **Server access** (2026-11-15, the user): the server reaches DeepSeek, OpenAI and GitHub (Reference, below).
   2. **The test run** (2026-11-15, below): is DeepSeek's work on this repo worth our review time? Yes, on one task.
   3. **The supervisor** (2026-11-15, `11e4b7a`): `tools/agent-supervisor/`, boxes with a clone, a database copy and
      limits. A box is made in 25–35 s and takes about 270 MB of its own; a first turn through it took 68 s.
   4. **Test rounds** in its boxes until the agent's work was good enough (2026-11-15 and 16, below).
   5. **The studio page,** in seven slices (2026-11-16 on): slices 1–3, the preview's token and slice 4 (submit,
      content only) below; the rest is in the plan.
   6. **The rework** (2026-11-20, below): the preview, a new page's place chosen first, versions.

## Test Run

2026-11-15: the prototype's box image (`spb-box:dev`, dsh `0.2.2-rc.3`, `deepseek-flash`, high effort) on a clone of
`main` with its own copy of the dev database, the key added by the prototype's gateway. One request, in Persian as the
admin would write it: a page at `/journal` for the university's journal from enai.hut.ac.ir, linked from the research
and publications pages.

- **The result was worth reviewing.** A new route slice, its stored document with fields for every text, a registry
  entry, the route in `routes.ts`, the menu link through `pageLink`, Persian and English messages, and the page built
  from the site's own parts. Lint, typecheck and build passed; no sideways overflow on a phone, no console errors,
  English works. 14 minutes, about 80k tokens out and 22M read from the cache over 144 model calls.
- **What it got wrong, all for want of a rule or the runtime:** it changed the `initial` of two stored pages, which the
  live site never reads again, then forced a link in code to make it show; and it restarted the dev server itself when
  a new route didn't show.
- **dsh puts the clone's `CLAUDE.md` into the agent's context by itself,** so the repo's rules reach it without a copy;
  what the studio adds goes in a file of its own.
- **What the box needed that the prototype's didn't:** `pnpm i18n:compile` and `pnpm generate-routes` before the dev
  server starts; `node_modules` from the image, not installed (about 1 GB); the clone's `.env` pointing at the chat's
  database.

## Test Rounds

2026-11-15 and 16: requests in Persian, each in a fresh supervisor box, DeepSeek Flash at high effort, each run's diff,
database changes, checks, screenshots, tokens and memory kept in `.tmp-claude/studio-rounds/` (local), with a report
per round.

- **Round 1, the box as built:** every check passed every time, and three of six results were still wrong. A lab went
  into `initial`, so the live page would never show it (both runs, the same 29 lines: Flash is consistent, mistakes
  included). The agent didn't know the box has a database. A new page never appeared in the preview: the route tree's
  plugin reads `src/routes.ts` once. The FAQ changed the page store and a docs rule on its own. Every answer read like
  a developer's.
- **Round 2, rules and tools in the box:** the studio's own rules (`box/agents/AGENTS.md`), `page-doc` to read and save
  a page's live document with its schema's check, and the box restarting the dev server when the route config changes.
  The lab became a content-only change, the new page took 10 minutes instead of 15, answers became short and plain.
  One flaw: the FAQ's new field was required, so the live page would break between the code going live and its
  content.
- **Round 3:** the page store fills a schema's defaults before a write (`266516d`), and the rule says a new field on a
  saved page gets a `.default()`. Both FAQ runs did exactly that.
- **Cost:** a content edit takes about a minute and 5k tokens out; a new section 3 to 5 minutes and 20k; a new page 10
  minutes and 60k, with 11M read from the cache.
- **Memory:** a box peaks near 5 GB (the dev server, the type check, Chromium), even for a content edit. Three at once
  crashed a 15 GB machine.
- **Round 4, new kinds:** a follow-up turn, removing a row, English, a search description, the menu, the refusal (a
  public list of feedback senders: refused) and the new page again: all right; an unclear request got one question
  and no change. Two gaps: asked to change a phone extension, the agent wrote the phone book's table with its own
  script; and an attached drawing became page art in code, which the admin can't swap later.
- **Round 5, page documents only:** the rule got its own section naming what has its own manager, and each box gives
  the agent a database login that writes `page_content` only. The phone book, the calendar and a search description
  were each sent to their manager with no change; a lab still went into the live document. Photos follow a stopgap
  until the chat's media store (the agent adds a place for a photo, the admin picks the photo with «ویرایش صفحه»).
  7 of 8 right. Left for the studio page: saying when a change touches shared code, leaving out unused uploads, and
  answering `look --person`.
- **Round 9 (2026-11-19), new pages, the baseline for the agent's tools** (`studio-agent-tools.md`): an office page
  and a conference page linked from the research page, each twice, through the studio page at `31bfd27`. All four
  right (text in the page's document, in the registry, linked where asked; one run added another office's notices
  unasked). 9 to 16 minutes and 102 to 145 calls a page, 41 to 51 reads before the first edit: no faster than the
  aerospace page on 11-18. One run wrote every step description in English; missing `python3`, `curl` and an
  importable `playwright` cost calls again. Two New request clicks at once open the same request.
- **Round 10 (2026-11-20), the reworked studio** (Reworking the Studio, below): one request of each kind through the
  new-request form at `f397336`, never submitted: Copy of a department (aerospace) and of an office (talents), a
  standalone page under Research (conference), a Change with a second turn and Restore to here (the library's hours),
  and Something else (registration dates). Four right, one partly. The repeated new pages took about half the time and
  calls: aerospace 378 s and 85 calls (745 s, 140 on 11-18), talents 292 s and 50 (566–630 s, 106–145), conference
  442 s and 92 (530–937 s, 102–138); 20–37 reads before the first edit instead of 41–53. Every rework part held with
  the model: no route flagged, the plan turn changed nothing and sent the dates to the calendar's manager, the page link
  opened the hours section, the restore matched turn 1. Left: the menu's office links and the education page's office list
  are kept by hand, not read from the registry, so a new office is on neither (and the talents answer said it was
  placed beside the others); five English notes between steps;
  the free build changed shared code its plan didn't name. Report `.tmp-claude/studio-rounds/r10/report.html` (local).
- **Round 11 (2026-11-20), the page-links note** (at `98de72c`): round 10's aerospace and talents copies again, same
  messages. Both right, and both used the copy note's list of where the copied page is listed: aerospace changed all
  ten «هشت گروه» / "eight departments" texts (three documents, two messages in fa and en), talents was added to the
  menu's Academic affairs, the education page's «امور آموزشی» and the vice-presidency's office list, each looked at.
  But about twice the time and calls (740 s and 155 calls; 992 s and 177), mostly avoidable: the note asked for count
  texts an office doesn't have, so talents searched for one for six minutes; `look` can't open the menu, so both wrote
  a Playwright script; and aerospace left `docs/frontend/page-links.md` stale, which the submit's checks don't catch.
  Report `.tmp-claude/studio-rounds/r11/report.html` (local).
- **Round 12 (2026-11-20), round 11's fixes** (at `81d3e68`): talents alone, same message, one turn. Right again, and
  the three causes gone: the note said no text counts the offices and the agent didn't look for one, it checked the
  menu with `look` on `/sitemap` instead of a script, and it ran `pnpm page-links` (the bridge now runs it after the
  copy too), so the map's test passes. 493 s and 110 calls, against round 11's 992 and 177; most of what's left is
  this request's own (how to show the phone extension). Report `.tmp-claude/studio-rounds/r12/report.html` (local).
- **Not yet tried:** two chats on the same page (the submit's choice), a long chat, deleting a page.

## The Studio Page, Slices 1–3

Planned 2026-11-16 in seven slices; each ends in something the admin can use, checked in a browser with a real turn.

1. **Requests and boxes** (`e26b6bc`): a box ready 33 s after New request; stop, start and delete matched the
   supervisor's `GET /boxes` each time. With the supervisor down the list still loads, says so, and refuses a delete
   rather than leave a box nothing points at.
2. **The chat** (`8051b0f`): round 5's phone book request, sent from the page, changed nothing and sent the admin to
   «دفترچه تلفن», as in round 5, in 64 s; 101 events stored, the same after a reload. A turn left running while the app
   was killed was read to its end after the restart. Stop, a photo, rename, Persian and English worked. **Changed from
   the prototype:** the tripwire's scan is the supervisor's, so the key stays out of the app; the app reads a box's
   events only while a page watches or a turn runs, so the bridge can stop an idle box; no model menu.
3. **The preview and `look --person`** (`74bad6f`, `feaf8a5`, built locally): the box's site in a frame sandboxed
   without `allow-same-origin`, phone and desktop, Persian and English; a content change showed as it was saved; a
   broken file's compile error showed and cleared; Select area attached a part of the preview; `look --person` was
   answered from the admin's tab (122 s cold, 57 s warm). **Changed from the prototype:** no `allow-same-origin` and
   no Open in a new tab; the gateway answers CORS and drops cookies; the preview reloads after each content save and
   keeps its page; the drawing library gets default styles from a shadow root (39 s against 79 s with its own helper
   frame, which can't be read without an origin); longer look limits for this site's long pages; the bridge stopped
   taking browser console lines and Vite's reload after an error for build errors and fixes.

### How the Server Routes a Preview

Found in slice 3: the plan's per-chat token in the URL couldn't work as planned. A frame with no origin of its own
sends no cookie with any request, and a module script carries nothing but its URL, so a token can only gate a preview
through the URL's host or its path. A path didn't work for this site: under `vite dev --base /p/<token>/` the router
moves with it, but the site's pictures, its `/rpc` calls and the links in stored content leave the prefix (21
different paths on two pages, tried locally). The options were (a) a preview host name with the token in it, keeping
the sandbox but needing the university's DNS; (b) ports on new.hut.ac.ir with `allow-same-origin` and a cookie, which
leaves the API's origin check as the only wall; (c) the path, with app changes throughout. **The user chose (a),
2026-11-16** ("the safest"); it reverses the earlier dropped idea "a preview domain of its own" for this reason.

## The Preview's Token

Task 1 after slice 3 (2026-11-16, built locally): each box's preview at `p-<token>.<preview domain>`, the token 128
random bits the supervisor keeps as the box's label and network alias; the gateway proxies the name to the alias, so a
name that isn't a box's reaches nothing. `GET /preview-hosts` answers Caddy's on-demand `ask`. `checks/tokens.mjs`
passed over HTTP and over HTTPS (Caddy's own CA in front, the studio on HTTPS too): two requests each saw only their
own box; HMR's socket connected through both proxies; a wrong token, a box id in place of the token and the bare box
name got no page (over HTTPS no certificate at all); a deleted box's name got a 502 and the `ask` refused it; Caddy
made certificates for the studio and the two live previews only. `checks/studio.mjs` over HTTPS with two real turns
passed everything but one: `look --person` on the fresh box went past the tab's 120 s drawing limit twice, and the
agent fell back to its own `look`; on the warm box it took 53 s, as over HTTP (cold it was 122 s in slice 3, so the
limit is tight on a cold box, whatever the scheme). **Found:** New request opens the newest unnamed, unused request
again, so a check that wants two requests names the first; the box's Vite answers only `*.localhost` by default, so the
supervisor gives it the server's preview name (`__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS`); locally the previews'
photos are mixed content over HTTPS (`MEDIA_PUBLIC_URL` is `http://localhost:8333`). Left for the server (slice 7):
the wildcard DNS name and real certificates.

## Submit, Content Only (Slice 4)

Built locally 2026-11-16. Making a box records each live page's `updated_at` first (`studio_chat.page_dates`); the
supervisor hands the app a box's page documents (`GET /boxes/:id/pages`); «ثبت در سایت» reviews what changed, offers
any page edited on the site meanwhile to choose, writes the rest through the page store (`replacePage`, the page's
schema checking the whole document) with the replaced document kept in `studio_page_copy`, then makes the request read
only and stops its box (docs/studio.md → Submitting). `checks/submit.mjs` with one real turn passed: before the turn
the dialog said there was nothing to submit; the agent added «آزمایشگاه نانوفناوری» with its two pieces of equipment
to the chemistry labs page in about 2 minutes (21 steps) with `page-doc`, no code; the page's lede then changed through
edit mode's own save; the dialog listed the one page with its edit date and kept Submit off until a version was
chosen; choosing the request's put the lab on the local site, the copy held the edit-mode text, the composer and
Submit were gone. The page was put back after each run. **Found:** right after a box is made the review can answer that
the workspaces didn't respond, while the bridge is still starting (a few seconds; the check asks again); the dates
compare equal across the copy, so only pages the agent wrote count as changed (all 43 equal before the turn).

## Submit With Code, First Part (Slice 5)

Built locally 2026-11-16, before anything that needs GitHub. Each box now carries the commit it was made from as a
label (read from the bundle it got); the supervisor's `GET /boxes/:id/changes` has the box pack its branch, fetches the
bundle into its own bare repository and diffs it against that commit with its own git config, then scores it
(`score.go`, the plan's table, with the always-a-PR paths widened to the build config, `tools/`, `scripts/` and the
agents' instructions). The submit dialog takes "code or not" from there instead of the turns' commit events, which an
agent committing by itself would have escaped. `checks/code.mjs`, no model turns, passed: a line added to one page's
route and committed in the box by hand, with `main` moved onto it, was listed and would be one commit; the stylesheet
added made it a PR with the shared-code warning; a stopped box was started to read it. `checks/submit.mjs` passed
again on the new path. **Found:** a fresh box's bridge doesn't answer for up to a minute or two, which the dialog first
reported as the workspaces not answering; it now says the workspace is still starting.

## Submit With Code, the Push (Slice 5)

Built 2026-11-16, once the user had made the studio's GitHub account and a private trial repository with a
fine-grained token. `POST /boxes/:id/submit` (`submit.go`) runs Prettier on the changed files and `pnpm lint`,
`typecheck` and `build` in the box (about 70 s here), fetches and scores the branch, commits its tree on the base under
the studio's name and pushes it to `main`, or to `studio/<box id>` with a PR whose text says why. The app sends the code
(«ارسال کد»), keeps the request's changed documents waiting (`studio_chat.waiting_pages`) and writes them when the admin
presses «نوشتن صفحه‌ها» once the code is live; a document the live schema refuses or would cut short is refused as
not live yet. `checks/push.mjs`, no model turns, passed first against a local bare remote, then against the trial
repository: a line in one page's route went to `main` as one commit on the base (`e2bcfbe`, only that file), its page
was then written; a page plus the stylesheet (3 points, and `main` had moved) became PR #1 with its reasons, and its
page, carrying a field the live schema doesn't know, was refused and the site left as it was. **Found:** a stylesheet
change alone scores 2, under the threshold (the first run's check expected a PR); and the box's preview sometimes
loops a carousel context error after code is changed in it by hand (a hot update, not the change itself).

## Photos, and the Button Beside Edit (Slice 6)

Built 2026-11-16 ("start step 6", after I proposed a store per request copied to the site at submit). An attached
JPEG, PNG or WebP is made the site's `portrait` variants by the app on send and given to the supervisor
(`PUT /boxes/:id/media/:id`, `media.go`), which keeps it in a folder per box and adds its row to the box's database; the
agent is told its id and sets a photo field with `page-doc`. The box's photos come from the preview's own `/media`,
where the gateway serves the request's and redirects the rest to the live store. At submit the app makes again, from
its own copy of the attachment, each of the request's photos a written page uses, under the same id, and the write
attaches it. «تغییر در استودیو» beside «ویرایش صفحه» opens a request on that page (`studio_chat.page_id`), its
preview there, the agent told in a hidden `<request>` note to change only that page's content. At push the
attachments no other file names are dropped from the commit. **Simplified from the plan:** a folder in the
supervisor's state in place of a bucket in the studio's own SeaweedFS (nothing else needed one). `checks/photos.mjs`,
one Flash turn, on the discipline office page (its one photo empty): the button opened a request on the page, the
agent put the attached photo on the page's only staff card (the page has no head of its own) and said a landscape
photo is cropped to the card's portrait frame, the preview showed it from the request's store, the site's photos were
redirected to the live store, and after submit the photo was in the live store and on the visitor's page; the page
and the photo were then put back and deleted. **Found:** the check's first run read the photos before the page's lazy
loading fetched them (the check, not the studio; fixed).

## The Agents' Instructions (Rounds 6–8)

2026-11-16, the four requests of `.tmp-claude/studio-rounds/r6/` (local) sent through the studio page itself, never
submitted: a lab from the labs page's button, an FAQ from the research affairs page's button (needs code), a photo for
the about page from the list (no photo field: code), a Bale link in the footer (shared code). **Round 6, the rules as
of slice 6:** every result worked, and the chat around it didn't. None of 159 step titles was Persian (they are the
agent's `description` of each command), two chats opened with an English line, two requests read the studio's own
files (its docs, plans, `media.go`, the photo check) to understand the page note or the photo, the photo request spent
11 minutes building its own server and variants because its own `look` can't show an attached photo, neither code
request said its change was shared, and the FAQ's answers weren't called the agent's own. **Changed in
`box/agents/AGENTS.md`:** What the Admin Reads (step titles and notes in the admin's language, with examples); an
attached photo's id is all the agent needs, `look --person` shows it, no copies, servers or crops; the studio's own
files are off limits; a page request may make the closest version the page's document allows (the FAQ as a titled
list) and points to the list for the rest; the answer names the other pages a shared change shows on and calls the
agent's own text a draft. **Round 7:** 110 of 110 step titles Persian, one English line left (between steps), no
studio file read, both code requests said they were shared, the FAQ in 199 s and 15k tokens out (251 s, 45k), its
answers called a draft. **Round 8** reran the photo request after the photo rule was tightened: 475 s and 78k out
(round 6: 673 s, 128k), no fetching or cropping of the photo, and it asked about the portrait crop of a landscape
photo. What's left of its time is learning how a photo field works. **Not changed:** the lab request, once, also
updated the page's intro sentence unasked (and said so); the step titles stay the agent's words (the app doesn't
translate them).

## Reworking the Studio

2026-11-20, nine steps agreed with the user and built one commit each (plan `27c755e` to `159f3ba`, steps `dd1792b` to
`f397336`), then round 10 (Test Rounds). Why:

- **The preview didn't help.** About half the time it showed the home page, since a request from the list had no page
  and the frame moved only when the agent ran `look --path`. It was narrower than 1280 px, so the admin saw the tablet
  layout, and three bars (152 px) came before the page, against the prototype's 92. A change far down a page left the
  frame at the top.
- **The agent decided too much.** It chose where a new page lives, and spent most of a turn on the wiring (53 reads
  before its first edit on the aerospace page). An admin who didn't say "a department" could get a page outside the
  departments.
- **A turn couldn't be undone.** The bridge committed each turn's code, but nothing used the commits, and the page
  text a turn wrote was in the box's database, not in them.

What was built (docs/studio.md has how it works): one 48 px bar and the chat's own header, the laptop width fitted by
default and a page picker (steps 1–2); the box started when its request is opened (3); the new-request form with
Change, Copy and Something else (4); a copy made by `pnpm new-page` before the agent's first turn (5); a request held
to its page at submit, and Something else planning before it builds (6); page links that open the preview at the
section changed (7); versions, each turn's commit with its page documents, and Restore to here (8). One change from the
plan: versions live in the box's state, not as `.studio/` files in the commit, since a turn that changes only page
text has no code to commit. The prototype never had versions.

## Answered Questions

- Can the server reach DeepSeek, OpenAI and GitHub? Yes (the user, 2026-11-15).
- Who reads the feedback and consultation messages? The admin, in the inbox, answering each one for the sender to read
  at `/track` (the user, 2026-11-15).
- Is DeepSeek's code good enough on this repo? Yes for the kinds tried, once the box gave it rules and a way to a page's
  content (Test Rounds).

## Reference

Server access check, run on the server. `401` means the API is reachable. Also try `git ls-remote` on the repo with a
token that can push.

```sh
curl -sS -m 15 -o /dev/null -w "%{http_code}\n" https://api.deepseek.com/models
curl -sS -m 15 -o /dev/null -w "%{http_code}\n" https://api.openai.com/v1/models
```

DeepSeek's tool calls: [api-docs.deepseek.com/guides/tool_calls](https://api-docs.deepseek.com/guides/tool_calls/).
