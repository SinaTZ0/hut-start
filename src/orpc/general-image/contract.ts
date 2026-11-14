import { oc } from "@orpc/contract";
import { z } from "zod";

import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";

/*===== Schemas =====*/

/** A stock photo for written articles without a cover. The first of the list is the default. */
export const generalImageSchema = z.object({
  id: z.string(),
  /** The `md` variant, the size cards show. */
  url: z.string(),
  width: z.number().int(),
  height: z.number().int(),
  /** How many live articles show it now. */
  usedBy: z.number().int(),
});

export type GeneralImage = z.infer<typeof generalImageSchema>;

/*===== Errors =====*/
const accessErrors = { ...commonErrors, ...authErrors, ...roleErrors };
const notFoundErrors = {
  NOT_FOUND: { message: "No such general picture.", data: errorDataSchema },
};

/*===== Procedures =====*/
/** Every picture, the default first. Admin only: visitors see them through the articles. */
export const listGeneralImagesContract = oc.errors(accessErrors).output(z.array(generalImageSchema));

/** Adds an `article` upload (`media.upload`) as a picture. `INVALID_INPUT` when the upload can't be used. */
export const addGeneralImageContract = oc
  .errors(accessErrors)
  .input(z.strictObject({ mediaId: z.uuid() }))
  .output(z.void());

/** Deletes a picture; the articles showing it move to the first one left. */
export const removeGeneralImageContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(z.strictObject({ id: z.uuid() }))
  .output(z.void());

export const generalImageContract = {
  list: listGeneralImagesContract,
  add: addGeneralImageContract,
  remove: removeGeneralImageContract,
};
