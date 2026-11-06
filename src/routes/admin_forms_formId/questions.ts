import {
  CalendarIcon,
  CheckSquareIcon,
  GaugeIcon,
  HashIcon,
  HeadingIcon,
  ListChecksIcon,
  type LucideIcon,
  PilcrowIcon,
  TypeIcon,
} from "lucide-react";
import type { z } from "zod";

import { type FormQuestion, newQuestionId, type QuestionType } from "#/orpc/form/catalogue";
import { publishedContentSchema, type FormContent } from "#/orpc/form/content";
import type { TextFormatKey } from "#/orpc/form/text-formats";
import { m } from "#/paraglide/messages";

/*===== Question Types =====*/
// How the builder names and draws each type in the catalogue. The «add a question» menu lists them in `QUESTION_TYPES`'
// order.

export const QUESTION_TYPE_INFO: Record<QuestionType, { label: () => string; icon: LucideIcon }> = {
  choice: { label: m.form_type_choice, icon: ListChecksIcon },
  scale: { label: m.form_type_scale, icon: GaugeIcon },
  text: { label: m.form_type_text, icon: TypeIcon },
  longText: { label: m.form_type_long_text, icon: PilcrowIcon },
  number: { label: m.form_type_number, icon: HashIcon },
  date: { label: m.form_type_date, icon: CalendarIcon },
  consent: { label: m.form_type_consent, icon: CheckSquareIcon },
  section: { label: m.form_type_section, icon: HeadingIcon },
};

export const TEXT_FORMAT_LABELS: Record<TextFormatKey, () => string> = {
  plain: m.form_format_plain,
  email: m.form_format_email,
  mobile: m.form_format_mobile,
  nationalId: m.form_format_national_id,
  studentId: m.form_format_student_id,
  digits: m.form_format_digits,
  link: m.form_format_link,
};

/*===== New Questions =====*/

const empty = () => ({ fa: "" });

/** A question of `type` as it's first added: required, with what a first draft of it most often needs. */
export function newQuestion(type: QuestionType): FormQuestion {
  const base = { id: newQuestionId(), title: empty(), help: empty() };
  const asking = { ...base, required: true };
  switch (type) {
    case "choice":
      return {
        type,
        ...asking,
        options: [
          { id: newQuestionId(), label: empty() },
          { id: newQuestionId(), label: empty() },
        ],
        multiple: false,
        minChoices: null,
        maxChoices: null,
        display: "list",
      };
    case "scale":
      return { type, ...asking, points: 5, lowLabel: empty(), highLabel: empty() };
    case "number":
      return { type, ...asking, min: null, max: null, integer: false };
    case "text":
      return { type, ...asking, format: "plain", minLength: null, maxLength: null };
    case "longText":
      return { type, ...asking, maxLength: 1000 };
    case "date":
      return { type, ...asking, range: "any" };
    case "consent":
    case "section":
      return { type, ...base };
  }
}

/** A copy with new ids, its options' included: answers are stored by id, so a copy must never share one. */
export function copyQuestion(question: FormQuestion): FormQuestion {
  const copy = { ...question, id: newQuestionId() };
  if (copy.type === "choice") copy.options = copy.options.map((option) => ({ ...option, id: newQuestionId() }));
  return copy;
}

/*===== Problems =====*/

/**
 * What the content still needs before it can be published, by path (`questions.2.title.fa`), checked by the same schema
 * the server publishes with. The builder shows each beside its field as the admin works.
 */
export function contentProblems(content: FormContent): Map<string, string> {
  const parsed = publishedContentSchema.safeParse(content);
  const problems = new Map<string, string>();
  if (parsed.success) return problems;
  for (const issue of (parsed.error as z.ZodError).issues) {
    const path = issue.path.join(".");
    if (!problems.has(path)) problems.set(path, issue.message);
  }
  return problems;
}

/** Whether any problem lies under `prefix` (`questions.2`). */
export function hasProblemUnder({ problems, prefix }: { problems: Map<string, string>; prefix: string }): boolean {
  for (const path of problems.keys()) if (path === prefix || path.startsWith(`${prefix}.`)) return true;
  return false;
}
