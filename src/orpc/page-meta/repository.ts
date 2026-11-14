import { eq } from "drizzle-orm";

import type { Database } from "#/db/client.server";
import { media, pageMeta } from "#/db/schema";
import type { MediaRecord } from "#/orpc/media/repository";

/*===== Reads =====*/
export type PageMetaRecord = typeof pageMeta.$inferSelect;
export type PageMetaValues = Omit<PageMetaRecord, "pageId" | "updatedAt">;

/** Every page's row, with its image's media row when it has one. */
export async function findAllPageMeta({
  db,
}: {
  db: Database;
}): Promise<{ meta: PageMetaRecord; image: MediaRecord | null }[]> {
  return db
    .select({ meta: pageMeta, image: media })
    .from(pageMeta)
    .leftJoin(media, eq(pageMeta.imageMediaId, media.id));
}

/** A page's row, locked until the transaction ends, so two saves can't each keep an image the other replaced. */
export async function lockPageMeta({
  db,
  pageId,
}: {
  db: Database;
  pageId: string;
}): Promise<PageMetaRecord | undefined> {
  const [row] = await db.select().from(pageMeta).where(eq(pageMeta.pageId, pageId)).for("update");
  return row;
}

/*===== Writes =====*/

export async function upsertPageMeta({
  db,
  pageId,
  values,
}: {
  db: Database;
  pageId: string;
  values: PageMetaValues;
}): Promise<void> {
  const updatedAt = new Date();
  await db
    .insert(pageMeta)
    .values({ pageId, ...values, updatedAt })
    .onConflictDoUpdate({ target: pageMeta.pageId, set: { ...values, updatedAt } });
}

export async function deletePageMeta({ db, pageId }: { db: Database; pageId: string }): Promise<void> {
  await db.delete(pageMeta).where(eq(pageMeta.pageId, pageId));
}
