import { formatDate, formatNumber, isoToDate } from "#/lib/locale";
import { localize } from "#/lib/localized-text";
import type { FormQuestion } from "#/orpc/form/catalogue";
import type { FormAnswer } from "#/orpc/form/compile";
import { m } from "#/paraglide/messages";

/*===== Answer Text =====*/

/**
 * One stored answer as the admin reads it, beside the question its own version asked (the plan's rule 6): an option's
 * label, not its id; a date in the page's calendar; a number in the page's digits.
 */
export function answerText({ question, answer }: { question: FormQuestion | undefined; answer: FormAnswer }): string {
  if (answer === true) return m.form_results_agreed();
  if (question?.type === "choice") {
    const labels = new Map(question.options.map((option) => [option.id, localize(option.label)]));
    const chosen = Array.isArray(answer) ? answer : [String(answer)];
    return chosen.map((id) => labels.get(id) ?? id).join(m.form_results_list_separator());
  }
  if (question?.type === "date" && typeof answer === "string") {
    return formatDate(isoToDate(answer), { dateStyle: "long", timeZone: "UTC" });
  }
  if (typeof answer === "number") return formatNumber(answer);
  return Array.isArray(answer) ? answer.join(m.form_results_list_separator()) : answer;
}
