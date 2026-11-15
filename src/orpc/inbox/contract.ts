import { oc } from "@orpc/contract";
import { z } from "zod";

import { FEEDBACK_KINDS, FEEDBACK_UNITS } from "#/orpc/feedback/constants";
import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { inboxAnswerSchema } from "#/orpc/inbox/answer";
import { INBOX_KINDS, INBOX_STATES } from "#/orpc/inbox/constants";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";

/*===== Shared Schemas =====*/
// Option values go out as their stored keys (`feedback/constants.ts`, `consultation/constants.ts`); the page names them.

const codeInputSchema = z.strictObject({ code: z.string() });

const handlingSchema = {
  /** The tracking code, which is also how the inbox addresses a message. */
  code: z.string(),
  state: z.enum(INBOX_STATES),
  createdAt: z.date(),
  /** When it was answered or closed. */
  handledAt: z.date().nullable(),
};

/*===== Admin Schemas =====*/

const feedbackRowSchema = z.object({
  kind: z.literal("feedback"),
  ...handlingSchema,
  name: z.string(),
  unit: z.enum(FEEDBACK_UNITS),
  feedbackKind: z.enum(FEEDBACK_KINDS),
  /** The start of the message, on one line. */
  excerpt: z.string(),
});

const consultationRowSchema = z.object({
  kind: z.literal("consultation"),
  ...handlingSchema,
  fieldOfStudy: z.string(),
  excerpt: z.string(),
});

export const inboxRowSchema = z.discriminatedUnion("kind", [feedbackRowSchema, consultationRowSchema]);
export type InboxRow = z.infer<typeof inboxRowSchema>;

export const inboxPageSchema = z.object({
  rows: z.array(inboxRowSchema),
  /** How many match the filters, over every page. */
  total: z.number().int(),
  pageSize: z.number().int(),
});

export type InboxPage = z.infer<typeof inboxPageSchema>;

/** Open messages, per kind: the sidebar's and the tabs' counts. */
export const inboxCountsSchema = z.object({ feedback: z.number().int(), consultation: z.number().int() });
export type InboxCounts = z.infer<typeof inboxCountsSchema>;

const answerFields = { answer: inboxAnswerSchema.nullable() };

export const inboxMessageSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("feedback"),
    ...handlingSchema,
    ...answerFields,
    firstName: z.string(),
    lastName: z.string().nullable(),
    mobile: z.string().nullable(),
    email: z.string().nullable(),
    studentId: z.string().nullable(),
    unit: z.enum(FEEDBACK_UNITS),
    feedbackKind: z.enum(FEEDBACK_KINDS),
    body: z.string(),
  }),
  z.object({
    kind: z.literal("consultation"),
    ...handlingSchema,
    ...answerFields,
    gender: z.string(),
    age: z.number().int(),
    maritalStatus: z.string(),
    email: z.string().nullable(),
    mobile: z.string().nullable(),
    faculty: z.string(),
    fieldOfStudy: z.string(),
    question: z.string(),
  }),
]);

export type InboxMessage = z.infer<typeof inboxMessageSchema>;

/*===== Public Schemas =====*/

/**
 * What `/track` shows for a code: its kind, its state and the answer. Never the message or the contact details
 * (docs/future-plan/small-cms-tools.md, rule 2).
 */
export const trackedMessageSchema = z.object({
  kind: z.enum(INBOX_KINDS),
  state: z.enum(INBOX_STATES),
  createdAt: z.date(),
  handledAt: z.date().nullable(),
  ...answerFields,
});

export type TrackedMessage = z.infer<typeof trackedMessageSchema>;

/*===== Errors =====*/
const accessErrors = { ...commonErrors, ...authErrors, ...roleErrors };

const notFoundErrors = {
  NOT_FOUND: { message: "No message has this code.", data: errorDataSchema },
};

// Another tab, or another admin's browser, answered or closed it first.
const conflictErrors = {
  CONFLICT: { message: "The message has already been answered or closed.", data: errorDataSchema },
};

/*===== Admin Procedures =====*/
// Admin only: the messages hold names, phone numbers, student numbers and what people would only tell the university.

export const inboxCountsContract = oc.errors(accessErrors).output(inboxCountsSchema);

/** One page of a kind's messages in a state, newest first. */
export const listInboxContract = oc
  .errors(accessErrors)
  .input(
    z.strictObject({
      kind: z.enum(INBOX_KINDS),
      state: z.enum(INBOX_STATES),
      /** Feedback only: the unit it was sent to. */
      unit: z.enum(FEEDBACK_UNITS).optional(),
      page: z.number().int().min(1),
    }),
  )
  .output(inboxPageSchema);

export const getInboxMessageContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(codeInputSchema)
  .output(inboxMessageSchema);

/** Answers an open message, for good. `INVALID_INPUT` on `answer` when it's empty, too long or has a link it can't. */
export const answerInboxMessageContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(codeInputSchema.extend({ answer: inboxAnswerSchema }))
  .output(inboxMessageSchema);

/** Closes an open message without an answer, for good. */
export const closeInboxMessageContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors })
  .input(codeInputSchema)
  .output(inboxMessageSchema);

/*===== Public Procedures =====*/

/** A visitor's own message, by the code they kept. `NOT_FOUND` for a code that isn't a feedback or consultation one. */
export const trackInboxMessageContract = oc
  .errors({ ...commonErrors, ...notFoundErrors })
  .input(codeInputSchema)
  .output(trackedMessageSchema);

export const inboxContract = {
  counts: inboxCountsContract,
  list: listInboxContract,
  get: getInboxMessageContract,
  answer: answerInboxMessageContract,
  close: closeInboxMessageContract,
  track: trackInboxMessageContract,
};
