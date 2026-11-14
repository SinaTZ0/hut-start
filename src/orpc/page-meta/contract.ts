import { oc } from "@orpc/contract";
import { z } from "zod";

import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";

/*===== Schemas =====*/
// Structure only. The lengths and the Persian being there are checked by the service, after the text is cleaned, so
// its messages name the field.

const localizedTextSchema = z.object({ fa: z.string(), en: z.string().optional() });

/** Typed text in each language; an empty `en` means no translation. */
const typedTextSchema = z.strictObject({ fa: z.string().max(1000), en: z.string().max(1000).optional() });

/**
 * One page's choices over the registry's defaults. Both languages are sent, so the admin's form can show them and the
 * site's layout can pick the visitor's (`localize`) without a request per language.
 */
export const pageMetaSchema = z.object({
  pageId: z.string(),
  name: localizedTextSchema.nullable(),
  searchTitle: localizedTextSchema.nullable(),
  description: localizedTextSchema.nullable(),
  image: z
    .object({
      mediaId: z.string(),
      /** The `full` variant, as an article's cover is shared. */
      url: z.string(),
      width: z.number().int(),
      height: z.number().int(),
      alt: localizedTextSchema.nullable(),
    })
    .nullable(),
  updatedAt: z.date(),
});

export type PageMetaOverride = z.infer<typeof pageMetaSchema>;

/**
 * Everything the admin chose for one page, replacing what was stored. A null value goes back to the registry's; all of
 * them null removes the page's row. `image.mediaId` is an `article` upload (`media.upload`), or the one already stored.
 */
const setPageMetaInputSchema = z.strictObject({
  page: z.string().max(100),
  name: typedTextSchema.nullable(),
  searchTitle: typedTextSchema.nullable(),
  description: typedTextSchema.nullable(),
  image: z.strictObject({ mediaId: z.string().max(100), alt: typedTextSchema.nullable() }).nullable(),
});

export type SetPageMetaInput = z.infer<typeof setPageMetaInputSchema>;

/*===== Errors =====*/
const notFoundErrors = {
  NOT_FOUND: { message: "No such page in the registry.", data: errorDataSchema },
};

/*===== Procedures =====*/
/** Every page's choices, for every visitor: the site's layout reads them once for every page's head and menu. */
export const listPageMetaContract = oc.errors(commonErrors).output(z.array(pageMetaSchema));

/** Stores one page's choices. Admin only. `INVALID_INPUT` names the field that's refused. */
export const setPageMetaContract = oc
  .errors({ ...commonErrors, ...authErrors, ...roleErrors, ...notFoundErrors })
  .input(setPageMetaInputSchema)
  .output(z.void());

export const pageMetaContract = {
  list: listPageMetaContract,
  set: setPageMetaContract,
};
