import type { Database } from "#/db/client.server";
import { createLogger } from "#/lib/logger.server";
import { mediaKey, mediaUrl } from "#/lib/storage.server";
import { getMediaVariantSize, MEDIA_VARIANTS } from "#/orpc/media/constants";
import { attachMedia, discardMedia, releaseMedia } from "#/orpc/media/service";
import type { GeneralImage } from "#/orpc/general-image/contract";
import {
  type ArticleGeneralImage,
  deleteGeneralImage,
  fillArticlesWithoutImage,
  findFirstGeneralImage,
  findGeneralImageForUse,
  findGeneralImages,
  type GeneralImageWithMedia,
  insertGeneralImage,
  lockGeneralImage,
  moveArticlesOffGeneralImage,
} from "#/orpc/general-image/repository";
import { m } from "#/paraglide/messages";

const log = createLogger("general-image");

/*===== General Pictures =====*/
// Stock photos for written articles with no cover of their own (docs/frontend/article-editor.md → General Pictures). The
// live article holds the picture's place as its own `imageUrl`, so cards, the hero and link previews read it as any
// cover; `generalImageId` says it's borrowed. Every change here keeps those copies right: adding the first picture fills
// the articles that had none, and deleting one moves its articles to the first left.

/** Stored and sized as an article's cover is. */
const KIND = "article";

/** The size and place a live article holds for a picture: `full`, as a cover is. */
function articleValues(found: GeneralImageWithMedia | undefined): ArticleGeneralImage {
  if (!found) return { imageUrl: null, imageWidth: null, imageHeight: null, generalImageId: null };
  const { width, height } = getMediaVariantSize({
    spec: MEDIA_VARIANTS.article.full,
    mediaWidth: found.media.width,
    mediaHeight: found.media.height,
  });
  return {
    imageUrl: mediaKey({ kind: KIND, mediaId: found.media.id, variant: "full" }),
    imageWidth: width,
    imageHeight: height,
    generalImageId: found.image.id,
  };
}

function toGeneralImage({ image, media, usedBy }: GeneralImageWithMedia & { usedBy: number }): GeneralImage {
  return {
    id: image.id,
    url: mediaUrl({ kind: KIND, mediaId: media.id, variant: "md" }),
    width: media.width,
    height: media.height,
    usedBy,
  };
}

/*===== For an Article =====*/

/**
 * What a written article with no cover shows: `chosen` while it exists, else the first picture, else nothing. Call it
 * in the transaction that writes the article: the picture stays locked until it ends, so a delete can't miss it.
 */
export async function generalImageForArticle({
  db,
  chosen,
}: {
  db: Database;
  chosen: string | null;
}): Promise<ArticleGeneralImage> {
  return articleValues(await findGeneralImageForUse({ db, id: chosen }));
}

/*===== List =====*/

/** Every picture, the default first. */
export async function listGeneralImages({ db }: { db: Database }): Promise<GeneralImage[]> {
  return (await findGeneralImages({ db })).map(toGeneralImage);
}

/*===== Add =====*/

/**
 * Adds an uploaded `article` media as a picture. When it's the only one, the written articles published without any
 * picture get it.
 *
 * @returns `invalid` when the upload can't be claimed (not the admin's, another kind, used already, or too old).
 */
export async function addGeneralImage({
  db,
  userId,
  mediaId,
}: {
  db: Database;
  userId: string;
  mediaId: string;
}): Promise<{ kind: "ok" } | { kind: "invalid"; message: string }> {
  const outcome = await db.transaction(async (tx) => {
    const attached = await attachMedia({ db: tx, mediaId, kind: KIND, userId });
    if (attached.kind === "invalid") return { kind: "invalid", message: m.general_image_error_unusable() } as const;
    const id = await insertGeneralImage({ db: tx, mediaId });
    const filled = await fillArticlesWithoutImage({
      db: tx,
      to: articleValues(await findFirstGeneralImage({ db: tx })),
    });
    return { kind: "ok", id, filled } as const;
  });
  if (outcome.kind === "ok") log.info({ userId, id: outcome.id, filled: outcome.filled }, "general picture added");
  return outcome.kind === "ok" ? { kind: "ok" } : outcome;
}

/*===== Remove =====*/

/**
 * Deletes a picture and its files. The articles showing it move to the first picture left, or to none. A draft that
 * picked it gets the first when it's next published.
 */
export async function removeGeneralImage({
  db,
  userId,
  id,
}: {
  db: Database;
  userId: string;
  id: string;
}): Promise<{ kind: "ok" } | { kind: "not-found" }> {
  const outcome = await db.transaction(async (tx) => {
    const current = await lockGeneralImage({ db: tx, id });
    if (!current) return { kind: "not-found" } as const;
    const next = await findFirstGeneralImage({ db: tx, except: id });
    const moved = await moveArticlesOffGeneralImage({ db: tx, from: id, to: articleValues(next) });
    await deleteGeneralImage({ db: tx, id });
    await releaseMedia({ db: tx, mediaId: current.mediaId });
    return { kind: "ok", mediaId: current.mediaId, moved } as const;
  });
  if (outcome.kind === "not-found") return outcome;

  await discardMedia({ db, mediaId: outcome.mediaId });
  log.info({ userId, id, moved: outcome.moved }, "general picture removed");
  return { kind: "ok" };
}
