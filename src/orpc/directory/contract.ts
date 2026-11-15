import { oc } from "@orpc/contract";
import { z } from "zod";

import { toLatinDigits } from "#/lib/digits";
import { persianText } from "#/lib/persian-text";
import { DIRECTORY_GROUPS, DIRECTORY_LIMITS, DIRECTORY_ROLES, EXTENSION_PATTERN } from "#/orpc/directory/constants";
import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";
import { m } from "#/paraglide/messages";

/*===== Public Schemas =====*/
// Names come from the old phone book in Persian only, so `/en` shows them in Persian; unit names are translated.

export const directoryEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.enum(DIRECTORY_ROLES).nullable(),
  /** The first is the main one. */
  extensions: z.array(z.string()),
});

export type DirectoryEntry = z.infer<typeof directoryEntrySchema>;

export const directoryUnitSchema = z.object({
  key: z.string(),
  group: z.enum(DIRECTORY_GROUPS),
  name: z.string(),
  entries: z.array(directoryEntrySchema),
});

export type DirectoryUnit = z.infer<typeof directoryUnitSchema>;

export const phonebookSchema = z.object({
  /** In the page's order; every unit has at least one entry. */
  units: z.array(directoryUnitSchema),
  /** The last change to any unit. Null while the phone book is empty. */
  updatedAt: z.date().nullable(),
});

export type Phonebook = z.infer<typeof phonebookSchema>;

/*===== Admin Schemas =====*/
// What the admin edits: both languages of each name, as stored. English left empty shows the Persian on `/en`.

const storedNameSchema = z.object({ fa: z.string(), en: z.string().optional() });

/** A name the admin types: Persian required, English optional, both normalized and capped. */
function nameInput() {
  const max = DIRECTORY_LIMITS.name;
  const text = persianText().max(max, { error: () => m.phonebook_admin_error_too_long({ max }) });
  return z.object({ fa: text.min(1, { error: () => m.phonebook_admin_error_name() }), en: text.optional() });
}

/** Typed in either kind of digits, with spaces or dashes; stored as Latin digits. */
const extensionInput = z
  .string()
  .overwrite((value) => toLatinDigits(value).replace(/[\s-]/g, ""))
  .regex(EXTENSION_PATTERN, { error: () => m.phonebook_admin_error_extension() });

export const adminEntrySchema = z.object({
  name: storedNameSchema,
  role: z.enum(DIRECTORY_ROLES).nullable(),
  /** The first is the main one. */
  extensions: z.array(z.string()),
});

export type AdminEntry = z.infer<typeof adminEntrySchema>;

const adminEntryInput = z.object({
  name: nameInput(),
  role: z.enum(DIRECTORY_ROLES).nullable(),
  extensions: z
    .array(extensionInput)
    .min(1, { error: () => m.phonebook_admin_error_no_extension() })
    .max(DIRECTORY_LIMITS.extensions, {
      error: () => m.phonebook_admin_error_many_extensions({ max: DIRECTORY_LIMITS.extensions }),
    }),
});

export const adminUnitSummarySchema = z.object({
  id: z.string(),
  group: z.enum(DIRECTORY_GROUPS),
  name: storedNameSchema,
  people: z.number().int(),
});

export type AdminUnitSummary = z.infer<typeof adminUnitSummarySchema>;

export const adminUnitSchema = z.object({
  id: z.string(),
  group: z.enum(DIRECTORY_GROUPS),
  name: storedNameSchema,
  /** The version the admin's page holds, sent back with a save so one made elsewhere in between isn't overwritten. */
  updatedAt: z.date(),
  /** In the page's order. */
  entries: z.array(adminEntrySchema),
});

export type AdminUnit = z.infer<typeof adminUnitSchema>;

/*===== Errors =====*/
const accessErrors = { ...commonErrors, ...authErrors, ...roleErrors };

const notFoundErrors = {
  NOT_FOUND: { message: "No unit has this id.", data: errorDataSchema },
};

// Another tab saved or removed the unit since this page read it.
const conflictErrors = {
  CONFLICT: { message: "The unit was changed since it was read.", data: errorDataSchema },
};

const idInput = z.strictObject({ id: z.uuid() });

/*===== Public Procedures =====*/
/** The whole phone book: about 130 people, small enough to filter in the browser. */
export const getPhonebookContract = oc.errors(commonErrors).output(phonebookSchema);

/*===== Admin Procedures =====*/
// Admin only, like every CMS tool (docs/future-plan/small-cms-tools.md, rule 1).

/** Every unit with its head count, in the page's order: by division, then the admin's order within it. */
export const listDirectoryUnitsContract = oc
  .errors(accessErrors)
  .output(z.object({ units: z.array(adminUnitSummarySchema) }));

export const getDirectoryUnitContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(idInput)
  .output(adminUnitSchema);

/** A new, empty unit at the end of its division. The public page shows it once it has someone in it. */
export const createDirectoryUnitContract = oc
  .errors(accessErrors)
  .input(z.strictObject({ group: z.enum(DIRECTORY_GROUPS), name: nameInput() }))
  .output(z.object({ id: z.string() }));

/**
 * A unit's name, division and people, all at once. `CONFLICT` when `updatedAt` isn't the stored one: the page then reads
 * the unit again rather than overwrite what another tab saved.
 */
export const saveDirectoryUnitContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(
    idInput.extend({
      updatedAt: z.date(),
      group: z.enum(DIRECTORY_GROUPS),
      name: nameInput(),
      entries: z.array(adminEntryInput).max(DIRECTORY_LIMITS.entries, {
        error: () => m.phonebook_admin_error_many_people({ max: DIRECTORY_LIMITS.entries }),
      }),
    }),
  )
  .output(adminUnitSchema);

/** Swaps a unit with its neighbour in the same division. At either end nothing moves. */
export const moveDirectoryUnitContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(idInput.extend({ direction: z.enum(["up", "down"]) }));

/** Removes a unit and everyone in it. */
export const removeDirectoryUnitContract = oc.errors({ ...accessErrors, ...notFoundErrors }).input(idInput);

export const directoryContract = {
  phonebook: getPhonebookContract,
  units: listDirectoryUnitsContract,
  unit: getDirectoryUnitContract,
  createUnit: createDirectoryUnitContract,
  saveUnit: saveDirectoryUnitContract,
  moveUnit: moveDirectoryUnitContract,
  removeUnit: removeDirectoryUnitContract,
};
