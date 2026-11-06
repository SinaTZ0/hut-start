# CMS Phase One, Part Three: The Article Editor

Status: every step is built and committed on `main`, not pushed. An admin writes, previews, publishes, schedules and
translates articles, and chooses the hero's carousel in its own menu. How it works and where to change it is in
[docs/frontend/article-editor.md](../../../frontend/article-editor.md). Your own try of `/admin/articles` is still the real
test, and the hand checks under [To Check While Building](#to-check-while-building) wait for it. Last updated 2026-11-06.

## Why

Everything the home page shows as news, notices and so on is written on the old site and copied here by the crawler. The
admin can't write anything on the new site, and without that the old site can never be switched off.

Part two left articles out on purpose, because a rich-text body is bigger than changing a value on a page (its rule 6). So
they get their own tool: the admin writes an article, saves it as a draft, looks at a preview, and publishes it now or at a
chosen time.

## General Rules

These decide anything the details below don't cover. If a detail conflicts with a rule, the rule wins.

### 1. Nothing new for visitors

The editor writes the kinds of article the home page already shows, into the same table, shown by the same pages and cards.

**Why:** your word: "just what we use and see in homepage, nothing new". The home page, `/news`, the article page, related
lists and office notices already read this table, so a written article reaches all of them without new pages. The hero's
carousel is the one addition, also by your word (rule 9).

### 2. The editor offers exactly what the article page draws

One list of allowed content (`article-body.ts`) rules the editor, the server's check and the page. Adding something, like a
quote block, means adding it to all three.

**Why:** the page only draws what's on that list. Anything else the editor let through would be saved and then vanish, or
would need a second way of drawing articles.

### 3. Visitors can only ever read published content

Drafts and scheduled articles live in their own table. `feed_article` only ever holds what's live.

**Why:** many lists read `feed_article`. With a status column, each of them needs a filter, and one missed filter publishes
a draft. With a separate table, there's nothing to forget.

### 4. Typing is saved, and going live is a separate act

The working copy saves itself as the admin types. Nothing changes for visitors until they press Publish or the scheduled
time comes, and that includes changes to an article that's already live.

**Why:** a long article shouldn't be lost to a closed tab, and half-finished edits to a live article shouldn't show.

### 5. The preview is the real page

Preview draws the working copy with the same components visitors get. The writing page only looks close to it.

**Why:** the admin needs to trust what they see before publishing. A preview that imitates the page can be wrong in just the
ways it's meant to catch.

### 6. English is all or nothing

An article is Persian, and may also have an English version. An English version is the whole article: title, summary and
body. A visitor on `/en` gets all of it, or the Persian article with the note it has today.

**Why:** your word: "the english version would be whole thing". It also means no page ever mixes a translated title with an
untranslated body.

### 7. A file is deleted only when nothing can bring it back

Photos and files removed while writing stay in storage until the next publish. Only then is what the article no longer uses
deleted.

**Why:** the admin can press undo after removing a photo, or discard their changes. Either would otherwise bring back a
broken photo.

### 8. The crawler and the editor stay out of each other's rows

The crawler never writes a written article. The editor doesn't change a mirrored one until the cutover, by your decision.

**Why:** the crawler overwrites a mirrored article's title, summary and body from the old site. An edit made here would be
silently undone. So a typo in an imported article gets fixed on the old site.

### 9. The hero shows a choice, not a kind of article

The hero's carousel is a list the admin picks in its own menu: an article and one of its photos. Writing an article never
puts it there by itself, and choosing one never changes the article.

**Why:** your word: they're "basically chosen articles". Keeping the choice in its own list also lets the admin choose mirrored
articles without touching their rows (rule 8).

### 10. Keep it simple

If a part doesn't work out or isn't sensible, leave it out and report it. No hacky or patchy code.

**Why:** carried over from part two: an editor the admin understands and we can maintain, not the most complete one.

### Where this differs from part two

Part two keeps anything that feeds a page's metadata away from in-place editing. Here the admin does write the title,
summary and cover, which feed the article's search result and JSON-LD. An article has no other author, and part two already
put articles outside that system.

---

# The Details

These apply the rules as we understand them today, and they can change.

## What Can Be Written

This is everything the home page shows from the feed. There's no blog, because the home page has none. If you want one
later, it's one more kind in this list.

| Kind            | On the home page                                              | Category                                                                    |
| --------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------- |
| News            | The featured story, two cards, two headlines                  | Always `university`                                                         |
| Notice          | The notices panel: its tab and «آخرین»                        | The admin picks one: education, graduate, student, industry, open education |
| Achievement     | The lead achievement and two more                             | Always `university`                                                         |
| Incubator story | The incubator section's three rows                            | Always `growth`                                                             |
| Course or event | The open-education section's three cards                      | Always `openEducation`                                                      |
| Occasion poster | The hero's carousel, once chosen there. Not listed in `/news` | Always `university`                                                         |

Only notices ask for a category, because the other kinds only ever have one.

## The Admin's Screens

All desktop only, in the cyan `edit` tokens, and marked `noindex`.

**`/admin/articles`:** every written article with its state, newest first, and a **New article** button. Mirrored articles
aren't listed.

**`/admin/articles/<id>`:** the writing page, with the article's real column and fonts, so what's typed looks close to the
result.

```text
┌ ‹ Articles      Saved ✓ · Draft        [Preview] [Schedule] [Publish] ┐
├─────────────────────────────────────────────┬─────────────────────────┤
│  [ فارسی | English ]                        │ Kind      [Notice    ▾] │
│  B  🔗  H2 H3  •  1.  ▦  🖼  ▤  📎           │ Category  [Education ▾] │
│                                             │ Cover     [ photo    ] │
│  Title                                      │ Source    [          ] │
│  Summary                                    │                         │
│                                             │                         │
│  The body, in the article's own column      │ [Unpublish] [Delete]    │
└─────────────────────────────────────────────┴─────────────────────────┘
```

**`/admin/articles/<id>/preview`:** the real article page drawn from the working copy, under a small band saying it's a
preview. It opens in a new tab after saving, one tab per article, so pressing Preview again refreshes it. A page can't be drawn
without a kind, and for a notice its section, so until those are chosen Preview says so instead. `/en/…` previews the English
version.

A written article's public page gets a floating **Edit** button for the admin, as department pages have.

**`/admin/hero`:** the hero's carousel, in [its own menu](#the-heros-carousel).

### States

| State     | Means                                    | Buttons                                                |
| --------- | ---------------------------------------- | ------------------------------------------------------ |
| Draft     | Never published                          | Preview, Schedule, Publish, Delete                     |
| Scheduled | Goes live at the time shown              | Preview, Change time, Cancel schedule, Publish now     |
| Published | Live, and the working copy matches       | Preview, Unpublish                                     |
| Changed   | Live, and the working copy has new edits | Preview, Schedule, Publish, Discard changes, Unpublish |

**Unpublish** takes the article off the site and leaves it a draft, keeping its address for when it comes back. **Delete**
asks first, only works on a draft, and also deletes its files.

### What Publishing Asks For

Title, summary and kind always, plus a category for a notice and a cover for an occasion poster. If any part of an English
version exists, its title, summary and body are all required. A draft can be saved with none of this.

## How It's Stored

```text
article_draft          the working copy of one written article
  content              kind, category, title, summary, body, cover, source, and the English version
  live_content         what went live last, for Discard changes and to tell Published from Changed
  publish_at           the scheduled time, or null
  publish_missed_at    when it was due and couldn't go out, until the admin deals with it
  feed_article_id      the live row, or null when it isn't live
  page_id              the article's address, kept for its whole life
  version              a save from an older tab is refused instead of overwriting newer text

article_draft_asset    every photo and file a working copy has uploaded (rule 7)

hero_slide             one article and photo in the hero's carousel, in order

feed_article           gains page_id, body_en, and url becomes nullable
```

- **Publishing** copies the working copy onto the live row in one transaction, then deletes the unused files once it has
  committed.
- **Addresses:** a written article is `/articles/<page_id>`. The id starts with a letter, and the old site's are all digits,
  so the two can't collide. `getArticle` accepts both.
- **A written article has no `url`,** so the crawler's upsert, which matches on `url`, can never reach it. It also always
  has a body, so the archive's reader never picks it up.

## Written and Mirrored Together on the Home Page

Your choice was to mix them now. `feed_placement` stays the crawler's alone, and written articles don't use it.

For each block, `getHomeFeed` reads the newest written articles of that kind and category and merges them into the mirrored
list: **a written article goes ahead of any mirrored one that's older or from the same day**, and the mirrored ones keep
their order. Then the block is cut to its size as today.

- The crawler needs no change, since replacing every placement doesn't touch written articles.
- A new written news story becomes the featured story until a newer one appears on the old site.
- The hero isn't part of this mix. It has [its own menu](#the-heros-carousel).
- At the cutover the mirrored list stops changing, and what the home page should do then gets decided at that point.

## The Hero's Carousel

Today the hero has one small card: the old site's newest occasion, as a thumbnail and title linking to its page. This turns
it into a carousel of articles the admin chooses.

**The menu:** `/admin/hero` lists the slides in order. **Add** opens a search over live articles, showing only those with at
least one photo. Picking an article shows its photos, and clicking one makes the slide. Slides can be moved up or down and
removed. That's all the menu does.

| Question                    | Answer                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------ |
| Which articles?             | Any live one with a photo, written or mirrored. Most content is mirrored for now                       |
| Which photos count?         | The cover, and the photos and photo sets in the Persian body                                           |
| What does a slide open?     | The article's page                                                                                     |
| What does a slide say?      | The article's title, so `/en` follows the article's English version when it has one                    |
| How many?                   | Five at most, because a hero carousel gets worse with every extra slide. The admin can choose all five |
| The old site's slides?      | Until the cutover they follow the choices, in the old slider's order, in the places left. Then none    |
| The chosen photo is removed | Publishing the article without that photo drops the slide, and says so                                 |
| The article is unpublished  | Its slide goes too. Publishing it again doesn't bring the slide back                                   |
| An occasion poster?         | Still a kind to write, for a poster that isn't a post in `/news`. It's chosen like any other           |

The server checks that a slide's photo is really one of its article's, so the menu can't show a picture from anywhere else.
At the cutover, copying the old photos into storage has to update `hero_slide` too.

**When:** at the end of this part (steps 10 and 11), by your decision. The hero stays a pure mirror until then.

**Built with shadcn's carousel,** by your decision. `src/components/primitive/carousel/` is already this app's version of it
(Embla, with right-to-left handling), and the article page's photo set uses it, so nothing new gets installed for the carousel
itself. Slides turn only by hand, so no autoplay plugin either.

**The look, settled by the study in step 10 (option 1, "Glass card"):** today's card, carrying the slides. It keeps its
glass and its place at the photo's end side, 320px wide on wide screens, so the hero keeps its balance and its height. Each
photo shows whole in a 2:1 frame, the media team's banners' own shape, and a 4:3 or 3:2 photo gets a blurred copy of itself in
the bands, because the posters carry text to their edges. The title follows on two lines. Dots and the arrows sit in the
card's foot. Phones keep today's row, a 2:1 thumbnail beside the title, with dots under it, and swipe, so the hero still fits
the first screen. Nothing turns by itself. The other options (a notebook sheet on a timer, a list of headlines, a large poster
stage) and their screenshots are in `.tmp-claude/hero-carousel-study/shots/`.

## Photos and Files

- **Photos:** a new media kind, `article`, with `md` (800) and `full` (1600), both fitted and never cropped, because the media
  team's banners and posters carry text to their edges. The processing, limits and placeholders stay as they are, and Caddy's
  media path needs no change.
- **Files:** stored as department files are (`src/lib/stored-file.ts`): same formats, 20 MB, always downloaded.
- **One request:** an upload names its working copy and records itself in `article_draft_asset` in the same request. So no
  upload waits for a form to save, and the 24-hour attach window and orphan cleanup don't come into it.
- **In the body:** a photo or file is stored by its place in the bucket, and the API turns that into an address on the way
  out, as department files do.
- **Only ours:** written articles can't hotlink. A photo pasted from another site is dropped or uploaded, never linked.

## The Editor

Tiptap 3 (3.32.2 on 2026-11-05), the format the imported articles are already stored in, so old and new bodies are the same.

| Content          | Editor                                                                       |
| ---------------- | ---------------------------------------------------------------------------- |
| Paragraph, bold  | From `@tiptap/starter-kit`, with everything the page doesn't draw turned off |
| Headings         | Levels 2 and 3 only                                                          |
| Lists            | Bullet and numbered, one paragraph per item, no nesting                      |
| Link             | Popup. `http`, `https`, `mailto`, `tel` and site paths only                  |
| Table            | First row is the header, one paragraph per cell, no merged cells             |
| Photo, photo set | Our own nodes, drawn with the page's look                                    |
| File             | Our own node, drawn as the page's file card                                  |

- **Photos, files and tables:** clicking one selects it and shows a small cyan bar above it, to move it up or down, replace
  or remove it, write a photo's description, or add and remove a table's rows and columns.
- **Pasting:** anything outside this list drops away by itself, which is what cleans up Word's styling.
- **Cleaning:** on publish, Persian text goes through the same cleaning as imports (`normalizePersianText`, Persian digits),
  and the English version doesn't. That code moves out of `validation.ts`, which is deleted at the cutover.
- **Direction:** the Persian tab is right to left and the English tab left to right. In the Persian one, a line reads right to
  left if it has any Persian letter, whatever word it starts with, and left to right if it has none. The English one is the
  other way round: left to right if it has any Latin letter, and right to left if it's only Persian (`lineDirection`). A line
  with no letters follows the article. The page and the editor use the same function, for mirrored articles too. A list keeps
  its markers and a table its columns on the article's side: only the text inside turns.
- **Undo:** stops at a publish or a discard. A publish may have deleted the files of what undo would bring back, and a discard
  has already asked.
- **Page weight:** visitors must not download the editor. It sits only in the writing page's route, and the build confirms it.

## English

- `/en/articles/<id>` draws the whole English version, left to right, with `inLanguage` set to match and no «Persian only»
  note. Without one, it stays as it is today.
- Cards on `/en` show the English title and summary when there's an English version.
- The archive's search reads only the Persian text today (`repository.ts:154`), so it needs to read the English too.
- The cover is shared. Everything in the body is the version's own, and **Copy from Persian** gives a starting point.
- **Remove English version** deletes it, because a half-written version would otherwise block publishing for good.
- **Each version has its own editor,** so undo, the caret and an upload on its way stay with it.
- **Preview follows the tab:** the English tab opens the `/en` page and the Persian tab the Persian one, whatever language the
  admin's own page is in. With half a version it shows what's written so far, which can't go out.
- **Shared with the Persian:** the cover, as above, and the source, which is one line and shows as written on both pages.

## Scheduling

- A timer inside the app, like the media cleanup and the crawler, checks once a minute and publishes what's due. If the server
  was down at that moment, the article goes out when it's back.
- The admin picks a Jalali date and a time in Iran's time, whatever language the page is in. There's no date picker in the
  repo, so this is a small new control using the existing calendar helpers, with no new library.
- Editing a scheduled article keeps the schedule, and the latest saved text is what goes out. The page says so.
- If an article can't be published at its time because it no longer meets [What Publishing Asks For](#what-publishing-asks-for),
  it stays unpublished, the list and its page show the problem, and the error goes to the error viewer. Its schedule ends
  there (`publish_missed_at` keeps the time it was due), because trying again every minute would send it out half written the
  moment it became valid. Once fixed, it's the admin who publishes or schedules it again.
- **A tab left open** on an article when it goes out gets the same message as one another tab has moved on, at its next save.
  The page doesn't watch for it meanwhile, so until then it still shows the band.
- **The date on an article** is the day it went live, in Iran's time. Changing a published article doesn't change it.

## Build Order

| Step                                                                                               | State |
| -------------------------------------------------------------------------------------------------- | ----- |
| 1. A mockup of the writing page in `.tmp-claude/article-editor/`, for your OK                      | Done  |
| 2. Tables, migration, save and publish procedures, tests                                           | Done  |
| 3. Move the article page's parts to `components/shared/`, draw written articles publicly           | Done  |
| 4. Mix written articles into the home page                                                         | Done  |
| 5. List and writing page: text, headings, lists, links, autosave                                   | Done  |
| 6. Photos, photo sets, files, tables, cover                                                        | Done  |
| 7. Preview and the states' buttons                                                                 | Done  |
| 8. Scheduling                                                                                      | Done  |
| 9. English version                                                                                 | Done  |
| 10. Bring over the route-based design study skill, then study the hero's carousel, for you to pick | Done  |
| 11. `hero_slide`, the `/admin/hero` menu, the carousel, and occasion posters in the editor         | Done  |
| 12. Docs: `home-feed.md`, `media.md`, a guide for the editor                                       | Done  |

Tests stay few and cover what matters: only an admin reaches any of this, a draft or scheduled article is never readable
publicly, a crawler run leaves written articles alone, a due article publishes once, and English can't go out half done.

**Reaching the server:** push, then `deploy/deploy.sh update`, which ships part two's unpushed work too. Part three's
share is three migrations (`0009_article-editor`, `0010_article-schedule`, `0011_hero-slide`) and one step,
`20261106-0034-hero-old-slides`. That step reads the old site's homepage once, as the timer would within half an hour, so
the carousel has its slides right away. It overwrites nothing.

## To Check While Building

- **Cards without a cover:** checked in step 4. Nothing breaks, and rows read fine as text. The two weak spots are a featured
  story, which loses its large photo, and a course card, which has an empty middle beside its neighbours' photos. If those
  bother you, a cover becomes required for those kinds.
- **Share images:** `/media/…` is a path on our site, so the article's `og:image` and JSON-LD need the full address. Done in
  step 3. An article whose cover is also in its body has no share image, mirrored ones included, because the contract's
  `cover` is null then.
- **Persian typing:** the half-space (ZWNJ) and pasting from Word and Telegram, tried by hand in the real editor. A typed
  half-space and a Word-like paste passed in a test browser in step 5, but a real Persian keyboard and real Word and Telegram
  clipboards still need your hands.
- **A line in the other language:** settled in step 7. Tested against the preview, neither side was right alone: the editor
  went by a line's first letter, so «HTML یک زبان است» read left to right, and the page set everything right to left, so a pure
  English line sat on the right with its full stop on the wrong side. By your word, both now use one rule, under
  [The Editor](#the-editor), and the English version uses it the other way round.
- **Digits in an English line:** cleaning turns all digits in the Persian body into Persian ones, so «Version 3.12» goes out as
  «Version ۳.۱۲». Imports do the same. Left as it is unless you want a line with no Persian letters to keep its digits.
- **The hero's slides, built in step 11:** the old site's occasion slider held four slides, not one, so by your word the
  crawler keeps up to five and they fill the places the admin's choices leave, never taking one. If the old site changes a
  mirrored article and its chosen photo goes, the home page leaves that slide out and the menu marks it, since the crawler
  knows nothing of the hero. Slides of different title lengths share the tallest one's height, so the card doesn't jump as
  it turns, at the cost of a gap under a one-line title.
- **A pasted table with merged cells:** it comes in as a plain rectangle, and the row is filled out with empty cells, which
  can land before the text rather than after it. Several paragraphs in a cell become one with line breaks. Tried with
  Word-like HTML in step 6; a real Word clipboard still needs your hands.

## Left Out

| Left out                                        | Why                                                                                                                                   |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Blog                                            | The home page has none                                                                                                                |
| A notice under two tabs                         | The crawler can do this, but one category is simpler. Easy to add if it's missed                                                      |
| Changing an article's date                      | It's the day it went live, which keeps the home page's order honest                                                                   |
| A scheduled take-down                           | You asked for scheduled release. Unpublish is by hand                                                                                 |
| Quote blocks, italics, colors, alignment        | The article page doesn't draw them (rule 2)                                                                                           |
| Turning Telegram's ✳️ and ◀️ into structure     | The crawler does this, but the admin can use headings and lists. Could be added on paste                                              |
| Article history                                 | Part two's "before production" item covers all editing. Each publish is logged until then                                             |
| Articles in `sitemap.xml`                       | It lists no articles today, mirrored or written. Worth doing on its own                                                               |
| Copying or cutting one selected photo or file   | Chromium doesn't hand those keys to the editor while only a block is selected. Copying it along with text works, and the bar moves it |
| Moving old photos and files, ending the crawler | That's the cutover, a later part                                                                                                      |

## What This Settles in the Older Docs

- [cms-plan.md](../cms-plan.md), open question 5 (blog): no blog for now.
- [cms-plan.md](../cms-plan.md), open question 6 (home page placement): the mix above until the cutover, then still open.
- [features-and-pages.md](../features-and-pages.md): the **Blog** entries and the `/blog` pages are dropped for now.
