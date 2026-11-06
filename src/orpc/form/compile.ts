import { z } from "zod";

import { toLatinDigits } from "#/lib/digits";
import { isoDateInIran } from "#/lib/iran-time";
import { normalizePersianText } from "#/lib/persian-text";
import type { AnsweringQuestion, ChoiceQuestion, FormQuestion } from "#/orpc/form/catalogue";
import { FORM_LIMITS } from "#/orpc/form/catalogue";
import { TEXT_FORMAT } from "#/orpc/form/text-formats";
import { m } from "#/paraglide/messages";

/*===== Compiling a Form =====*/
// One schema per form version, built from its questions (the plan's rule 3): the form page checks with it to show each
// question's error, and the submit procedure checks with it to decide what's saved. The server's check is the one that
// counts. Browser-safe.
//
// What comes out must pass again unchanged: the browser sends what it checked, and the server checks that again. So every
// answer accepts both what an input gives (a string of Persian digits) and what the check made of it (a number).

/**
 * An answer as stored in `answers` jsonb under its question's id: an option id or a list of them (choice), a number
 * (scale, number), text (text, long text), a `YYYY-MM-DD` date, or `true` (consent).
 */
export type FormAnswer = string | string[] | number | true;
export type FormAnswers = Record<string, FormAnswer>;

/*===== Answers =====*/

/** What an input sends when left alone: nothing, an empty or blank string, no boxes ticked. */
function isBlank(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "") ||
    (Array.isArray(value) && value.length === 0)
  );
}

/**
 * A question's answer: `prepare` brings it to its stored form, then a blank one is refused with "answer this" when the
 * question is required and left out when it isn't. Only a given answer reaches `value`.
 */
function answer({
  value,
  required,
  prepare = (input) => input,
}: {
  value: z.ZodType;
  required: boolean;
  prepare?: (input: unknown) => unknown;
}) {
  // Any value gets through here: `value` is what checks it.
  const given = z.preprocess((input) => {
    const prepared = prepare(input);
    return isBlank(prepared) ? undefined : prepared;
  }, z.any());
  return required
    ? given.refine((input) => input !== undefined, { error: () => m.form_error_required() }).pipe(value)
    : given.pipe(value.optional());
}

/** Runs `normalize` on text and leaves anything else for the check to refuse. */
const onText = (normalize: (value: string) => string) => (input: unknown) =>
  typeof input === "string" ? normalize(input) : input;

/**
 * Reads a number as people type it: Persian or Arabic digits, «٫» or «/» as the decimal mark, «٬» or «,» between
 * thousands. Anything else is left for the check to refuse.
 */
function readNumber(input: unknown): unknown {
  if (typeof input !== "string") return input;
  const text = toLatinDigits(input)
    .trim()
    .replace(/[٬,\s]/g, "")
    .replace(/[٫/]/, ".");
  return /^[+-]?\d+(\.\d+)?$/.test(text) ? Number(text) : input;
}

/*------ Each Type ------*/

function choiceAnswer(question: ChoiceQuestion) {
  const { options, multiple, minChoices, maxChoices } = question;
  const ids = new Set(options.map((option) => option.id));
  const optionError = { error: () => m.form_error_option_invalid() };
  if (!multiple) return z.string(optionError).refine((id) => ids.has(id), optionError);

  let count = z.array(z.string());
  if (minChoices !== null)
    count = count.min(minChoices, { error: () => m.form_error_choices_too_few({ min: minChoices }) });
  if (maxChoices !== null)
    count = count.max(maxChoices, { error: () => m.form_error_choices_too_many({ max: maxChoices }) });
  return (
    z
      .array(z.string(), optionError)
      .refine((chosen) => chosen.every((id) => ids.has(id)), optionError)
      // In the options' order, each once, so the same choices are always stored the same way.
      .transform((chosen) => options.filter((option) => chosen.includes(option.id)).map((option) => option.id))
      .pipe(count)
  );
}

function numberAnswer(question: Extract<AnsweringQuestion, { type: "number" }>) {
  const { min, max, integer } = question;
  let value = z.number({ error: () => m.form_error_number_invalid() });
  if (integer) value = value.int({ error: () => m.form_error_number_whole() });
  if (min !== null) value = value.min(min, { error: () => m.form_error_number_too_small({ min }) });
  if (max !== null) value = value.max(max, { error: () => m.form_error_number_too_large({ max }) });
  return value;
}

function textAnswer(question: Extract<AnsweringQuestion, { type: "text" }>) {
  const format = TEXT_FORMAT[question.format];
  const { minLength, maxLength } = format.hasLength ? question : { minLength: null, maxLength: null };
  const max = maxLength ?? FORM_LIMITS.textLength;
  let value = z
    .string({ error: format.error })
    .refine(format.check, { error: format.error })
    .max(max, { error: () => m.form_error_text_too_long({ max }) });
  if (minLength !== null)
    value = value.min(minLength, { error: () => m.form_error_text_too_short({ min: minLength }) });
  return value;
}

function dateAnswer({ range, today }: { range: "any" | "past" | "future"; today: () => string }) {
  // `YYYY-MM-DD` strings order like the dates they name.
  return z.iso
    .date({ error: () => m.form_error_date_invalid() })
    .refine((date) => range !== "past" || date <= today(), { error: () => m.form_error_date_past_only() })
    .refine((date) => range !== "future" || date >= today(), { error: () => m.form_error_date_future_only() });
}

function questionAnswer({ question, today }: { question: AnsweringQuestion; today: () => string }): z.ZodType {
  switch (question.type) {
    case "choice":
      return answer({ value: choiceAnswer(question), required: question.required });
    case "scale": {
      const error = { error: () => m.form_error_option_invalid() };
      const value = z.number(error).int(error).min(1, error).max(question.points, error);
      return answer({ value, required: question.required, prepare: readNumber });
    }
    case "number":
      return answer({ value: numberAnswer(question), required: question.required, prepare: readNumber });
    case "text": {
      const prepare = onText(TEXT_FORMAT[question.format].normalize);
      return answer({ value: textAnswer(question), required: question.required, prepare });
    }
    case "longText": {
      const { maxLength } = question;
      const value = z.string().max(maxLength, { error: () => m.form_error_text_too_long({ max: maxLength }) });
      return answer({ value, required: question.required, prepare: onText(normalizePersianText) });
    }
    case "date":
      return answer({ value: dateAnswer({ range: question.range, today }), required: question.required });
    case "consent":
      // Always required, and only a tick counts: an unticked box sends `false`.
      return z.literal(true, { error: () => m.form_error_consent_required() });
  }
}

/*===== The Schema =====*/

/**
 * The schema of a form's answers: one key per question that asks something, by its id. A key that isn't one of the
 * questions is dropped, and an answer left out of a question that isn't required is left out of the result.
 *
 * @param now The clock "past only" and "future only" dates are checked against, read on every check (a page left open
 *   past midnight still checks against the right day). Tests pass their own.
 */
export function compileForm({ questions, now = () => new Date() }: { questions: FormQuestion[]; now?: () => Date }) {
  const today = () => isoDateInIran(now());
  const shape: Record<string, z.ZodType> = {};
  for (const question of questions) {
    if (question.type !== "section") shape[question.id] = questionAnswer({ question, today });
  }
  return z
    .object(shape)
    .transform(
      (answers) =>
        Object.fromEntries(Object.entries(answers).filter(([, value]) => value !== undefined)) as FormAnswers,
    ) as z.ZodType<FormAnswers, Record<string, unknown>>;
}
