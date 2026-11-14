import { and, asc, count, eq, isNotNull, isNull, ne } from "drizzle-orm";

import type { Database } from "#/db/client.server";
import { feedArticle, generalImage, media } from "#/db/schema";
import type { MediaRecord } from "#/orpc/media/repository";

/*===== Reads =====*/
export type GeneralImageRecord = typeof generalImage.$inferSelect;
export type GeneralImageWithMedia = { image: GeneralImageRecord; media: MediaRecord };

/** The first is the default, so the order is the one they were added in, and never changes. */
const firstFirst = [asc(generalImage.createdAt), asc(generalImage.id)] as const;

/** Every picture with its media row and how many live articles show it. */
export async function findGeneralImages({
  db,
}: {
  db: Database;
}): Promise<(GeneralImageWithMedia & { usedBy: number })[]> {
  const used = db
    .select({ id: feedArticle.generalImageId, usedBy: count().as("used_by") })
    .from(feedArticle)
    .where(isNotNull(feedArticle.generalImageId))
    .groupBy(feedArticle.generalImageId)
    .as("used");
  const rows = await db
    .select({ image: generalImage, media, usedBy: used.usedBy })
    .from(generalImage)
    .innerJoin(media, eq(generalImage.mediaId, media.id))
    .leftJoin(used, eq(used.id, generalImage.id))
    .orderBy(...firstFirst);
  return rows.map((row) => ({ ...row, usedBy: Number(row.usedBy ?? 0) }));
}

/**
 * One picture, or the first when `id` is null or gone, held with a share lock until the transaction ends: a delete
 * waits for it, then moves the article written here along with the rest.
 */
export async function findGeneralImageForUse({
  db,
  id,
}: {
  db: Database;
  id: string | null;
}): Promise<GeneralImageWithMedia | undefined> {
  if (id) {
    const [chosen] = await db
      .select({ image: generalImage, media })
      .from(generalImage)
      .innerJoin(media, eq(generalImage.mediaId, media.id))
      .where(eq(generalImage.id, id))
      .for("share", { of: generalImage });
    if (chosen) return chosen;
  }
  const lockFirst = () =>
    db
      .select({ image: generalImage, media })
      .from(generalImage)
      .innerJoin(media, eq(generalImage.mediaId, media.id))
      .orderBy(...firstFirst)
      .limit(1)
      .for("share", { of: generalImage });
  // A first picture deleted while this waited for its lock comes back as no row, not as the next one: ask again.
  const [first] = await lockFirst();
  return first ?? (await lockFirst())[0];
}

/** A picture, locked until the transaction ends. */
export async function lockGeneralImage({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<GeneralImageRecord | undefined> {
  const [row] = await db.select().from(generalImage).where(eq(generalImage.id, id)).for("update");
  return row;
}

/** The first picture other than `except`, with its media row. */
export async function findFirstGeneralImage({
  db,
  except,
}: {
  db: Database;
  except?: string;
}): Promise<GeneralImageWithMedia | undefined> {
  const [first] = await db
    .select({ image: generalImage, media })
    .from(generalImage)
    .innerJoin(media, eq(generalImage.mediaId, media.id))
    .where(except ? ne(generalImage.id, except) : undefined)
    .orderBy(...firstFirst)
    .limit(1);
  return first;
}

/*===== Writes =====*/

export async function insertGeneralImage({ db, mediaId }: { db: Database; mediaId: string }): Promise<string> {
  const [row] = await db.insert(generalImage).values({ mediaId }).returning({ id: generalImage.id });
  if (!row) throw new Error("insertGeneralImage: insert returned no row");
  return row.id;
}

export async function deleteGeneralImage({ db, id }: { db: Database; id: string }): Promise<void> {
  await db.delete(generalImage).where(eq(generalImage.id, id));
}

/** What a live article holds for a general picture: its place, size and which one it is. Null values for none. */
export type ArticleGeneralImage = {
  imageUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  generalImageId: string | null;
};

/** Moves every live article showing picture `from` to `to`. */
export async function moveArticlesOffGeneralImage({
  db,
  from,
  to,
}: {
  db: Database;
  from: string;
  to: ArticleGeneralImage;
}): Promise<number> {
  const moved = await db
    .update(feedArticle)
    .set(to)
    .where(eq(feedArticle.generalImageId, from))
    .returning({ id: feedArticle.id });
  return moved.length;
}

/** Gives `to` to every written article with no photo at all: the ones published while there was no general picture. */
export async function fillArticlesWithoutImage({ db, to }: { db: Database; to: ArticleGeneralImage }): Promise<number> {
  const filled = await db
    .update(feedArticle)
    .set(to)
    .where(and(isNotNull(feedArticle.pageId), isNull(feedArticle.imageUrl)))
    .returning({ id: feedArticle.id });
  return filled.length;
}
