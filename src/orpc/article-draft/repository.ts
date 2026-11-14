import { and, asc, desc, eq, getTableColumns, inArray, lte } from "drizzle-orm";

import type { Database } from "#/db/client.server";
import { articleDraft, articleDraftAsset, feedArticle } from "#/db/schema";

/*===== Types =====*/
export type ArticleDraftRecord = typeof articleDraft.$inferSelect;
export type ArticleDraftAssetRecord = typeof articleDraftAsset.$inferSelect;

/** A draft with the day it went live, while it's live. */
export type ArticleDraftWithDate = ArticleDraftRecord & { publishedOn: string | null };

/** What a publish writes on the live row, every time. */
export type LiveArticleValues = Required<
  Pick<
    typeof feedArticle.$inferInsert,
    | "kind"
    | "category"
    | "title"
    | "summary"
    | "imageUrl"
    | "imageWidth"
    | "imageHeight"
    | "generalImageId"
    | "body"
    | "bodyEn"
    | "source"
  >
>;

/*===== Drafts =====*/
const draftWithDate = { ...getTableColumns(articleDraft), publishedOn: feedArticle.publishedOn };

export function findDrafts({ db }: { db: Database }): Promise<ArticleDraftWithDate[]> {
  return db
    .select(draftWithDate)
    .from(articleDraft)
    .leftJoin(feedArticle, eq(articleDraft.feedArticleId, feedArticle.id))
    .orderBy(desc(articleDraft.createdAt));
}

export async function findDraft({ db, id }: { db: Database; id: string }): Promise<ArticleDraftWithDate | undefined> {
  const [row] = await db
    .select(draftWithDate)
    .from(articleDraft)
    .leftJoin(feedArticle, eq(articleDraft.feedArticleId, feedArticle.id))
    .where(eq(articleDraft.id, id))
    .limit(1);
  return row;
}

export async function findDraftIdByPage({
  db,
  pageId,
}: {
  db: Database;
  pageId: string;
}): Promise<{ id: string } | undefined> {
  const [row] = await db
    .select({ id: articleDraft.id })
    .from(articleDraft)
    .where(eq(articleDraft.pageId, pageId))
    .limit(1);
  return row;
}

/** The articles whose time has come, the longest waiting first. */
export async function findDueDraftIds({ db, now }: { db: Database; now: Date }): Promise<string[]> {
  const rows = await db
    .select({ id: articleDraft.id })
    .from(articleDraft)
    .where(lte(articleDraft.publishAt, now))
    .orderBy(asc(articleDraft.publishAt));
  return rows.map((row) => row.id);
}

/** The draft, locked until the transaction ends, so a publish and anything racing it happen one after the other. */
export async function lockDraft({ db, id }: { db: Database; id: string }): Promise<ArticleDraftRecord | undefined> {
  const [row] = await db.select().from(articleDraft).where(eq(articleDraft.id, id)).limit(1).for("update");
  return row;
}

export async function insertDraft({
  db,
  values,
}: {
  db: Database;
  values: Pick<typeof articleDraft.$inferInsert, "pageId" | "content">;
}): Promise<ArticleDraftRecord> {
  const [row] = await db.insert(articleDraft).values(values).returning();
  if (!row) throw new Error("insertDraft: insert returned no row");
  return row;
}

/**
 * Saves the working copy if the draft is still at `version`. One statement, so two tabs saving at once can't both win.
 *
 * @returns The saved draft, or undefined when it's unknown or has moved on.
 */
export async function saveDraftContent({
  db,
  id,
  version,
  content,
}: {
  db: Database;
  id: string;
  version: number;
  content: ArticleDraftRecord["content"];
}): Promise<ArticleDraftRecord | undefined> {
  const [row] = await db
    .update(articleDraft)
    .set({ content, version: version + 1 })
    .where(and(eq(articleDraft.id, id), eq(articleDraft.version, version)))
    .returning();
  return row;
}

export async function updateDraft({
  db,
  id,
  values,
}: {
  db: Database;
  id: string;
  values: Partial<
    Pick<
      typeof articleDraft.$inferInsert,
      "content" | "liveContent" | "publishAt" | "publishMissedAt" | "feedArticleId" | "version"
    >
  >;
}): Promise<ArticleDraftRecord> {
  const [row] = await db.update(articleDraft).set(values).where(eq(articleDraft.id, id)).returning();
  if (!row) throw new Error(`updateDraft: draft ${id} not found`);
  return row;
}

export async function deleteDraftRow({ db, id }: { db: Database; id: string }): Promise<void> {
  await db.delete(articleDraft).where(eq(articleDraft.id, id));
}

/*===== Assets =====*/
export function findDraftAssets({
  db,
  draftId,
}: {
  db: Database;
  draftId: string;
}): Promise<ArticleDraftAssetRecord[]> {
  return db.select().from(articleDraftAsset).where(eq(articleDraftAsset.draftId, draftId));
}

export async function insertDraftAsset({
  db,
  values,
}: {
  db: Database;
  values: Pick<typeof articleDraftAsset.$inferInsert, "draftId" | "key" | "mediaId">;
}): Promise<void> {
  await db.insert(articleDraftAsset).values(values);
}

export async function deleteDraftAssets({ db, ids }: { db: Database; ids: string[] }): Promise<void> {
  if (ids.length === 0) return;
  await db.delete(articleDraftAsset).where(inArray(articleDraftAsset.id, ids));
}

/*===== The Live Row =====*/
/** Puts a written article on the site. It has no `url`, which is what keeps the crawler's upsert away from it. */
export async function insertLiveArticle({
  db,
  pageId,
  publishedOn,
  values,
}: {
  db: Database;
  pageId: string;
  publishedOn: string;
  values: LiveArticleValues;
}): Promise<string> {
  const [row] = await db
    .insert(feedArticle)
    .values({ ...values, pageId, publishedOn })
    .returning({ id: feedArticle.id });
  if (!row) throw new Error("insertLiveArticle: insert returned no row");
  return row.id;
}

/** Changes what's on the site. Its date stays: it's the day it went live. */
export async function updateLiveArticle({
  db,
  id,
  values,
  now,
}: {
  db: Database;
  id: string;
  values: LiveArticleValues;
  now: Date;
}): Promise<void> {
  await db
    .update(feedArticle)
    .set({ ...values, updatedAt: now })
    .where(eq(feedArticle.id, id));
}

export async function deleteLiveArticle({ db, id }: { db: Database; id: string }): Promise<void> {
  await db.delete(feedArticle).where(eq(feedArticle.id, id));
}
