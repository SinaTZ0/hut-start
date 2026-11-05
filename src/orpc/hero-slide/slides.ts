import type { ArticleBody } from "#/orpc/home-feed/article-body";
import type { FeedItem } from "#/orpc/home-feed/contract";
import { cardPhotoUrl, toItem } from "#/orpc/home-feed/mapper";
import type { ChosenSlide } from "#/orpc/hero-slide/repository";

/*===== The Carousel =====*/

/** The most slides the hero holds, the old site's poster included: a hero carousel gets worse with every extra one. */
export const MAX_SLIDES = 5;

/**
 * The photos a slide may show of an article: its cover, then the photos and photo sets of its Persian body, each once.
 * The English body's are left out, so a slide reads the same in both languages.
 */
export function articlePhotos({ imageUrl, body }: { imageUrl: string | null; body: ArticleBody | null }): string[] {
  const inBody = (body?.content ?? []).flatMap((block) => {
    if (block.type === "image") return [block.attrs.src];
    if (block.type === "gallery") return block.attrs.images.map((image) => image.src);
    return [];
  });
  return [...new Set([...(imageUrl ? [imageUrl] : []), ...inBody])];
}

/** Whether the article still has the slide's photo: the old site can change a mirrored one under it. */
export function slideShown({ slide, article }: ChosenSlide): boolean {
  return articlePhotos(article).includes(slide.photo);
}

/** A slide as the hero shows it: the article's card with the chosen photo in place of its cover. */
function toSlideItem(chosen: ChosenSlide): FeedItem {
  const { slide, article } = chosen;
  return {
    ...toItem({ article, kind: article.kind, category: article.category }),
    imageUrl: cardPhotoUrl(slide.photo),
  };
}

/**
 * The old site's slides after the admin's choices, in its own order, each saying whether it gets a place: they fill what
 * the shown choices leave of `MAX_SLIDES`. One the admin chose, or without a photo, isn't listed.
 */
export function posterPlaces({ chosen, posters }: { chosen: ChosenSlide[]; posters: FeedItem[] }) {
  const room = MAX_SLIDES - chosen.filter(slideShown).length;
  const chosenIds = new Set(chosen.map(({ article }) => article.id));
  return posters
    .filter((poster) => poster.imageUrl && !chosenIds.has(poster.id))
    .map((poster, index) => ({ ...poster, shown: index < room }));
}

/**
 * What the hero shows: the chosen slides that still have their photo, in order, then the old site's slides in the places
 * left, five at most.
 */
export function carouselSlides({ chosen, posters }: { chosen: ChosenSlide[]; posters: FeedItem[] }): FeedItem[] {
  const filling = posterPlaces({ chosen, posters }).flatMap(({ shown, ...poster }) => (shown ? [poster] : []));
  return [...chosen.filter(slideShown).map(toSlideItem), ...filling];
}
