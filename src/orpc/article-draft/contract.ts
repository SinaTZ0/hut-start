import { oc } from "@orpc/contract";
import { z } from "zod";

import { ARTICLE_DRAFT_STATES, articleContentSchema } from "#/orpc/article-draft/content";
import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { FEED_KINDS } from "#/orpc/home-feed/constants";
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
  /** The day it went live, while it's live. ISO date (Gregorian). */
  publishedOn: z.iso.date().nullable(),
  updatedAt: z.date(),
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
  publishedOn: z.iso.date().nullable(),
  updatedAt: z.date(),
});

export type ArticleDraftRow = z.infer<typeof articleDraftRowSchema>;

const idInputSchema = z.strictObject({ id: z.uuid() });

const versionedInputSchema = idInputSchema.extend({
  /** The version the page last had. An older one is refused, as a `CONFLICT`. */
  version: z.number().int(),
});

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

/** Puts the saved working copy on the site. `INVALID_INPUT`'s `fields` say what's still missing. */
export const publishArticleDraftContract = oc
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

export const articleDraftContract = {
  list: listArticleDraftsContract,
  get: getArticleDraftContract,
  create: createArticleDraftContract,
  save: saveArticleDraftContract,
  publish: publishArticleDraftContract,
  unpublish: unpublishArticleDraftContract,
  discard: discardArticleDraftContract,
  delete: deleteArticleDraftContract,
};
