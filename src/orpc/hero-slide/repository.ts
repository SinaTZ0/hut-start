import { and, asc, count, desc, eq, inArray, isNotNull, max, notInArray, or, sql, type SQL } from "drizzle-orm";

import type { Database } from "#/db/client.server";
import { feedArticle, heroSlide } from "#/db/schema";
import type { FeedArticleRecord } from "#/orpc/home-feed/repository";

/*===== Types =====*/
export type HeroSlideRecord = typeof heroSlide.$inferSelect;

/** A stored article with what every page of it needs. Only these can be chosen or shown. */
export type ShowableArticle = FeedArticleRecord & { kind: string; category: string };

export type ChosenSlide = { slide: HeroSlideRecord; article: ShowableArticle };

const showable = and(isNotNull(feedArticle.kind), isNotNull(feedArticle.category));

// The cover, or a photo or photo set in the body: `@>` matches when any block of the body has that type.
const HAS_PHOTO = or(
  isNotNull(feedArticle.imageUrl),
  sql`${feedArticle.body} @> '{"content":[{"type":"image"}]}'::jsonb`,
  sql`${feedArticle.body} @> '{"content":[{"type":"gallery"}]}'::jsonb`,
);

/*===== Reads =====*/
/** Every slide with its article, in the carousel's order. There are five at most. */
export function findSlides({ db }: { db: Database }): Promise<ChosenSlide[]> {
  return db
    .select({ slide: heroSlide, article: feedArticle })
    .from(heroSlide)
    .innerJoin(feedArticle, eq(heroSlide.articleId, feedArticle.id))
    .where(showable)
    .orderBy(asc(heroSlide.position), asc(heroSlide.createdAt)) as Promise<ChosenSlide[]>;
}

export async function countSlides({ db }: { db: Database }): Promise<number> {
  const [row] = await db.select({ total: count() }).from(heroSlide);
  return row?.total ?? 0;
}

/** A stored article by its ID, if a page of it can be drawn. Everything in `feed_article` is live. */
export async function findShowableArticle({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<ShowableArticle | undefined> {
  const [row] = await db
    .select()
    .from(feedArticle)
    .where(and(eq(feedArticle.id, id), showable))
    .limit(1);
  return row as ShowableArticle | undefined;
}

/** Stored articles with a photo, newest first, matching `where`. */
export function findArticlesWithPhotos({
  db,
  where,
  limit,
}: {
  db: Database;
  where: SQL[];
  limit: number;
}): Promise<ShowableArticle[]> {
  return db
    .select()
    .from(feedArticle)
    .where(and(showable, HAS_PHOTO, ...where))
    .orderBy(sql`${feedArticle.publishedOn} desc nulls last`, desc(feedArticle.createdAt))
    .limit(limit) as Promise<ShowableArticle[]>;
}

/** Which of these articles are slides already. */
export async function findChosenArticleIds({ db, ids }: { db: Database; ids: string[] }): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await db.select({ id: heroSlide.articleId }).from(heroSlide).where(inArray(heroSlide.articleId, ids));
  return new Set(rows.map((row) => row.id));
}

/*===== Writes =====*/
/**
 * Adds a slide after the others.
 *
 * @returns False when the article is a slide already.
 */
export async function insertSlide({
  db,
  articleId,
  photo,
}: {
  db: Database;
  articleId: string;
  photo: string;
}): Promise<boolean> {
  const [last] = await db.select({ position: max(heroSlide.position) }).from(heroSlide);
  const rows = await db
    .insert(heroSlide)
    .values({ articleId, photo, position: (last?.position ?? -1) + 1 })
    .onConflictDoNothing({ target: heroSlide.articleId })
    .returning({ id: heroSlide.id });
  return rows.length > 0;
}

export async function updateSlidePosition({
  db,
  id,
  position,
}: {
  db: Database;
  id: string;
  position: number;
}): Promise<void> {
  await db.update(heroSlide).set({ position }).where(eq(heroSlide.id, id));
}

/** @returns False when there was no such slide. */
export async function deleteSlide({ db, id }: { db: Database; id: string }): Promise<boolean> {
  const rows = await db.delete(heroSlide).where(eq(heroSlide.id, id)).returning({ id: heroSlide.id });
  return rows.length > 0;
}

/** Deletes the article's slide if its photo isn't one of `photos`. Returns how many went: zero or one. */
export async function deleteSlidesWithout({
  db,
  articleId,
  photos,
}: {
  db: Database;
  articleId: string;
  photos: string[];
}): Promise<number> {
  const rows = await db
    .delete(heroSlide)
    .where(and(eq(heroSlide.articleId, articleId), photos.length > 0 ? notInArray(heroSlide.photo, photos) : undefined))
    .returning({ id: heroSlide.id });
  return rows.length;
}

/** Locks the whole carousel for a change that reads it first (adding against the cap, swapping two places). */
export async function lockSlides({ db }: { db: Database }): Promise<void> {
  await db.execute(sql`lock table ${heroSlide} in share row exclusive mode`);
}
