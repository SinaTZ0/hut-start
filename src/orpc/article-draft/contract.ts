import { oc } from "@orpc/contract";
import { z } from "zod";

import { ARTICLE_DRAFT_STATES, articleContentSchema } from "#/orpc/article-draft/content";
import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { FEED_KINDS } from "#/orpc/home-feed/constants";
import { articleSchema } from "#/orpc/home-feed/contract";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";

/*===== Schemas =====*/
export const articleDraftSchema = z.object({
  id: z.string(),
  /** The address it has on the site, whether or not it's there now: `/articles/<pageId>`. */
  pageId: z.string(),
  /** Sent back with the next save, publish or discard. */
  version: z.number().int(),
  state: z.enum(ARTICLE_DRAFT_STATES),
  content: articleContentSchema,
  publishAt: z.date().nullable(),
  /** When it was due to go live and couldn't, until the admin has dealt with that. */
  publishMissedAt: z.date().nullable(),
  /** The day it went live, while it's live. ISO date (Gregorian). */
  publishedOn: z.iso.date().nullable(),
  updatedAt: z.date(),
  /** Where the content's places in the bucket are, for the writing page to show them: this, then the place. */
  filesUrl: z.string(),
});

export type ArticleDraft = z.infer<typeof articleDraftSchema>;

export const articleDraftRowSchema = z.object({
  id: z.string(),
  pageId: z.string(),
  /** The Persian title; empty until one is written. */
  title: z.string(),
  kind: z.enum(FEED_KINDS).nullable(),
  state: z.enum(ARTICLE_DRAFT_STATES),
  publishAt: z.date().nullable(),
  publishMissedAt: z.date().nullable(),
  publishedOn: z.iso.date().nullable(),
  updatedAt: z.date(),
});

export type ArticleDraftRow = z.infer<typeof articleDraftRowSchema>;

const idInputSchema = z.strictObject({ id: z.uuid() });

const versionedInputSchema = idInputSchema.extend({
  /** The version the page last had. An older one is refused, as a `CONFLICT`. */
  version: z.number().int(),
});

// Structure only. The size and the real format are checked when the file is read.
const uploadInputSchema = idInputSchema.extend({ file: z.file() });

/** What the body or cover holds for an uploaded photo. */
export const articlePhotoSchema = z.object({
  /** Its place in the bucket. */
  src: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export type ArticlePhoto = z.infer<typeof articlePhotoSchema>;

/** What the body holds for an uploaded file. */
export const articleFileSchema = z.object({
  /** Its place in the bucket. */
  href: z.string(),
  /** The name it came with, to start from. */
  label: z.string(),
  ext: z.string(),
  size: z.number().int().nonnegative(),
});

export type ArticleFile = z.infer<typeof articleFileSchema>;

/*===== Errors =====*/
const accessErrors = { ...commonErrors, ...authErrors, ...roleErrors };

const notFoundErrors = {
  NOT_FOUND: { message: "Article draft not found.", data: errorDataSchema },
};

// Also when it's in a state the action doesn't apply to: that only happens when another tab has moved it on.
const conflictErrors = {
  CONFLICT: { message: "The article draft has changed since this page loaded it.", data: errorDataSchema },
};

/*===== Procedures =====*/
// Admin only, every one of them: this is the only way to see what isn't on the site yet.

/** Every written article, newest first. */
export const listArticleDraftsContract = oc.errors(accessErrors).output(z.array(articleDraftRowSchema));

/** One working copy, for the writing page. */
export const getArticleDraftContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(idInputSchema)
  .output(articleDraftSchema);

/**
 * The saved working copy, as its page would show it now. `article` is null until it has what a page can't be drawn without:
 * a kind, and for a notice its section.
 */
export const previewArticleDraftContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(idInputSchema)
  .output(
    z.object({
      article: articleSchema.nullable(),
      /** What visitors get at this address meanwhile: `nothing`, an `older` version, or `this` very text. */
      visitorsSee: z.enum(["nothing", "older", "this"]),
    }),
  );

/** Which working copy a written article's public page came from, for the admin's Edit button. */
export const findArticleDraftForPageContract = oc
  .errors(accessErrors)
  .input(z.strictObject({ pageId: z.string() }))
  .output(z.object({ id: z.string() }).nullable());

/** Starts a new, empty article. */
export const createArticleDraftContract = oc.errors(accessErrors).output(articleDraftSchema);

/**
 * Saves the working copy. Nothing about it changes for visitors. Links and files an article can't have are dropped rather
 * than refused, so one of them can't stop a long article from saving.
 */
export const saveArticleDraftContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(versionedInputSchema.extend({ content: articleContentSchema }))
  .output(articleDraftSchema.pick({ version: true, state: true, updatedAt: true }));

/**
 * Puts the saved working copy on the site. `INVALID_INPUT`'s `fields` say what's still missing. `heroSlideDropped` says the
 * article's slide left the hero's carousel, because its photo isn't in what went out.
 */
export const publishArticleDraftContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(versionedInputSchema)
  .output(articleDraftSchema.extend({ heroSlideDropped: z.boolean() }));

/**
 * Sets when the saved working copy goes live by itself, or moves that time. Whatever is saved by then is what goes out.
 * `INVALID_INPUT` says what's still missing, in `fields`, or that the time has passed.
 */
export const scheduleArticleDraftContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(versionedInputSchema.extend({ publishAt: z.date() }))
  .output(articleDraftSchema);

/** Stops it going live by itself. */
export const cancelArticleDraftScheduleContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(versionedInputSchema)
  .output(articleDraftSchema);

/** Takes it off the site. It goes back to being a draft, keeping its text and its address. */
export const unpublishArticleDraftContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(idInputSchema)
  .output(articleDraftSchema);

/** Throws away the edits made since it went live. */
export const discardArticleDraftContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(versionedInputSchema)
  .output(articleDraftSchema);

/** Deletes a draft and its files for good. An article on the site or scheduled for it has to be taken off first. */
export const deleteArticleDraftContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(idInputSchema)
  .output(z.void());

/**
 * Stores a photo for this working copy and records it, in one request, so no upload waits for a form to save (the plan's
 * Photos and Files). `INVALID_INPUT` says what's wrong with the file.
 */
export const uploadArticlePhotoContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(uploadInputSchema)
  .output(articlePhotoSchema);

/** The same for a downloadable file. */
export const uploadArticleFileContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(uploadInputSchema)
  .output(articleFileSchema);

export const articleDraftContract = {
  list: listArticleDraftsContract,
  get: getArticleDraftContract,
  preview: previewArticleDraftContract,
  findForPage: findArticleDraftForPageContract,
  create: createArticleDraftContract,
  save: saveArticleDraftContract,
  publish: publishArticleDraftContract,
  schedule: scheduleArticleDraftContract,
  cancelSchedule: cancelArticleDraftScheduleContract,
  unpublish: unpublishArticleDraftContract,
  discard: discardArticleDraftContract,
  delete: deleteArticleDraftContract,
  uploadPhoto: uploadArticlePhotoContract,
  uploadFile: uploadArticleFileContract,
};
