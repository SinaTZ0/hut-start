import type { Database } from "#/db/client.server";
import { createLogger } from "#/lib/logger.server";
import { cardPhotoUrl, toFeedItem, toItem } from "#/orpc/home-feed/mapper";
import { containsWords, findPlacedPosters } from "#/orpc/home-feed/repository";
import { archiveWords } from "#/orpc/home-feed/service";
import type { HeroCandidate, HeroMenu } from "#/orpc/hero-slide/contract";
import {
  countSlides,
  deleteSlide,
  deleteSlidesWithout,
  findArticlesWithPhotos,
  findChosenArticleIds,
  findShowableArticle,
  findSlides,
  insertSlide,
  lockSlides,
  updateSlidePosition,
} from "#/orpc/hero-slide/repository";
import { articlePhotos, MAX_SLIDES, posterPlaces, slideShown } from "#/orpc/hero-slide/slides";

const log = createLogger("hero-slide");

/*===== Outcomes =====*/
type Done = { kind: "success" };
type NotFound = { kind: "not-found" };

/*===== Menu =====*/
/** The chosen slides in order, each saying whether the home page shows it, then the old site's in the places left. */
export async function listSlides({ db }: { db: Database }): Promise<HeroMenu> {
  const [chosen, posters] = await Promise.all([findSlides({ db }), findPlacedPosters({ db })]);

  return {
    slides: chosen.map((entry) => {
      const { slide, article } = entry;
      const item = toItem({ article, kind: article.kind, category: article.category });
      return {
        id: slide.id,
        articleId: article.id,
        title: item.title,
        kind: item.kind,
        publishedOn: item.publishedOn,
        url: item.url,
        photoUrl: cardPhotoUrl(slide.photo),
        shown: slideShown(entry),
      };
    }),
    posters: posterPlaces({ chosen, posters: posters.map(toFeedItem) }),
    max: MAX_SLIDES,
  };
}

const CANDIDATES_SHOWN = 12;

/** Live articles a slide can be made of, newest first. With no words, simply the newest. */
export async function searchCandidates({ db, q }: { db: Database; q: string }): Promise<HeroCandidate[]> {
  const articles = await findArticlesWithPhotos({
    db,
    where: containsWords(archiveWords(q)),
    limit: CANDIDATES_SHOWN,
  });
  const chosen = await findChosenArticleIds({ db, ids: articles.map((article) => article.id) });

  return articles.map((article) => {
    const item = toItem({ article, kind: article.kind, category: article.category });
    return {
      articleId: article.id,
      title: item.title,
      kind: item.kind,
      publishedOn: item.publishedOn,
      photos: articlePhotos(article).map((value) => ({ value, url: cardPhotoUrl(value) })),
      chosen: chosen.has(article.id),
    };
  });
}

/*===== Changes =====*/
/**
 * Makes a slide of an article and one of its photos, after the others. The server checks the photo is the article's, so
 * the hero can't show a picture from anywhere else.
 */
export async function addSlide({
  db,
  userId,
  articleId,
  photo,
}: {
  db: Database;
  userId: string;
  articleId: string;
  photo: string;
}): Promise<Done | NotFound | { kind: "not-its-photo" } | { kind: "full" } | { kind: "already" }> {
  const outcome = await db.transaction(async (tx) => {
    await lockSlides({ db: tx });
    const article = await findShowableArticle({ db: tx, id: articleId });
    if (!article) return { kind: "not-found" } as const;
    if (!articlePhotos(article).includes(photo)) return { kind: "not-its-photo" } as const;

    if ((await findChosenArticleIds({ db: tx, ids: [articleId] })).size > 0) return { kind: "already" } as const;
    // The old site's slides only fill what's left, so they never stand in the way of a choice.
    if ((await countSlides({ db: tx })) >= MAX_SLIDES) return { kind: "full" } as const;

    return (await insertSlide({ db: tx, articleId, photo }))
      ? ({ kind: "success" } as const)
      : ({ kind: "already" } as const);
  });

  if (outcome.kind === "success") log.info({ userId, articleId }, "hero slide added");
  return outcome;
}

/** Swaps a slide with its neighbour. At either end nothing moves. */
export async function moveSlide({
  db,
  userId,
  id,
  direction,
}: {
  db: Database;
  userId: string;
  id: string;
  direction: "up" | "down";
}): Promise<Done | NotFound> {
  const outcome = await db.transaction(async (tx) => {
    await lockSlides({ db: tx });
    // Every slide, hidden ones too: the order is what the admin sees in the menu.
    const slides = (await findSlides({ db: tx })).map(({ slide }) => slide);
    const at = slides.findIndex((slide) => slide.id === id);
    if (at === -1) return { kind: "not-found" } as const;

    const other = slides[direction === "up" ? at - 1 : at + 1];
    const slide = slides[at];
    if (!other || !slide) return { kind: "success" } as const;

    // Every slide renumbered in its new order, so the positions stay distinct whatever gaps removals left.
    const order = slides.map((entry) => entry.id);
    order[at] = other.id;
    order[direction === "up" ? at - 1 : at + 1] = slide.id;
    for (const [position, slideId] of order.entries()) await updateSlidePosition({ db: tx, id: slideId, position });
    return { kind: "success" } as const;
  });

  if (outcome.kind === "success") log.info({ userId, slideId: id, direction }, "hero slide moved");
  return outcome;
}

export async function removeSlide({
  db,
  userId,
  id,
}: {
  db: Database;
  userId: string;
  id: string;
}): Promise<Done | NotFound> {
  if (!(await deleteSlide({ db, id }))) return { kind: "not-found" };
  log.info({ userId, slideId: id }, "hero slide removed");
  return { kind: "success" };
}

/*===== From the Editor =====*/
/**
 * Drops the article's slide if what's going live no longer has its photo, inside the publish's own transaction. Taking an
 * article off the site needs nothing here: deleting its live row takes the slide with it.
 *
 * @returns How many slides went, for the editor to say so: zero or one.
 */
export function dropSlidesWithoutPhoto({
  db,
  articleId,
  article,
}: {
  db: Database;
  articleId: string;
  article: Parameters<typeof articlePhotos>[0];
}): Promise<number> {
  return deleteSlidesWithout({ db, articleId, photos: articlePhotos(article) });
}
