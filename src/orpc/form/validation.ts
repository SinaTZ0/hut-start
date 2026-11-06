import { z } from "zod";

import { toLatinDigits } from "#/lib/digits";
import { FORM_SLUG_MAX_LENGTH, FORM_SLUG_MIN_LENGTH, FORM_SLUG_PATTERN } from "#/orpc/form/constants";
import { m } from "#/paraglide/messages";

/*===== Slug =====*/
// Byte-exact once normalized: no Persian text normalization in an address.

const slugError = {
  error: () => m.form_builder_error_slug_invalid({ min: FORM_SLUG_MIN_LENGTH, max: FORM_SLUG_MAX_LENGTH }),
};

export const formSlugSchema = z
  .string()
  .overwrite((value) => toLatinDigits(value).trim().toLowerCase())
  .min(FORM_SLUG_MIN_LENGTH, slugError)
  .max(FORM_SLUG_MAX_LENGTH, slugError)
  .regex(FORM_SLUG_PATTERN, slugError);

/*===== Dates =====*/

/**
 * A published form's dates (the plan's rule 4): it closes after it opens, and in the future, since publishing a form that's
 * already closed does nothing for anyone. It may have opened already: publishing changes to an open form keeps its date.
 */
export function formScheduleSchema(now: Date) {
  return z
    .object({ opensAt: z.date(), closesAt: z.date() })
    .refine(({ closesAt }) => closesAt > now, {
      error: () => m.form_builder_error_close_in_past(),
      path: ["closesAt"],
      abort: true,
    })
    .refine(({ opensAt, closesAt }) => closesAt > opensAt, {
      error: () => m.form_builder_error_close_before_open(),
      path: ["closesAt"],
    });
}
