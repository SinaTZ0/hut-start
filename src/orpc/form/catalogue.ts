import { z } from "zod";

import { persianText } from "#/lib/persian-text";
import { TEXT_FORMAT, TEXT_FORMATS } from "#/orpc/form/text-formats";
import { m } from "#/paraglide/messages";

/*===== Question Catalogue =====*/
// The question types an admin can put in a form and the settings each one allows (the plan's rule 1: the admin chooses
// from a list; code defines the list). A form's questions are data checked against this, and `compileForm` turns them
// into the schema that checks the answers. Browser-safe: the builder, the form page and the API all use it.
//
// It only grows (rule 7): published versions are kept for good, so a type, setting or option that one of them uses never
// changes meaning and is never removed.
//
// Two levels, like the article editor's drafts: `formQuestionsSchema` is the shape, which the working copy must have on
// every save while the admin types; `publishedQuestionsSchema` adds what makes a form make sense (no minimum above its
// maximum, two options at least, no empty question), which publishing asks for. The builder shows the second one's
// problems as the admin works.

export const QUESTION_TYPES = ["choice", "scale", "number", "text", "longText", "date", "consent", "section"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const CHOICE_DISPLAYS = ["list", "dropdown"] as const;
export const SCALE_POINTS = [5, 10] as const;
export const DATE_RANGES = ["any", "past", "future"] as const;

export const FORM_LIMITS = {
  questions: 100,
  options: 50,
  questionText: 500,
  helpText: 1000,
  optionText: 200,
  scaleLabel: 60,
  /** The longest a text answer may be, whatever its format. */
  textLength: 500,
  longTextLength: 5000,
} as const;

/*===== Ids =====*/
// Answers are stored by these, never by a question's text (rule 6), so they never change once given. They're also keys in
// `answers` jsonb and its SQL (`answers->>'<id>'`), so they're kept to plain lowercase letters and digits.
const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const ID_LENGTH = 12;
const idSchema = z.string().regex(/^[a-z0-9]{8,24}$/);

/** A new random id for a question or an option. */
export function newQuestionId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(ID_LENGTH)), (byte) => ID_ALPHABET[byte % 36]).join("");
}

/*===== Questions =====*/

/** Text the admin writes in each language. Persian is the one a published form needs; empty English shows the Persian. */
export function localizedText(max: number) {
  const text = persianText().max(max, { error: () => m.form_error_text_too_long({ max }) });
  return z.object({ fa: text, en: text.optional() });
}

const common = {
  id: idSchema,
  /** The question itself; a section's heading; the text a consent agrees to. */
  title: localizedText(FORM_LIMITS.questionText),
  /** A line under it, or nothing when its Persian is empty. */
  help: localizedText(FORM_LIMITS.helpText),
};
const asking = { ...common, required: z.boolean() };

const optionSchema = z.object({ id: idSchema, label: localizedText(FORM_LIMITS.optionText) });
const choiceCount = z.number().int().min(1).max(FORM_LIMITS.options).nullable();

const choiceQuestionSchema = z.object({
  type: z.literal("choice"),
  ...asking,
  options: z.array(optionSchema).max(FORM_LIMITS.options),
  multiple: z.boolean(),
  /** Only with `multiple`: how many may be chosen; `null` for no limit. */
  minChoices: choiceCount,
  maxChoices: choiceCount,
  /** Only for one answer: a list of radio buttons or a drop-down. Many answers are always a list of checkboxes. */
  display: z.enum(CHOICE_DISPLAYS),
});

const scaleQuestionSchema = z.object({
  type: z.literal("scale"),
  ...asking,
  points: z.literal(SCALE_POINTS),
  /** What 1 and the top point mean («خیلی بد», «عالی»); each may be empty. */
  lowLabel: localizedText(FORM_LIMITS.scaleLabel),
  highLabel: localizedText(FORM_LIMITS.scaleLabel),
});

const limit = z.number().nullable();

const numberQuestionSchema = z.object({
  type: z.literal("number"),
  ...asking,
  min: limit,
  max: limit,
  integer: z.boolean(),
});

const textLength = z.number().int().min(1).max(FORM_LIMITS.textLength).nullable();

const textQuestionSchema = z.object({
  type: z.literal("text"),
  ...asking,
  format: z.enum(TEXT_FORMATS),
  /** Only for the formats that allow it (`hasLength`); `null` for none. */
  minLength: textLength,
  maxLength: textLength,
});

const longTextQuestionSchema = z.object({
  type: z.literal("longText"),
  ...asking,
  maxLength: z.number().int().min(1).max(FORM_LIMITS.longTextLength),
});

const dateQuestionSchema = z.object({
  type: z.literal("date"),
  ...asking,
  /** Whether the date may only be up to today, or only from today on, in Iran. */
  range: z.enum(DATE_RANGES),
});

/** Always required: an agreement that can be skipped isn't one. */
const consentQuestionSchema = z.object({ type: z.literal("consent"), ...common });

/** A heading and a short text between questions. Asks nothing. */
const sectionSchema = z.object({ type: z.literal("section"), ...common });

export const formQuestionSchema = z.discriminatedUnion("type", [
  choiceQuestionSchema,
  scaleQuestionSchema,
  numberQuestionSchema,
  textQuestionSchema,
  longTextQuestionSchema,
  dateQuestionSchema,
  consentQuestionSchema,
  sectionSchema,
]);

export type FormQuestion = z.infer<typeof formQuestionSchema>;
/** A question that takes an answer: everything but a section. */
export type AnsweringQuestion = Exclude<FormQuestion, { type: "section" }>;
export type ChoiceQuestion = z.infer<typeof choiceQuestionSchema>;

/** The working copy's questions: the right shape, whether or not they make a form yet. */
export const formQuestionsSchema = z.array(formQuestionSchema).max(FORM_LIMITS.questions);

/*===== Publishing =====*/

type AddIssue = (path: PropertyKey[], error: () => string) => void;

function checkChoice({ question, at, issue }: { question: ChoiceQuestion; at: number; issue: AddIssue }) {
  const { options, multiple, minChoices, maxChoices } = question;
  if (options.length < 2) issue([at, "options"], m.form_builder_error_options_too_few);

  const optionIds = new Set<string>();
  options.forEach((option, index) => {
    if (optionIds.has(option.id)) issue([at, "options", index, "id"], m.form_builder_error_invalid);
    optionIds.add(option.id);
    if (!option.label.fa) issue([at, "options", index, "label", "fa"], m.form_builder_error_text_required);
  });

  // The builder never offers these, so they only arrive from a request it didn't send.
  if (!multiple && (minChoices !== null || maxChoices !== null)) issue([at], m.form_builder_error_invalid);
  if (multiple && question.display === "dropdown") issue([at, "display"], m.form_builder_error_invalid);

  if (minChoices !== null && maxChoices !== null && minChoices > maxChoices) {
    issue([at, "maxChoices"], m.form_builder_error_min_above_max);
  }
  if (minChoices !== null && minChoices > options.length) {
    issue([at, "minChoices"], m.form_builder_error_choices_out_of_range);
  }
  if (maxChoices !== null && maxChoices > options.length) {
    issue([at, "maxChoices"], m.form_builder_error_choices_out_of_range);
  }
}

/**
 * The questions of a version visitors can answer: the shape, plus what makes them a form. Every published version passes
 * this, and keeps passing it (rule 7). Issue paths point at the question and setting, for the builder to show beside it.
 */
export const publishedQuestionsSchema = formQuestionsSchema.superRefine((questions, ctx) => {
  const issue: AddIssue = (path, error) => ctx.addIssue({ code: "custom", path, message: error() });

  if (!questions.some((question) => question.type !== "section")) issue([], m.form_builder_error_no_questions);

  const ids = new Set<string>();
  questions.forEach((question, at) => {
    if (ids.has(question.id)) issue([at, "id"], m.form_builder_error_invalid);
    ids.add(question.id);
    if (!question.title.fa) issue([at, "title", "fa"], m.form_builder_error_text_required);

    switch (question.type) {
      case "choice":
        checkChoice({ question, at, issue });
        break;
      case "number":
        if (question.min !== null && question.max !== null && question.min > question.max) {
          issue([at, "max"], m.form_builder_error_min_above_max);
        }
        break;
      case "text": {
        const { minLength, maxLength } = question;
        if (!TEXT_FORMAT[question.format].hasLength && (minLength !== null || maxLength !== null)) {
          issue([at, "format"], m.form_builder_error_invalid);
        }
        if (minLength !== null && maxLength !== null && minLength > maxLength) {
          issue([at, "maxLength"], m.form_builder_error_min_above_max);
        }
        break;
      }
      default:
        break;
    }
  });
});
