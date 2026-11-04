import { oc } from "@orpc/contract";
import { z } from "zod";

import { EDIT_TARGETS } from "#/orpc/edit/fields";
import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";

/*===== Schemas =====*/
// Structure only. Clean-up, limits and what may be emptied are decided per field by the service.
const editFieldInputSchema = z.strictObject({
  target: z.enum(EDIT_TARGETS),
  /** The row the value is on. */
  id: z.uuid(),
  value: z.string(),
  /** In a list of texts, which one. One past the last adds a new one. */
  index: z.number().int().min(0).optional(),
});

const editFileInputSchema = z.strictObject({
  target: z.enum(EDIT_TARGETS),
  /** The row the file is on. */
  id: z.uuid(),
  /** In a row's list of files, which one. One past the last adds a new one. */
  index: z.number().int().min(0).optional(),
  /** A new file's title in a row's list. */
  title: z.string().optional(),
  file: z.file(),
});

/*===== Errors =====*/
const notFoundErrors = {
  NOT_FOUND: { message: "The value to change wasn't found.", data: errorDataSchema },
};

/*===== Procedures =====*/
/** Changes one value on a page, in the request's locale where it's text. Admin only. */
export const editFieldContract = oc
  .errors({ ...commonErrors, ...authErrors, ...roleErrors, ...notFoundErrors })
  .input(editFieldInputSchema)
  .output(z.void());

/** Puts a new file in a row's place or a row's list, for both languages. Admin only. */
export const editFileContract = oc
  .errors({ ...commonErrors, ...authErrors, ...roleErrors, ...notFoundErrors })
  .input(editFileInputSchema)
  .output(z.void());

export const editContract = {
  field: editFieldContract,
  file: editFileContract,
};
