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

export const editContract = {
  field: editFieldContract,
};
