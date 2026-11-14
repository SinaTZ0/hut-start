# Home Feed

The home page's news, notices, achievements and events come from `homeFeed.get` (`src/orpc/home-feed/`). Its articles
come from two places, into one table (`feed_article`):

- **Mirrored:** until the cutover, editors keep publishing on the old site, so the feed **mirrors hut.ac.ir's
  homepage**. A sync reads it, stores what it shows, and the home page reads the stored copy. Their images and files are
  hotlinked: the feed stores their URL on the old site and never copies them.
- **Written:** an admin writes articles of the same kinds on this site, in the article editor
  ([article-editor.md](../frontend/article-editor.md)). Their photos and files are in our bucket
  ([media.md](./media.md#article-photos-and-files)). They're mixed into the mirrored ones
  ([Written Articles](#written-articles)).

Each article also gets a page here, `/articles/<id>` (`homeFeed.article`). For a mirrored one `<id>` is the old site's
own ID for it. The sync reads the article's page on the old site and stores its body as Tiptap JSON (`article-body.ts`),
the format the editor writes, so old and new bodies are the same. Once that's stored, the home page's card links to the
page here instead of the old one. A written one has its page from the start.

Only the crawler is temporary. The tables, `homeFeed.get`, `homeFeed.article`, the pages and the editor stay after the
cutover (see [Removing It](#removing-it)).

## How a Sync Runs

```text
home-feed.sync job / homeFeed.sync / pnpm crawl:home
  → read https://hut.ac.ir/ (parse.server.ts)
  → check and normalize each item (validation.ts)
  → read the page of each article not read yet (at most 40 per run of the job, 300 ms apart), measure photos and files
  → one transaction: store the articles, replace every placement
```

- **The home page mirrors, the pages stay.** After a run the home page shows exactly what the old homepage showed. An
  article it dropped loses its placements but keeps its row, so a shared link to its page here keeps working. The
  run's `removed` counts those articles.
- **A failed run changes nothing.** If the homepage doesn't load, or any block is missing or has no valid item (the
  old site changed its layout), the run stops before writing and logs an error, which goes to the error viewer. The
  home page keeps the last good feed. The one exception is the occasion slider, which is `optional`: the editors take it
  down between occasions, so a run without it just takes the old site's slides out of the hero's carousel.
- **Written articles are out of its reach.** It matches stored articles on `url`, which a written one doesn't have, and
  replacing every placement doesn't touch them, since they have none.
- **Article pages are read once.** Every article's own page is read on the run that first sees it: for its body, the
  full title (the homepage cuts titles short with `...`), the lead paragraph and the date. Its photos are measured
  (their size lets the page reserve their space and tell a poster from a photo) and its files' sizes asked for. Later
  runs reuse what was stored. A page that fails to load is tried again on the next run; one that loads without an
  article in it is stored with an empty body and not asked for again. An edit made on the old site after that shows
  only after a refresh (`pnpm crawl:home -- --refresh`, or `{"refresh": true}` on the endpoint). On the server, a
  commit that changes how articles are read or cleaned adds a deploy step running `seed feed --refresh`
  (docs/deployment.md → Deploy Steps).
- **The body is cleaned on the way in** (`parseArticlePage`, then `validation.ts`). Only what the page draws is kept:
  paragraphs, headings, lists, bold, links, photos, the photo set, files and simple tables (a header row and plain
  cells). Word's styling is dropped. Posts copied from the university's Telegram channel are given structure: a ✳️ line
  becomes a heading, a run of short ◀️ lines a list, the 🖋 line the article's source, and the channel's footer is
  dropped. A first paragraph that repeats the title, and the lead (shown above the body), are left out. `**bold**` and
  bare `*.hut.ac.ir` addresses become marks. Photos and files must be on the old site; links may go anywhere on the
  web.
- **Only the old site.** Card links, images and files must be on `hut.ac.ir`; anything else is dropped. Text goes through
  `normalizePersianText`, and its standalone Latin numbers become Persian digits («سال 1405» → «سال ۱۴۰۵»), like the
  rest of the page; digits inside a Latin word or code (B2B) stay. Emoji are removed from summaries, and the old site's
  placeholder image counts as no image. A change to this cleaning reaches stored articles whose page was already read
  only after a refresh.
- **Persian only.** The old site's text is stored as `{ fa }` `LocalizedText`, so `/en` shows it in Persian. The
  article page says so on `/en` and keeps the body right to left.

## Written Articles

What the editor publishes is a `feed_article` row too, so the home page, `/news`, the article page, related lists and
the offices' notices show it with no code of their own. Drafts and scheduled articles never get a row: they stay in
`article_draft` until they go live ([article-editor.md](../frontend/article-editor.md)).

| Column             | Mirrored                    | Written                                                  |
| ------------------ | --------------------------- | -------------------------------------------------------- |
| `url`              | The old site's page, unique | Null, so the sync's upsert can never reach it            |
| `pageId`           | Null                        | Its address, `/articles/<pageId>`: `a` and 10 hex digits |
| `body`             | Null until its page is read | Always set, so the archive's page reader skips it        |
| `bodyEn`           | Null                        | The English body, when it has an English version         |
| `imageUrl`         | The old site's address      | A place in our bucket (`article/<id>/full.webp`)         |
| `title`, `summary` | `{ fa }`                    | `{ fa }`, plus `en` with an English version              |

- **Addresses can't collide.** The old site's IDs are all digits and a written article's start with a letter, so
  `getArticle` tells them apart by their first character.
- **Mixed by date, not placed.** Written articles don't use `feed_placement`, which stays the sync's. For each block,
  `getHomeFeed` reads the newest written articles of its kind and category and `mixWritten` puts each one **ahead of the
  first mirrored one that's older or from the same day**. The mirrored ones keep the old site's order (it picks its own
  featured story), and then the block is cut to its size. So a new written news story is the featured story until a
  newer one appears on the old site.
- **Occasion posters aren't mixed in.** A written poster reaches the hero only by being chosen
  ([The Hero's Carousel](#the-heros-carousel)), and it isn't listed in `/news`.
- **Addresses on the way out.** The mapper turns a bucket place into an address (`objectUrl`), and cards ask for the
  800 px photo instead of the 1600 px one the article holds (`cardPhotoUrl`). A mirrored article's address passes through.
- **English is whole or not at all.** On `/en` a card shows the English title and summary when there are any, and the
  article page draws the whole English version (`bodyEn`), never the English title over the Persian body.

## The Hero's Carousel

`homeFeed.get`'s `heroSlides` fills the carousel in the hero's card: at most five (`MAX_SLIDES`, `hero-slide/slides.ts`),
turned by hand.

```text
hero_slide (the admin's choices, in order)     the old slider's slides (feed_placement, kind occasion)
  → those whose photo the article still has      → in the old site's order, skipping any chosen
  → first                                        → in the places left
```

- **A choice, not a kind.** `/admin/hero` (`heroSlide.list`, `search`, `add`, `move`, `remove`, admin only) picks a live
  article, written or mirrored, and one of its photos: the cover, or a photo or photo set in its Persian body
  (`articlePhotos`). The server checks the photo is really one of the article's, so a slide can't show a picture from
  anywhere else. An article is chosen once (a unique index on `article_id`), and choosing one never changes its row.
- **The old slides fill in until the cutover.** The sync keeps up to five of the old slider's slides (`keep: 5` on the
  `jclk` block). The menu lists them under the choices, marking those the choices leave no place for.
- **A slide goes with its photo.** Publishing a written article without the chosen photo drops its slide, and the
  editor says so (`heroSlideDropped`). Taking an article off the site deletes its row, and its slide goes with it (`on
delete cascade`); publishing it again doesn't bring the slide back.
- **A mirrored article can lose its photo** when the old site changes it. The crawler knows nothing of the hero, so the
  slide stays, the home page leaves it out (`slideShown`), and the menu marks it until the admin picks another.
- **In tests:** deleting mirrored or written `feed_article` rows deletes their slides too. A test that does so reads
  `hero_slide` just before, and puts back the slides of the articles it restores (`home-feed/integration.test.ts`); one
  that needs the carousel empty sets the slides aside and puts them back after (`hero-slide/integration.test.ts`).

## Archive

`/news` (`homeFeed.list`) lists every stored article except the occasion posters: the homepage's, the written ones, and
everything the old site's three listings hold (`listing.server.ts`): اخبار, اطلاعیه‌ها and کارگاه‌ها و دوره‌های آموزشی,
about 2,400 posts back to 2021. They're Liferay search pages, read newest first (`?sort=createDate-&delta=60&start=<n>`).
Its search reads the titles and summaries in both languages.

Two pages read a slice of it: `/new-students` (`homeFeed.newStudents`) and an office page that shows notices
(`homeFeed.latest`, the five newest of one category, which the page names in its code).

```text
home-feed.sync job (after the homepage) / pnpm crawl:archive
  → read each listing's first page (every page with crawl:archive)
  → store posts not stored yet; give stored ones the categories their labels add
  → read the pages of up to 20 articles without a body, newest first (all of them with crawl:archive)
```

- **Only adds.** A listing never removes or replaces anything, and a stored article keeps the kind and category the
  homepage gave it. A listing page that fails is logged and read again next run.
- **Labels become categories.** Each post carries the old site's tags and categories (`آموزش`, `دانشجوئی و فرهنگی`,
  `اخبار تحصلات تکمیلی`), mapped in `LABEL_CATEGORIES`. The narrowest is the article's `category`, its card's kicker;
  the others go in `topics`, so the archive's topic filter finds a notice under each. `LABEL_KINDS` turns a post into
  an achievement, a course or an incubator story. A label not in the maps is ignored; add it there when the editors
  start a new one.
- **Pages come later.** A listed post is stored with its title, date and thumbnail only, and links to the old site
  until its own page is read like a homepage article's (body, lead, date, the old site's ID for `/articles/<id>`). A
  page that fails to load waits behind the untried ones.
- **Years follow the language.** The year filter is Jalali on `/news` and Gregorian on `/en/news`.

## Old Homepage Blocks

Each block on the old homepage is a Liferay asset publisher, found by its instance ID (`BLOCKS` in `parse.server.ts`).
The site has no feed or open API: its headless API answers 403 and the publishers' RSS redirects. So the HTML is read.

| Instance | Old block                | Kind / category              | Shown as                                                     |
| -------- | ------------------------ | ---------------------------- | ------------------------------------------------------------ |
| `ekjl`   | اخبار                    | `news` / `university`        | the featured story, two more cards and two headlines         |
| `yaez`   | tab آموزش                | `notice` / `education`       | its tab, and آخرین                                           |
| `qicz`   | tab تحصیلات تکمیلی       | `notice` / `graduate`        | its tab, and آخرین                                           |
| `goeq`   | tab ارتباط با صنعت       | `notice` / `industry`        | its tab, and آخرین                                           |
| `srha`   | tab دانشجوئی و فرهنگی    | `notice` / `student`         | its tab, آخرین, and the glance band's photo                  |
| `jtsr`   | tab آموزش های آزاد       | `notice` / `openEducation`   | its tab, and آخرین                                           |
| `djmo`   | achievements             | `achievement` / `university` | the lead achievement and two more                            |
| `smis`   | growth and career centre | `growth` / `growth`          | the incubator section's three rows                           |
| `qill`   | رویدادها                 | `event` / `openEducation`    | the open-education section's three cards                     |
| `jclk`   | occasion slider (hero)   | `occasion` / `university`    | the hero's carousel, after the choices; up to five; optional |

Dates are Gregorian, written into the page's scripts (`moment('2026 10 25', 'YYYY MM DD')`).

**When a sync starts failing**, open hut.ac.ir and find the block's instance ID in its HTML
(`id="p_p_id_…AssetPublisherPortlet_INSTANCE_<id>_"`). A changed ID is a one-line fix in `BLOCKS`. Changed markup inside
a block needs a change in `parseHomePage`, and in `fixtures/home.html` so `parse.server.test.ts` covers it.

The old site's bot filter answers `500` to a browser whose user agent says `HeadlessChrome`, so its images look broken
in headless screenshots. Set a normal Chrome user agent there; real browsers are unaffected.

## Running It

| Way                  | When                                                                                                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The scheduled job    | `home-feed.sync` ([jobs.md](./jobs.md)), every `HOME_FEED_SYNC_MINUTES` (default 30) on the clock: at :00 and :30. It runs once however many app containers run. `0` turns it off.               |
| `pnpm crawl:home`    | By hand, in development; on the server `deploy/deploy.sh seed feed`. Needs no server running and no secret. Reads every page it needs in one go. `--refresh` reads every article's page again.   |
| `pnpm crawl:archive` | The archive, by hand: every listing page, then every unread article page. `-- --listings-only`, `--pages <n>` and `--articles <n>` cut it short. On the server: `deploy/deploy.sh seed archive`. |
| `homeFeed.sync`      | On demand over HTTP, with the secret. A call during a scheduled run in the same process joins it.                                                                                                |

```sh
curl -X POST -H "Authorization: Bearer $HOME_FEED_SYNC_SECRET" https://<domain>/rpc/homeFeed/sync
# with a refresh of every article page:
curl -X POST -H "Authorization: Bearer $HOME_FEED_SYNC_SECRET" -H "content-type: application/json" \
  -d '{"json":{"refresh":true}}' https://<domain>/rpc/homeFeed/sync
```

It answers with `{"json":{"added":…,"updated":…,"removed":…,"enriched":…,"durationMs":…}}`. Other answers:

- `401` when the secret is missing or wrong, and always while `HOME_FEED_SYNC_SECRET` is unset;
- `429` after 5 calls in a minute from one address;
- `502` when the old homepage couldn't be read.

| Variable                 | Default | Meaning                                                                                                                                    |
| ------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `HOME_FEED_SYNC_MINUTES` | `30`    | How often the job runs, a part of an hour (15, 20, 30, 60); `0` turns it off. Playwright's server sets `0`, so tests never read hut.ac.ir. |
| `HOME_FEED_SYNC_SECRET`  | empty   | Enables `homeFeed.sync`. At least 32 characters; `deploy/deploy.sh` generates it.                                                          |

A fresh database has an empty feed: the home page hides the blocks it can't fill until the first sync.

## Removing It

At the cutover, when the new site's editors take over:

1. Delete `parse.server.ts`, `listing.server.ts`, `source.server.ts`, `sync.server.ts`, `validation.ts`, the
   `fixtures/` folder, `parse.server.test.ts`, `src/db/sync-home-feed.ts` and `src/db/sync-feed-archive.ts` with their
   `crawl:home` and `crawl:archive` scripts, the `seed archive` and `seed feed` parts in `tools/deploy` with their
   bundles in the `Dockerfile`, and the home-feed lines in `deploy/steps/needs-step.txt`.
2. Delete `syncHomeFeed`, `syncFeedArchive` and their helpers from `service.ts`, the `sync` procedure and contract, and
   `jobs.server.ts` with its line in `src/jobs.server.ts`. The next start takes its schedule away.
3. Remove both variables from `src/env.server.ts`, `.env.example`, `.env.production.example`, `compose.prod.yaml`,
   the deploy tool's settings registry (`tools/deploy/internal/settings/settings.go`) and `playwright.config.ts`.
4. Keep the tables, `homeFeed.get`, `homeFeed.article`, `homeFeed.list`, `homeFeed.latest`, `article-body.ts` and `article-text.ts` (the
   cleaning the editor shares). The editor already writes the same rows, with addresses of their own (`pageId`).
5. Decide what the home page's blocks show once the mirrored lists stop changing: `mixWritten` and `feed_placement`
   stay or go together. The old slider's slides stop with the sync: drop `findPlacedPosters`, `posterPlaces` and the
   menu's old-slides section, so `heroSlides` is the choices alone.
6. Copying the old site's photos and files into storage changes the addresses mirrored articles hold, so it has to
   update `hero_slide.photo` too, or those slides stop being shown.
