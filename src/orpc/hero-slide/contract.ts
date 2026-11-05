import { oc } from "@orpc/contract";
import { z } from "zod";

import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { FEED_KINDS } from "#/orpc/home-feed/constants";
import { feedItemSchema } from "#/orpc/home-feed/contract";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";

/*===== Schemas =====*/
// The hero's carousel, as its menu (`/admin/hero`) shows it. What the home page gets is `homeFeed.get`'s `heroSlides`.

export const heroSlideSchema = z.object({
  id: z.string(),
  articleId: z.string(),
  /** In the request's language when the article has a version in it. */
  title: z.string(),
  kind: z.enum(FEED_KINDS),
  /** ISO date (Gregorian). */
  publishedOn: z.iso.date().nullable(),
  /** The article's page. */
  url: z.string(),
  photoUrl: z.string(),
  /**
   * False when the article no longer has the photo: the old site changed a mirrored article. The home page leaves it out
   * until the admin picks another.
   */
  shown: z.boolean(),
});

export type HeroSlide = z.infer<typeof heroSlideSchema>;

export const heroMenuSchema = z.object({
  /** In the carousel's order. */
  slides: z.array(heroSlideSchema),
  /**
   * The old site's slides, after the chosen ones until the cutover, in its order. `shown` is false for those the choices
   * leave no place for. One that's been chosen isn't listed.
   */
  posters: z.array(feedItemSchema.extend({ shown: z.boolean() })),
  /** How many slides the carousel holds, and so how many the admin can choose. */
  max: z.number().int(),
});

export type HeroMenu = z.infer<typeof heroMenuSchema>;

/** A live article a slide can be made of, with every photo it may show. */
export const heroCandidateSchema = z.object({
  articleId: z.string(),
  title: z.string(),
  kind: z.enum(FEED_KINDS),
  publishedOn: z.iso.date().nullable(),
  photos: z.array(
    z.object({
      /** What `add` takes: the photo as the article holds it. */
      value: z.string(),
      url: z.string(),
    }),
  ),
  /** Already a slide: an article is chosen once. */
  chosen: z.boolean(),
});

export type HeroCandidate = z.infer<typeof heroCandidateSchema>;

/*===== Errors =====*/
const accessErrors = { ...commonErrors, ...authErrors, ...roleErrors };

const notFoundErrors = {
  NOT_FOUND: { message: "Hero slide or article not found.", data: errorDataSchema },
};

const conflictErrors = {
  CONFLICT: { message: "The article is already a slide.", data: errorDataSchema },
};

/*===== Procedures =====*/
// Admin only. The home page reads the carousel through `homeFeed.get`.

/** The slides in order, with the old site's after them. */
export const listHeroSlidesContract = oc.errors(accessErrors).output(heroMenuSchema);

/** Live articles with at least one photo, newest first, whose title or lead has every word of `q`. */
export const searchHeroCandidatesContract = oc
  .errors(accessErrors)
  .input(z.strictObject({ q: z.string().trim().max(100) }))
  .output(z.array(heroCandidateSchema));

/**
 * Makes a slide of an article and one of its photos, last of the chosen ones. `INVALID_INPUT` when the photo isn't the
 * article's or `max` are chosen already.
 */
export const addHeroSlideContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(z.strictObject({ articleId: z.uuid(), photo: z.string().min(1) }))
  .output(z.void());

/** Swaps a slide with the one before or after it. At either end it stays where it is. */
export const moveHeroSlideContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(z.strictObject({ id: z.uuid(), direction: z.enum(["up", "down"]) }))
  .output(z.void());

/** Takes a slide out of the carousel. The article stays as it is. */
export const removeHeroSlideContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(z.strictObject({ id: z.uuid() }))
  .output(z.void());

export const heroSlideContract = {
  list: listHeroSlidesContract,
  search: searchHeroCandidatesContract,
  add: addHeroSlideContract,
  move: moveHeroSlideContract,
  remove: removeHeroSlideContract,
};
