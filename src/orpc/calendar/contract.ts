import { oc } from "@orpc/contract";
import { z } from "zod";

import { toLatinDigits } from "#/lib/digits";
import { persianText } from "#/lib/persian-text";
import { jKey, readJalaliText } from "#/lib/university/semester";
import { CALENDAR_KINDS, CALENDAR_LIMITS, DATE_KEY_PATTERN, FOUR_DIGITS } from "#/orpc/calendar/constants";
import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";
import { m } from "#/paraglide/messages";

/*===== Public Schemas =====*/
// The current semester as the pages show it, in the request's language.

/** A Jalali date as [year, month, day] (`JDate`). */
const jdateSchema = z.tuple([z.number().int(), z.number().int(), z.number().int()]);

export const calendarEventSchema = z.object({
  /** The date's key, the same in every copy of the semester. */
  id: z.string(),
  label: z.string(),
  kind: z.enum(CALENDAR_KINDS),
  /** Who it applies to, e.g. «ورودی ۱۴۰۳»; left out when it's for everyone. */
  cohort: z.string().optional(),
  /** The entry years it's set for, behind `cohort`; empty when it's for everyone. */
  entryYears: z.array(z.number().int()),
  /** The rule a student should know on this date: its place in `rules`. */
  rule: z.number().int().optional(),
  start: jdateSchema,
  end: jdateSchema.optional(),
  /** Milestones are the headline events: the hero's notice and the home page's track. */
  milestone: z.boolean(),
});

export type CalendarEvent = z.infer<typeof calendarEventSchema>;

export const currentSemesterSchema = z.object({
  name: z.string(),
  /** The term's number in the student portal, «۴۰۵۱». */
  code: z.number().int(),
  /** Ascending; the first stands for itself and every year before it. */
  entryYears: z.array(z.number().int()),
  /** The official calendar on the university's site; null when the admin gave none. */
  sourceHref: z.string().nullable(),
  /** By start; never empty. */
  events: z.array(calendarEventSchema),
  /** In the order the calendar numbers them. */
  rules: z.array(z.string()),
});

export type CurrentSemester = z.infer<typeof currentSemesterSchema>;

/*===== Admin Schemas =====*/
// What the admin edits: both languages of each text, as stored. English left empty shows the Persian on `/en`.

const storedTextSchema = z.object({ fa: z.string(), en: z.string().optional() });

export const adminDateSchema = z.object({
  key: z.string(),
  label: storedTextSchema,
  kind: z.enum(CALENDAR_KINDS),
  entryYears: z.array(z.number().int()),
  /** Its rule's place in the semester's `rules`. */
  rule: z.number().int().nullable(),
  start: jdateSchema,
  end: jdateSchema.nullable(),
  milestone: z.boolean(),
});

export type AdminDate = z.infer<typeof adminDateSchema>;

export const adminSemesterSchema = z.object({
  id: z.string(),
  name: storedTextSchema,
  code: z.number().int(),
  entryYears: z.array(z.number().int()),
  sourceHref: z.string().nullable(),
  current: z.boolean(),
  /** The version the admin's page holds, sent back with a save so one made elsewhere in between isn't overwritten. */
  updatedAt: z.date(),
  /** By start. */
  dates: z.array(adminDateSchema),
  rules: z.array(z.object({ text: storedTextSchema })),
});

export type AdminSemester = z.infer<typeof adminSemesterSchema>;

export const adminSemesterSummarySchema = z.object({
  id: z.string(),
  name: storedTextSchema,
  code: z.number().int(),
  current: z.boolean(),
  dates: z.number().int(),
  /** The first date's start and the latest end. */
  start: jdateSchema,
  end: jdateSchema,
});

export type AdminSemesterSummary = z.infer<typeof adminSemesterSummarySchema>;

/*===== Admin Inputs =====*/
// Numbers and dates arrive as typed, in either kind of digits, and are read here, so a field the server can't read gets
// its message next to it (`INVALID_INPUT` with the field's path).

/** A text the admin writes: Persian required, English optional, both normalized and capped. */
function localizedInput(max: number) {
  const text = persianText().max(max, { error: () => m.calendar_admin_error_too_long({ max }) });
  return z.object({ fa: text.min(1, { error: () => m.calendar_admin_error_required() }), en: text.optional() });
}

/** Four digits, typed in either kind: a term's code or an entry year. */
function fourDigits(message: () => string) {
  return z
    .string()
    .overwrite((value) => toLatinDigits(value).trim())
    .regex(FOUR_DIGITS, { error: message })
    .transform(Number);
}

const codeInput = fourDigits(() => m.calendar_admin_error_code());

/** A day typed as `1405/06/15`. */
const dayInput = z.string().transform((text, context) => {
  const day = readJalaliText(text);
  if (day) return day;
  context.addIssue({ code: "custom", message: m.calendar_admin_error_date() });
  return z.NEVER;
});

/** A last day typed the same way, or empty for a date of one day. */
const lastDayInput = z.string().transform((text, context) => {
  if (!text.trim()) return null;
  const day = readJalaliText(text);
  if (day) return day;
  context.addIssue({ code: "custom", message: m.calendar_admin_error_date() });
  return z.NEVER;
});

// Another site's address or a path on this one: never a `javascript:` link.
const LINK_FORMAT = /^(https?:\/\/\S+|\/\S*)$/;

const linkInput = z
  .string()
  .trim()
  .max(CALENDAR_LIMITS.link, { error: () => m.calendar_admin_error_too_long({ max: CALENDAR_LIMITS.link }) })
  .refine((value) => value === "" || LINK_FORMAT.test(value), { error: () => m.edit_link() })
  .transform((value) => value || null);

const dateInput = z.object({
  /** Left out for a new date; the server gives it one. */
  key: z.string().regex(DATE_KEY_PATTERN).optional(),
  label: localizedInput(CALENDAR_LIMITS.label),
  kind: z.enum(CALENDAR_KINDS),
  entryYears: z.array(z.number().int()),
  rule: z.number().int().min(0).nullable(),
  start: dayInput,
  end: lastDayInput,
  milestone: z.boolean(),
});

const semesterInput = z
  .strictObject({
    id: z.uuid(),
    updatedAt: z.date(),
    name: localizedInput(CALENDAR_LIMITS.name),
    code: codeInput,
    entryYears: z
      .array(fourDigits(() => m.calendar_admin_error_entry_year()))
      .min(1, { error: () => m.calendar_admin_error_no_entry_year() })
      .max(CALENDAR_LIMITS.entryYears, {
        error: () => m.calendar_admin_error_many_entry_years({ max: CALENDAR_LIMITS.entryYears }),
      }),
    sourceHref: linkInput,
    dates: z
      .array(dateInput)
      .min(1, { error: () => m.calendar_admin_error_no_dates() })
      .max(CALENDAR_LIMITS.dates, { error: () => m.calendar_admin_error_many_dates({ max: CALENDAR_LIMITS.dates }) }),
    rules: z
      .array(z.object({ text: localizedInput(CALENDAR_LIMITS.rule) }))
      .max(CALENDAR_LIMITS.rules, { error: () => m.calendar_admin_error_many_rules({ max: CALENDAR_LIMITS.rules }) }),
  })
  // What only the whole semester can tell: a date's last day, entry years and rule against the rest of it.
  .superRefine((value, context) => {
    const years = new Set(value.entryYears);
    if (years.size < value.entryYears.length) {
      context.addIssue({ code: "custom", path: ["entryYears"], message: m.calendar_admin_error_entry_year_twice() });
    }
    for (const [at, date] of value.dates.entries()) {
      if (date.end && jKey(date.end) < jKey(date.start)) {
        context.addIssue({ code: "custom", path: ["dates", at, "end"], message: m.calendar_admin_error_end() });
      }
      if (date.entryYears.some((year) => !years.has(year))) {
        context.addIssue({
          code: "custom",
          path: ["dates", at, "entryYears"],
          message: m.calendar_admin_error_date_entry_year(),
        });
      }
      if (date.rule !== null && date.rule >= value.rules.length) {
        context.addIssue({ code: "custom", path: ["dates", at, "rule"], message: m.calendar_admin_error_rule() });
      }
    }
  });

export type SemesterInput = z.output<typeof semesterInput>;

/*===== Errors =====*/
const accessErrors = { ...commonErrors, ...authErrors, ...roleErrors };

const notFoundErrors = {
  NOT_FOUND: { message: "No semester has this id.", data: errorDataSchema },
};

// Another tab saved the semester since this page read it, or it's the current one and can't be removed.
const conflictErrors = {
  CONFLICT: { message: "The semester was changed since it was read.", data: errorDataSchema },
};

const idInput = z.strictObject({ id: z.uuid() });

/*===== Public Procedures =====*/
/** The semester the site shows; null only on a server whose calendar was never loaded. */
export const getCurrentSemesterContract = oc.errors(commonErrors).output(currentSemesterSchema.nullable());

/*===== Admin Procedures =====*/
// Admin only, like every CMS tool (docs/frontend/calendar.md).

/** Every semester, the newest term first. */
export const listSemestersContract = oc
  .errors(accessErrors)
  .output(z.object({ semesters: z.array(adminSemesterSummarySchema) }));

export const getSemesterContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(idInput)
  .output(adminSemesterSchema);

/**
 * A new semester, copied from the current one: its entry years, dates, rules and source link, under a new name and
 * code. It isn't shown until it's made current. `NOT_FOUND` when there's no current one to copy.
 */
export const createSemesterContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(z.strictObject({ name: localizedInput(CALENDAR_LIMITS.name), code: codeInput }))
  .output(z.object({ id: z.string() }));

/**
 * A semester's name, code, entry years, link, dates and rules, all at once. `CONFLICT` when `updatedAt` isn't the
 * stored one: the page then reads the semester again rather than overwrite what another tab saved.
 */
export const saveSemesterContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(semesterInput)
  .output(adminSemesterSchema);

/** Shows this semester on the site in place of the current one. */
export const makeSemesterCurrentContract = oc.errors({ ...accessErrors, ...notFoundErrors }).input(idInput);

/** Removes a semester with its dates and rules. `CONFLICT` for the current one: the site would have none to show. */
export const removeSemesterContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(idInput);

export const calendarContract = {
  current: getCurrentSemesterContract,
  semesters: listSemestersContract,
  semester: getSemesterContract,
  createSemester: createSemesterContract,
  saveSemester: saveSemesterContract,
  makeCurrent: makeSemesterCurrentContract,
  removeSemester: removeSemesterContract,
};
