import { oc } from "@orpc/contract";
import { z } from "zod";

import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";

/*===== Schemas =====*/
// Structure only. Which page, which place in it, and what that place may hold are decided by the page's own schema
// (`src/content/<page-id>.ts`), through the service.

const pageId = z.string().max(100);
/** `members[id=…].phone`: `src/lib/content/path.ts`. */
const path = z.string().max(500);

const getPageInputSchema = z.strictObject({ id: pageId });

/** `content` is the page's document as the page reads it (`PublicContent`); the page's schema gives its type. */
const pageOutputSchema = z.object({ content: z.unknown(), updatedAt: z.date().nullable() });

const setPageValueInputSchema = z.strictObject({ page: pageId, path, value: z.string() });

const putPageFileInputSchema = z.strictObject({ page: pageId, path, file: z.file() });

/*===== Errors =====*/
const notFoundErrors = {
  NOT_FOUND: { message: "The page or the value to change wasn't found.", data: errorDataSchema },
};

const editErrors = { ...commonErrors, ...authErrors, ...roleErrors, ...notFoundErrors };

/*===== Procedures =====*/
/** A stored page's document, for every visitor. */
export const getPageContract = oc
  .errors({ ...commonErrors, ...notFoundErrors })
  .input(getPageInputSchema)
  .output(pageOutputSchema);

/** Every stored page of a registry group, for a page that lists them (`/contact` lists the offices' numbers). */
export const listPagesContract = oc
  .errors(commonErrors)
  .input(z.strictObject({ group: z.string().max(40) }))
  .output(z.array(pageOutputSchema.extend({ pageId: z.string() })));

/** When each edited page last changed, for `sitemap.xml`. */
export const listPageDatesContract = oc
  .errors(commonErrors)
  .output(z.array(z.object({ pageId: z.string(), updatedAt: z.date() })));

/** Changes one value on a page, in the request's locale where it's text. Admin only. */
export const setPageValueContract = oc.errors(editErrors).input(setPageValueInputSchema).output(z.void());

/** Replaces a file, or one file of a list, for both languages. Admin only. */
export const putPageFileContract = oc.errors(editErrors).input(putPageFileInputSchema).output(z.void());

export const pageContract = {
  get: getPageContract,
  list: listPagesContract,
  dates: listPageDatesContract,
  set: setPageValueContract,
  file: putPageFileContract,
};
