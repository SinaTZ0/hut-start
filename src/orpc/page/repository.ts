import { eq } from "drizzle-orm";

import type { Database } from "#/db/client.server";
import { pageContent } from "#/db/schema";

/*===== Reads =====*/
export type PageContentRecord = typeof pageContent.$inferSelect;

/** A page's stored document, or nothing before its first edit. */
export async function findPageContent({
  db,
  pageId,
  lock = false,
}: {
  db: Database;
  pageId: string;
  /** Locks the row until the transaction ends, when there is one. */
  lock?: boolean;
}): Promise<PageContentRecord | undefined> {
  const query = db.select().from(pageContent).where(eq(pageContent.pageId, pageId)).limit(1);
  const [row] = lock ? await query.for("update") : await query;
  return row;
}

/** The `updatedAt` of every stored page, for `sitemap.xml`. */
export async function findPageDates({ db }: { db: Database }): Promise<{ pageId: string; updatedAt: Date }[]> {
  return db.select({ pageId: pageContent.pageId, updatedAt: pageContent.updatedAt }).from(pageContent);
}

/*===== Writes =====*/

/**
 * Reads a page's document and locks its row until the transaction ends, so two edits can't overwrite each other. A page
 * that was never edited gets its starting document stored first, so there's a row to lock.
 */
export async function lockPageContent({
  db,
  pageId,
  initial,
}: {
  db: Database;
  pageId: string;
  initial: unknown;
}): Promise<unknown> {
  await db.insert(pageContent).values({ pageId, content: initial }).onConflictDoNothing();
  const [row] = await db
    .select({ content: pageContent.content })
    .from(pageContent)
    .where(eq(pageContent.pageId, pageId))
    .for("update");
  if (!row) throw new Error(`No content row for ${pageId} after inserting one`);
  return row.content;
}

/** Writes a page's document and moves its «last updated». */
export async function savePageContent({
  db,
  pageId,
  content,
}: {
  db: Database;
  pageId: string;
  content: unknown;
}): Promise<void> {
  await db.update(pageContent).set({ content, updatedAt: new Date() }).where(eq(pageContent.pageId, pageId));
}
