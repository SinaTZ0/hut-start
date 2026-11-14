import { z } from "zod";

import { articleBodySchema, EMPTY_BODY } from "#/orpc/home-feed/article-body";
import { FEED_KINDS, type FeedCategory, type FeedKind } from "#/orpc/home-feed/constants";

/*===== Article Draft Content =====*/
// The working copy of a written article, as the writing page edits it and `article_draft.content` stores it. Browser-safe.
// A draft can be saved with anything missing, so this checks structure only. What publishing asks for is in `validation.ts`.

/** The notices panel's tabs: the one kind whose category is the admin's to choose. */
export const NOTICE_CATEGORIES = [
  "education",
  "graduate",
  "student",
  "industry",
  "openEducation",
] as const satisfies readonly FeedCategory[];

/** The category each other kind always has. */
export const KIND_CATEGORY: Partial<Record<FeedKind, FeedCategory>> = {
  news: "university",
  achievement: "university",
  growth: "growth",
  event: "openEducation",
  occasion: "university",
};

const articleCoverSchema = z.object({
  /** Its place in the bucket; the API turns it into an address on the way out. */
  src: z.string(),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
});

/** A whole English version, or none. The cover is shared; everything else is the version's own. */
const articleEnglishSchema = z.object({
  title: z.string(),
  summary: z.string(),
  body: articleBodySchema,
});

export const articleContentSchema = z.object({
  kind: z.enum(FEED_KINDS).nullable(),
  /** Only a notice uses it. */
  category: z.enum(NOTICE_CATEGORIES).nullable(),
  title: z.string(),
  summary: z.string(),
  body: articleBodySchema,
  cover: articleCoverSchema.nullable(),
  /**
   * The general picture it shows while it has no cover (`src/orpc/general-image/`); null for the first one. Missing on
   * drafts saved before there were general pictures.
   */
  generalImage: z.uuid().nullable().default(null),
  /** Who wrote it («روابط‌عمومی …»); empty for nobody named. */
  source: z.string(),
  en: articleEnglishSchema.nullable(),
});

export type ArticleContent = z.infer<typeof articleContentSchema>;

/** What a new article starts as. */
export const EMPTY_CONTENT: ArticleContent = {
  kind: null,
  category: null,
  title: "",
  summary: "",
  body: EMPTY_BODY,
  cover: null,
  generalImage: null,
  source: "",
  en: null,
};

/*===== States =====*/
/**
 * - `draft`: not on the site.
 * - `scheduled`: goes live by itself at `publishAt`, the first time or with its new edits.
 * - `published`: on the site, and the working copy matches.
 * - `changed`: on the site, and the working copy has edits that aren't.
 */
export const ARTICLE_DRAFT_STATES = ["draft", "scheduled", "published", "changed"] as const;

export type ArticleDraftState = (typeof ARTICLE_DRAFT_STATES)[number];
