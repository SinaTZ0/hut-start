# Media (Images and Files)

How the app stores, processes and serves uploaded images, and stores and serves downloadable files.

## Overview

```text
upload:  browser ──multipart──▶ TanStack Start (oRPC media.upload) ──sharp──▶ WebP variants ──S3 PUT──▶ bucket
serve:   browser ──GET <MEDIA_PUBLIC_URL>/…──▶ (production: Caddy) ──▶ bucket (read-only, files only)
```

- **Any S3-compatible store.** Development uses SeaweedFS from `compose.dev.yaml`. The code only speaks the S3 API
  (`@aws-sdk/client-s3`, `src/lib/storage.server.ts`), so the store can change without code changes.
- **The app writes.** Uploads go through the server, which checks, converts and resizes the image, then puts every
  variant into the bucket. Users never write to the bucket directly.
- **Browsers read** straight from the bucket in development, and through a read-only proxy path (`/media`) in
  production.
- The original upload is never stored. Only the generated WebP variants are.

## Image Kinds and Variants

Each kind has a fixed set of variants, generated once at upload (`src/orpc/media/constants.ts`).

- **cover** crops to exactly the given size, keeping the most interesting part of the image (sharp's `attention`).
- **inside** fits the image inside the box and keeps its aspect ratio. It never upscales.

| Kind       | Variant | Mode   | Size (px)   |
| ---------- | ------- | ------ | ----------- |
| `avatar`   | `thumb` | cover  | 96 × 96     |
|            | `md`    | cover  | 320 × 320   |
| `image`    | `thumb` | cover  | 320 × 240   |
|            | `card`  | cover  | 800 × 600   |
|            | `full`  | inside | 1600 × 1600 |
| `portrait` | `thumb` | cover  | 192 × 240   |
|            | `md`    | cover  | 480 × 600   |
| `article`  | `md`    | inside | 800 × 800   |
|            | `full`  | inside | 1600 × 1600 |

Sizes are about twice the largest CSS size each one is shown at. Add a kind when a new use needs different variants,
and allow it per role in `MEDIA_UPLOAD_KINDS_BY_ROLE`. A page's preview image (`/admin/pages`) is an `article`, so a
shared page and a shared article look alike, and so is a general picture (`general_image`,
[article-editor.md](../frontend/article-editor.md#general-pictures)).

`article` never crops, because the media team's banners and posters carry text to their edges. Cards show `md` and the
article page `full`. The editor uploads it through its own procedure, which records it on the article in the same
request ([Article Photos and Files](#article-photos-and-files)).

Every image also gets a **placeholder**: a 16 px wide WebP stored inline in the database as a data URI (about 200
bytes), shown blurred while the real image loads.

## Processing Rules

All processing uses [sharp](https://sharp.pixelplumbing.com/) (`processing.server.ts`).

1. **Limits:** at most **10 MB** per file and **40 megapixels**. Larger files are rejected before decoding.
2. **Check the real type** with sharp, never the file name or `Content-Type`. Accept `jpeg`, `png` and `webp`; reject
   everything else (HEIC included) with a message in the request's language.
3. **Rotate** by the EXIF orientation, then **drop all metadata**: phone photos carry GPS location.
4. **Convert to sRGB** and **flatten transparency** onto `FLATTEN_BACKGROUND`, except avatars.
5. **Encode WebP** at quality 80 (`thumb`: 72), `effort: 4`.

## Storage Keys and URLs

```text
{kind}/{mediaId}/{variant}.webp        e.g. image/7f3c…/card.webp
```

`mediaId` is a fresh UUID per upload, so a URL never changes content and is cached forever
(`Cache-Control: public, max-age=31536000, immutable`). URLs are built from `MEDIA_PUBLIC_URL`.

## Database and Upload Flow

One `media` table records every upload (`src/db/schema.ts`). Entities point to it with a nullable foreign key
(`on delete set null`), e.g. `note.imageMediaId`.

1. The form uploads the file as soon as it's picked, through `media.upload` (`kind` + `File`). Only signed-in users,
   and only the kinds their role may upload. A user may have 30 uploads waiting to be attached
   (`MAX_UNATTACHED_MEDIA_PER_USER`); past that, uploads are refused until forms are saved or the cleanup has run.
   An article's photos don't count against it: each is attached as it arrives.
2. The server writes every variant, then inserts the row, and returns its ID, URLs and placeholder. If a write fails
   halfway, the variants already written are deleted, so a row only exists when all its variants do.
3. Saving the form sends the media ID. The entity's service calls `attachMedia` in the transaction that writes the
   entity. It checks the kind and the uploader and claims the upload by setting `attachedAt`; if the entity's write
   fails, the claim rolls back with it. A media belongs to one entity: one that is already attached is refused, so
   two entities never share an image (deleting one would take the other's). An entity whose image didn't change
   doesn't attach it again. An upload can only be attached within 24 hours (`MEDIA_ATTACH_WINDOW_MS`); after that the
   form shows the image as unusable and the user picks it again.
4. When an entity is deleted or its image replaced, the service calls `releaseMedia`
   (`src/orpc/media/jobs.server.ts`) in the same transaction. It clears `attachedAt` and queues the `media.discard`
   job in that transaction, so the request doesn't wait on the bucket. The job deletes the files and the row (bucket
   first) a moment after the commit, and is retried when the bucket fails ([jobs.md](./jobs.md)). It leaves a media
   alone that was attached again in the meantime. `removeNote` shows it (`src/orpc/note/service.ts`).
5. **Cleanup:** uploads whose form was never saved are orphans. The `media.cleanup` job
   (`src/orpc/media/jobs.server.ts`) runs `deleteOrphanedMedia` every hour. It deletes media still unattached 25 hours
   after upload (`ORPHANED_MEDIA_AGE_MS`), in batches of 200 until none are left, through `deleteMedia`. The extra hour
   past the attach window means a save and the cleanup can never race. The `attached_at, created_at` index serves the
   scan. It also catches a released media whose `media.discard` job ran out of tries.

### Deleting a User

`media.uploaded_by` is `on delete restrict`, so the database refuses to delete a user who still has media rows. That
is deliberate: a cascade would remove the rows and leave their files in the bucket with nothing pointing at them. Code
that deletes an account first deletes that user's entities through their services (which release their media) and
then any media still left with `deleteMedia`, and only then the user.

## Files

Downloadable files (a department's curriculum, track plans, lab files) go in the same bucket, but nothing is done to them,
so they have no variants and no `media` row (`src/lib/stored-file.server.ts`).

- **Where:** `file/{id}.{format}`. A row's url holds that key, or a link to another site for a file not moved yet: a lab
  file's `url`, or each entry of a curriculum row's `files` list. `fileUrl` turns it into the address a browser
  uses. A new file gets a new key, so a URL never changes content.
- **No table, no cleanup job:** an admin replaces a file and saves it in one request (`page.file`), so nothing waits
  for a form to be saved. Files are only replaced from a page, never added or taken off: that's the agent's work. The
  old file is let go with `releaseFile` in the transaction that saves the row, which queues the `file.discard` job
  ([jobs.md](./jobs.md)): it's deleted a moment after the commit, retried if the bucket fails, and if it runs out of
  tries the unused file stays. A new file whose save was refused is let go the same way.
- **Checks:** at most 20 MB (`FILE_MAX_BYTES`), admin only. The format comes from the file's first bytes, not its name or
  `Content-Type`. The name only settles what the bytes can't: `.doc` shares its bytes with Excel and PowerPoint, and
  `.docx` with zip and Office ones, so any other name there is refused.
- **Serving:** always `Content-Disposition: attachment`, with the name it came with, so a browser saves a file instead of
  showing it on our domain.
- **Existing files:** the files still on the old sites were copied into storage when the departments were first
  loaded on the server. A page's starting document (`src/content/`) links them where they were, and a link stays a
  link until an admin replaces it with a file.

## Article Photos and Files

A written article ([article-editor.md](../frontend/article-editor.md)) keeps its photos and files in the same bucket, but
not by the form flow above: an article saves itself as the admin types and goes live later, and undo or **Discard
changes** can bring back a photo the admin removed. So its files live by its working copy instead.

```text
upload:   articleDraft.uploadPhoto / uploadFile (names the draft)
            → store it (an `article` media, or a file) → one transaction: lock the draft, attach, row in article_draft_asset
publish:  one transaction: go live, release what the content no longer uses (queues the deletions)
delete:   one transaction: release every file of the draft (queues the deletions), delete it
```

- **One request.** An upload names its working copy and records itself in `article_draft_asset` there and then. A photo
  is attached at once, so the 24-hour attach window and the orphan cleanup don't come into it. If the draft was deleted
  while the file uploaded, the file is deleted and the answer is `NOT_FOUND`.
- **Kept until a publish leaves them unused** (the editor plan's rule 7). Removing a photo while writing deletes nothing.
  Each publish deletes the files neither language's body nor the cover uses (`usedAssetKeys`). A photo whose delete then
  fails is retried by its job, and if it runs out of tries the hourly cleanup still finds it; a file that runs out of
  tries stays.
- **Only ours.** A save drops any photo, photo set image, file or cover that isn't in the draft's `article_draft_asset`
  rows (`keepAllowed`), so a written article can't hotlink. The editor can't produce one; it would take a forged request,
  or undo bringing back a photo a publish has deleted.
- **Places, not addresses.** The content holds a photo's `full` key (`article/{mediaId}/full.webp`) and a file's key
  (`file/{id}.{format}`). The API turns them into addresses on the way out (`objectUrl`), and a card swaps `full` for `md`
  (`cardPhotoUrl`). The writing page gets `filesUrl` to show them itself.
- **No placeholder.** The article page draws photos with their stored size, as mirrored ones, not through `MediaImage`.
- **Files** are checked as [above](#files): 20 MB, by their first bytes, always downloaded. They have no `media` row, so
  `article_draft_asset.mediaId` is null for them.

## Rendering

`MediaImage` (`src/components/shared/media-image/`) takes the media and a variant name and renders an `<img>` with its
intrinsic `width` and `height` (no layout shift), `loading="lazy"` unless `priority`, and the blurred placeholder as
its background. `alt` text is required.

## Production

`compose.prod.yaml` runs SeaweedFS with no published ports and serves the bucket read-only behind the app's own origin
through Caddy (`deploy/Caddyfile`, docs/deployment.md):

- Only `GET`/`HEAD` of a path shaped like `/media/{kind}/{mediaId}/{variant}.webp` or `/media/file/{id}.{format}` reaches
  the store. That shape blocks bucket listing and every other S3 operation, and the query string is dropped. Anything
  else under `/media` is a 404.
- Visitors' `Authorization` and `Cookie` headers are never forwarded. Reads use the store's `anonymous` identity, which
  may only read the bucket.
- The app writes with its own identity (read and write on its bucket only). Creating the bucket needs the `admin`
  identity, which only the one-time `storage-init` job gets.
- Files keep the `Cache-Control: immutable` they were uploaded with: a media key never changes content.

## Configuration

| Variable           | Development (`compose.dev.yaml`)  | Production                |
| ------------------ | --------------------------------- | ------------------------- |
| `S3_ENDPOINT`      | `http://localhost:8333`           | `http://seaweedfs:8333`   |
| `S3_BUCKET_NAME`   | `app-media`                       | the project's bucket      |
| `S3_ACCESS_KEY`    | any (S3 auth is off locally)      | the app's identity key    |
| `S3_SECRET_KEY`    | any                               | the app's identity secret |
| `S3_REGION`        | `us-east-1`                       | `us-east-1`               |
| `MEDIA_PUBLIC_URL` | `http://localhost:8333/app-media` | `/media`                  |
