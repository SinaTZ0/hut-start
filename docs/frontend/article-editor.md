# Article Editor

How an admin writes the home page's articles on this site, and where to change the editor. Until the cutover the home
page mirrors the old site; this is how the admin writes on the new one instead. A published article is a home
feed row like a mirrored one ([home-feed.md](../backend/home-feed.md#written-articles)), and its photos and files are
stored as [media.md](../backend/media.md#article-photos-and-files) says.

## The Rules

- **The editor offers exactly what the article page draws.** `src/orpc/home-feed/article-body.ts` is the one list: the
  editor's schema, the server's check and the page all follow it. Anything else, typed or pasted, has no place in the
  editor and drops away, which is also what cleans up Word's styling. `article-extensions.test.ts` holds the editor to the
  list.
- **`feed_article` only ever holds what's live.** Drafts and scheduled articles are in `article_draft`, so the many lists
  that read `feed_article` need no filter, and a forgotten one can't publish a draft. Never add a status column there.
- **Saving and going live are separate.** The working copy saves itself as the admin types. Visitors see nothing of it
  until Publish or the scheduled time, edits to a live article included.
- **The preview is the real page.** It goes through the public page's own code (`drawnArticle`) and components
  (`src/components/shared/article/`). Never draw a look-alike: it would be wrong in just the ways a preview should catch.
- **English is whole or none.** An English version has its own title, summary and body, all required to publish. Only the
  cover and the source are shared.
- **A file is deleted only when nothing can bring it back:** at the next publish that doesn't use it, or with its draft.
- **The editor and the crawler stay out of each other's rows** until the cutover. A written article has no `url` for the
  sync to match, and the editor lists only its own drafts. A typo in a mirrored article is fixed on the old site.
- **A written article always has a picture, when there's one to give.** Without a cover it shows a general picture
  ([General Pictures](#general-pictures)). **Why:** the media team often sends no photo, and a card without one looks
  broken beside its neighbours; the admin can't be made to supply one.
- **The hero shows a choice.** Writing an article never puts it in the carousel, and choosing one never changes it.
- **Admins, on a computer.** Every procedure has `requireRoleMiddleware("admin")`; the pages sit under `admin_layout`,
  whose guard only shapes navigation. They're desktop only, `index: false`, and in the cyan `edit` tokens.

## Where It Lives

| Path                                         | Holds                                                                                         |
| -------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `src/orpc/article-draft/content.ts`          | The working copy's shape, the states, and each kind's category (`KIND_CATEGORY`)              |
| `src/orpc/article-draft/validation.ts`       | What a save drops, what publishing asks for, the Persian cleaning. Browser-safe               |
| `src/orpc/article-draft/service.ts`          | Save, publish, schedule, unpublish, discard, delete, uploads                                  |
| `src/orpc/article-draft/jobs.server.ts`      | The `article.publish-due` job, which sends out what's due every minute                        |
| `src/orpc/general-image/`                    | The general pictures: list, add, delete, and which one an article without a cover shows       |
| `src/orpc/hero-slide/`                       | The hero's carousel and its menu ([home-feed.md](../backend/home-feed.md#the-heros-carousel)) |
| `src/orpc/home-feed/article-body.ts`         | What an article can hold, and which links it may have                                         |
| `src/orpc/home-feed/article-text.ts`         | The text cleaning imports and publishing share                                                |
| `src/lib/persian-text.ts` (`lineDirection`)  | Which way each line reads, for the page and the editor                                        |
| `src/routes/admin_articles/`                 | The list, with **New article**                                                                |
| `src/routes/admin_articles_draftId/`         | The writing page: Tiptap, its extensions, uploads, autosave, the state buttons                |
| `src/routes/admin_articles_draftId_preview/` | The preview                                                                                   |
| `src/routes/admin_hero/`                     | The hero's menu                                                                               |
| `src/components/shared/article/`             | The article page's parts: the public page, the preview and the editor's blocks all draw these |

The admin gets there from the account menu (Articles, Hero), or from the floating **Edit** button on a written article's
own page (`articleDraft.findForPage`), and moves between the admin tools by the admin sidebar
(`src/routes/admin_layout/components/admin-sidebar.tsx`). A new admin page goes under `admin_layout` and, if it is a
tool of its own rather than a step inside one, gets a row in that sidebar's `GROUPS`.

## States

A draft's state isn't stored: `draftState` reads it from the row.

| State       | When                                                 | Procedures that apply                              |
| ----------- | ---------------------------------------------------- | -------------------------------------------------- |
| `draft`     | No live row                                          | `publish`, `schedule`, `delete`                    |
| `scheduled` | `publishAt` is set, the first time or with new edits | `publish`, `schedule` (moves it), `cancelSchedule` |
| `published` | Live, and `content` equals `liveContent`             | `unpublish`                                        |
| `changed`   | Live, and `content` has edits that aren't            | `publish`, `schedule`, `discard`, `unpublish`      |

- **Versions.** Every save and action moves `version` on, and each one sends the version the page last had. An older one
  is a `CONFLICT`, so a forgotten tab can't save over newer text or publish what its admin hasn't seen. The page then
  stops saving and says so (`isMovedOn`).
- **Autosave** (`use-autosave.ts`) waits 1.5 s after typing stops, sends one save at a time, tries a failed one again
  after 10 s, warns on a closed tab while something isn't saved, and saves on the way to another page. It calls the client
  directly, outside React, so what's typed just before leaving still goes.
- **Unpublish** deletes the live row and keeps the draft, its files and its `pageId`, so it comes back at the same address.
  A schedule ends with it. **Delete** only takes a draft that isn't live or scheduled, with its files.

## Publishing

`parsePublishable` decides what can go out, and the publish button's checklist runs the same function in the browser. It
asks for a title, summary and kind, a category for a notice, a cover for an occasion poster, and an English version that's
whole or removed. It also cleans the Persian text as imports are cleaned (`normalizePersianText`, Persian digits, empty
lines dropped), and leaves the English alone but for its outer spaces.

`publishDraft`, in one transaction:

1. locks the draft and checks its version;
2. writes or updates the live row (`goLive`). A new row is dated today in Iran, and an update keeps its date;
3. drops the article's hero slide if its photo isn't in what went out, and says so (`heroSlideDropped`);
4. copies the cleaned content into `content` and `liveContent`, ending any schedule;
5. releases the files the content no longer uses.

Releasing a file queues its deletion in that transaction ([jobs.md](../backend/jobs.md)), so it goes a moment after the
commit. Then it logs who published what, which stands in for an article's history until there's one. The writing page
then refreshes the home feed, the offices and the hero's queries.

**Scheduling** stores `publishAt`. The `article.publish-due` job ([jobs.md](../backend/jobs.md)) looks once a minute and
publishes what's due through the same `goLive`, on the locked row. The schedule fires once however many processes run,
and the lock would still let only one send an article out. One whose time passed while the server was down goes out when
it's back. One that no longer has what publishing asks for stays off, its schedule ends (`publishMissedAt`), and the
error goes to the error viewer. Trying every minute would send it out half written the moment it became valid.

## General Pictures

Stock photos for written articles without a cover, kept by the admin in a dialog under the cover field
(`general-pictures.tsx`): pick one for this article, add one (the plus tile), or delete one (its trash button). They're
shared by every article, so the dialog says so, and a delete says how many live articles show the picture.

- **Which one an article shows:** its pick (`content.generalImage`), else the first, the oldest added. Picking the first
  stores no pick, so the article follows the default. A cover always wins.
- **The live row holds a copy.** Publishing writes the picture's `full` place into `feed_article.image_url`, as a cover's,
  with `general_image_id` naming it, so the cards, the hero, the article page and link previews need no change. The
  picture stays share-locked until the publish commits, so a delete can't miss it.
- **Every change keeps those copies right.** Adding a picture gives it to the written articles published without any;
  deleting one moves its articles to the first left, or to none. A draft that picked a deleted picture gets the first
  at its next publish.
- **Only written articles.** A mirrored one shows what the old site has.
- The picture is an `article` media, attached to its `general_image` row and deleted with it.

## The Writing Page

- **Each language has its own editor** (`useBodyEditor`), so undo, the caret and an upload on its way stay with it. The
  Persian one is right to left, the English one left to right, and each line turns by `lineDirection`, as on the page.
- **Undo stops** where the page puts in text it didn't type (`showBody`): after a publish, which may have deleted the
  files undo would bring back, a discard, and a version started or removed.
- **Photos, photo sets, files and tables** are nodes drawn with the page's own parts (`block-nodes.tsx`). Selecting one
  shows the cyan bar over it (`block-bar.tsx`), drawn beside the editor, so a description typed there is an ordinary
  field.
- **Uploads** hold their place in the article as a decoration while they go (`article-uploads.ts`), so nothing
  half-uploaded can be saved or undone. A file dropped or pasted on the article uploads instead of leaving the page.
- **What's stored** is `storableBody`: what the page reads, without what Tiptap adds for itself or the empty line it
  keeps for the caret.
- **Preview** saves, then opens `/admin/articles/<id>/preview` in a tab named after the article, so pressing it again
  refreshes that tab. The tab is opened by the click itself, before the save, since a browser blocks one opened after
  waiting. The English tab opens the `/en` preview.
- **Visitors never download the editor.** Tiptap is imported only inside `src/routes/admin_articles_draftId/`, and the
  router splits each route into its own chunk. Don't import from that slice anywhere else; move what another route needs
  to shared code without Tiptap in it.

## Adding to What an Article Can Hold

A quote block, say. All of these, in one change (the editor offers exactly what the page draws):

1. **The list:** its schema in `article-body.ts`'s block union.
2. **The page:** draw it in `components/shared/article/article-body.tsx`.
3. **The editor:** its extension in `ARTICLE_EXTENSIONS` (`article-extensions.ts`), a toolbar control, and for a block
   that's one thing to the caret, a node view in `block-nodes.tsx` and what the bar offers in `block-bar.tsx`.
4. **The server's checks** in `article-draft/validation.ts`: `keepAllowedBlock` (a block that holds a file keeps only the
   draft's own), `usedAssetKeys` (or a publish deletes its file), `cleanPersianBlock` and `blockHasContent`.
5. **Addresses:** a block that holds a file goes through `bodyWithFileUrls` (`home-feed/mapper.ts`).
6. **Imports**, if the old site's articles have it: `parseArticlePage`, then `seed feed --refresh` on the server
   ([home-feed.md](../backend/home-feed.md)).
7. **The test:** add the node or mark to the names `article-extensions.test.ts` expects, and a line of its stored shape to
   the test after it. The test is what catches an extension that brings more than the page draws.

A new kind is `FEED_KINDS` (`home-feed/constants.ts`), its category in `KIND_CATEGORY`, or `NOTICE_CATEGORIES` for one the
admin picks, and the home page block that shows it (`getHomeFeed`).

## Tests

`article-draft/integration.test.ts` and `hero-slide/integration.test.ts` run against the real database and cover what
matters: only an admin reaches any of this, a draft or scheduled article is never readable publicly, an older tab can't
win, a due article publishes once, English can't go out half done, and files go only when nothing uses them. Deleting the
`feed_article` rows a test made deletes their hero slides too ([home-feed.md](../backend/home-feed.md#the-heros-carousel)).

## Left Out on Purpose

| Left out                                        | Why                                                                                |
| ----------------------------------------------- | ---------------------------------------------------------------------------------- |
| Blog                                            | The home page has none                                                             |
| A notice under two tabs                         | One category is simpler. Easy to add if it's missed                                |
| Changing an article's date                      | It's the day it went live, which keeps the home page's order honest                |
| A scheduled take-down                           | Scheduled release was asked for; unpublishing is by hand                           |
| Quote blocks, italics, colors, alignment        | The article page doesn't draw them                                                 |
| Turning Telegram's ✳️ and ◀️ into structure     | The admin can use headings and lists. Could be added on paste                      |
| Article history                                 | No revisions anywhere, by the user's decision; each publish is logged              |
| Copying or cutting one selected photo or file   | Chromium doesn't hand those keys to the editor while only a block is selected      |
| Digits in an English line                       | Cleaning turns every digit in a Persian body Persian («Version ۳.۱۲»), imports too |
| Moving old photos and files, ending the crawler | That's the cutover                                                                 |
