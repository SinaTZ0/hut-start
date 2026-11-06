import { oc } from "@orpc/contract";
import { z } from "zod";

import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { formQuestionSchema, SCALE_POINTS } from "#/orpc/form/catalogue";
import { formContentSchema } from "#/orpc/form/content";
import { FORM_STATES } from "#/orpc/form/status";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";
import { captchaErrors } from "#/orpc/middleware/captcha/captcha.errors";

/*===== Shared Schemas =====*/

/** Text the admin wrote, as stored: Persian, and English when it was written. */
const localizedSchema = z.object({ fa: z.string(), en: z.string().optional() });

/** One answer as stored (`FormAnswer` in `compile.ts`). */
const answerSchema = z.union([z.string(), z.array(z.string()), z.number(), z.literal(true)]);
const answersSchema = z.record(z.string(), answerSchema);

const idInputSchema = z.strictObject({ id: z.uuid() });

const versionedInputSchema = idInputSchema.extend({
  /** The version the page last had. An older one is refused, as a `CONFLICT`. */
  version: z.number().int(),
});

/*===== Admin Schemas =====*/

export const formRowSchema = z.object({
  id: z.string(),
  slug: z.string(),
  /** The working copy's Persian title; empty until one is written. */
  title: z.string(),
  state: z.enum(FORM_STATES),
  opensAt: z.date().nullable(),
  closesAt: z.date().nullable(),
  answerCount: z.number().int(),
  /** Whether the working copy differs from what visitors get. Always true for a draft with anything in it. */
  hasChanges: z.boolean(),
  updatedAt: z.date(),
});

export type FormRow = z.infer<typeof formRowSchema>;

export const formDetailSchema = formRowSchema.omit({ title: true }).extend({
  /** Sent back with the next save or publish. */
  version: z.number().int(),
  content: formContentSchema,
  /** The number of the version visitors get, or null for a draft. */
  versionNumber: z.number().int().nullable(),
});

export type FormDetail = z.infer<typeof formDetailSchema>;

/*------ Results ------*/

const resultBase = {
  id: z.string(),
  title: localizedSchema,
  /** Asked only by an earlier version: shown after the others, with the answers it got. */
  removed: z.boolean(),
  /** How many answers have it. */
  answered: z.number().int(),
};

const questionResultSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("section"), id: z.string(), title: localizedSchema }),
  z.object({
    type: z.literal("choice"),
    ...resultBase,
    multiple: z.boolean(),
    /** The current options in order, then any an earlier version had, flagged `removed`. */
    options: z.array(
      z.object({ id: z.string(), label: localizedSchema, count: z.number().int(), removed: z.boolean() }),
    ),
  }),
  z.object({
    type: z.literal("scale"),
    ...resultBase,
    points: z.literal(SCALE_POINTS),
    lowLabel: localizedSchema,
    highLabel: localizedSchema,
    /** How many chose each point, 1 first. */
    counts: z.array(z.number().int()),
    average: z.number().nullable(),
  }),
  z.object({
    type: z.literal("number"),
    ...resultBase,
    lowest: z.number().nullable(),
    average: z.number().nullable(),
    highest: z.number().nullable(),
  }),
  z.object({
    type: z.literal("date"),
    ...resultBase,
    /** Answers per Jalali month, in order, only the months that have any. */
    months: z.array(z.object({ year: z.number().int(), month: z.number().int(), count: z.number().int() })),
  }),
  z.object({
    type: z.literal(["text", "longText"]),
    ...resultBase,
    /** The newest few (`FORM_TEXT_SAMPLE_SIZE`); the Answers tab has all of them. */
    latest: z.array(z.object({ text: z.string(), createdAt: z.date() })),
  }),
  z.object({ type: z.literal("consent"), ...resultBase }),
]);

export type QuestionResult = z.infer<typeof questionResultSchema>;

export const formResultsSchema = z.object({
  total: z.number().int(),
  /** Answers per day in Iran, oldest first, only the days that have any. */
  perDay: z.array(z.object({ day: z.iso.date(), count: z.number().int() })),
  versions: z.array(z.object({ number: z.number().int(), publishedAt: z.date(), answers: z.number().int() })),
  /** In the form's order, then what only earlier versions asked. */
  questions: z.array(questionResultSchema),
});

export type FormResults = z.infer<typeof formResultsSchema>;

export const formAnswersPageSchema = z.object({
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  /** The versions this page's answers were given to, for their columns. */
  versions: z.array(z.object({ id: z.string(), number: z.number().int(), questions: z.array(formQuestionSchema) })),
  /** Newest first. */
  rows: z.array(
    z.object({
      id: z.string(),
      trackingCode: z.string(),
      createdAt: z.date(),
      versionId: z.string(),
      answers: answersSchema,
    }),
  ),
});

export type FormAnswersPage = z.infer<typeof formAnswersPageSchema>;

/*===== Public Schemas =====*/

export const publicFormSchema = z.object({
  slug: z.string(),
  /** A deleted form reads as closed, so an old link says so (the plan's rule 5). */
  state: z.enum(["waiting", "open", "closed"]),
  title: localizedSchema,
  intro: localizedSchema,
  opensAt: z.date(),
  closesAt: z.date(),
  /** Only while it's open: before and after, the page shows when instead. */
  questions: z.array(formQuestionSchema).nullable(),
});

export type PublicForm = z.infer<typeof publicFormSchema>;

/** What the visitor gets back: the code to keep. */
export const formReceiptSchema = z.object({
  trackingCode: z.string(),
  createdAt: z.date(),
});

export type FormReceipt = z.infer<typeof formReceiptSchema>;

/*===== Errors =====*/
const accessErrors = { ...commonErrors, ...authErrors, ...roleErrors };

const notFoundErrors = {
  NOT_FOUND: { message: "Form not found.", data: errorDataSchema },
};

// Also when it's in a state the action doesn't apply to: that only happens when another tab has moved it on.
const conflictErrors = {
  CONFLICT: { message: "The form has changed since this page loaded it.", data: errorDataSchema },
};

const closedErrors = {
  FORM_CLOSED: { message: "The form isn't taking answers.", data: errorDataSchema },
};

/*===== Admin Procedures =====*/
// Admin only, every one of them: answers can hold student numbers, phone numbers and opinions (the plan's rule 10).

/** Every form but the deleted ones, newest first. */
export const listFormsContract = oc.errors(accessErrors).output(z.array(formRowSchema));

/** One form, for the builder. */
export const getFormContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(idInputSchema)
  .output(formDetailSchema);

/** Starts an empty form at an address. `INVALID_INPUT` on `slug` when it's malformed or taken. */
export const createFormContract = oc
  .errors(accessErrors)
  .input(z.strictObject({ slug: z.string() }))
  .output(formDetailSchema);

/** Saves the working copy. Nothing changes for visitors until it's published. */
export const saveFormContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(versionedInputSchema.extend({ content: formContentSchema }))
  .output(formDetailSchema.pick({ version: true, hasChanges: true, updatedAt: true }));

/**
 * Puts the saved working copy on the site with these dates: visitors get it from `opensAt` until `closesAt`.
 * `INVALID_INPUT`'s `fields` say what the content still needs (`content.questions.2.title.fa`), or what's wrong with a
 * date.
 */
export const publishFormContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(versionedInputSchema.extend({ opensAt: z.date(), closesAt: z.date() }))
  .output(formDetailSchema);

/** Moves a published form's close date, to a future time. On a closed form, that reopens it (the plan's rule 4). */
export const moveFormCloseDateContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(idInputSchema.extend({ closesAt: z.date() }))
  .output(formDetailSchema);

/** Stops a published form taking answers now. */
export const closeFormContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(idInputSchema)
  .output(formDetailSchema);

/** A copy of the working copy at a new address, as a draft with no answers: the same form for a new term. */
export const duplicateFormContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(idInputSchema.extend({ slug: z.string() }))
  .output(formDetailSchema);

/**
 * Deletes a form. One that was never published goes for good and frees its address; a published one only leaves the list,
 * keeping its answers and its address, which then reads as closed.
 */
export const deleteFormContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(idInputSchema)
  .output(z.void());

/** The Summary tab: counts and charts over every answer. */
export const formResultsContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(idInputSchema)
  .output(formResultsSchema);

/** The Answers tab, one page at a time. */
export const formAnswersContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(idInputSchema.extend({ page: z.number().int().min(1) }))
  .output(formAnswersPageSchema);

/** Every answer as CSV, for Excel: with a UTF-8 mark, so it shows Persian. */
export const exportFormContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(idInputSchema)
  .output(z.object({ filename: z.string(), csv: z.string() }));

/*===== Public Procedures =====*/

/** A form's page. `NOT_FOUND` for an unknown address or a form never published. */
export const readFormContract = oc
  .errors({ ...commonErrors, ...notFoundErrors })
  .input(z.strictObject({ slug: z.string() }))
  .output(publicFormSchema);

/**
 * Records a visitor's answers, checked against the version visitors get now. `FORM_CLOSED` once it's closed or before
 * it opens; `INVALID_INPUT` with a message per question id.
 */
export const submitFormContract = oc
  .errors({ ...commonErrors, ...captchaErrors, ...notFoundErrors, ...closedErrors })
  .input(
    z.strictObject({
      slug: z.string(),
      /** By question id. Checked by the form's compiled schema; keys that aren't questions are dropped. */
      answers: z.record(z.string(), z.unknown()),
      /** A solved Altcha challenge (`captcha.createChallenge`), checked by `captchaMiddleware`. */
      captcha: z.string(),
    }),
  )
  .output(formReceiptSchema);

export const formContract = {
  list: listFormsContract,
  get: getFormContract,
  create: createFormContract,
  save: saveFormContract,
  publish: publishFormContract,
  moveCloseDate: moveFormCloseDateContract,
  close: closeFormContract,
  duplicate: duplicateFormContract,
  delete: deleteFormContract,
  results: formResultsContract,
  answers: formAnswersContract,
  export: exportFormContract,
  read: readFormContract,
  submit: submitFormContract,
};
