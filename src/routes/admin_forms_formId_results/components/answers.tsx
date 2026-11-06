import { Link } from "@tanstack/react-router";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "#/components/primitive/accordion/accordion";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { formatDate } from "#/lib/locale";
import { localize } from "#/lib/localized-text";
import type { FormAnswersPage } from "#/orpc/form/contract";
import { m } from "#/paraglide/messages";
import { answerText } from "#/routes/admin_forms_formId_results/answer-text";

/*===== Answers =====*/

/**
 * The Answers tab: one page of answers, newest first. Each opens to show it whole, beside the questions of the version it
 * was given to, so an answer to a question since reworded still reads as what it answered (rule 6).
 */
export function Answers({ formId, answers }: { formId: string; answers: FormAnswersPage }) {
  const versions = new Map(answers.versions.map((version) => [version.id, version]));
  const pages = Math.max(1, Math.ceil(answers.total / answers.pageSize));

  if (answers.total === 0) return <p className="text-muted-foreground">{m.form_results_none_yet()}</p>;

  return (
    <div className="grid gap-4">
      <div className="rounded-lg border bg-card px-5">
        <Accordion>
          {answers.rows.map((row) => {
            const version = versions.get(row.versionId);
            return (
              <AccordionItem key={row.id} value={row.id}>
                <AccordionTrigger>
                  <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span dir="ltr" className="font-bold tabular-nums">
                      {row.trackingCode}
                    </span>
                    <span className="text-body-sm font-normal text-muted-foreground">
                      {formatDate(row.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                    {answers.versions.length > 1 && version && (
                      <span className="text-caption font-normal text-muted-foreground">
                        {m.form_results_version({ number: version.number })}
                      </span>
                    )}
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <dl className="grid gap-4 pb-2">
                    {(version?.questions ?? []).map((question) => {
                      if (question.type === "section") return null;
                      const answer = row.answers[question.id];
                      return (
                        <div key={question.id} className="grid gap-1">
                          <dt className="text-body-sm text-muted-foreground">
                            <bdi>{localize(question.title)}</bdi>
                          </dt>
                          {/* `<bdi>`, not `dir="auto"` on the line: an answer that's only a number has no
                              direction of its own, and would take the line to the left. */}
                          <dd className="whitespace-pre-line">
                            {answer === undefined ? (
                              <span className="text-muted-foreground">{m.form_results_no_answer()}</span>
                            ) : (
                              <bdi>{answerText({ question, answer })}</bdi>
                            )}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </div>

      {/*===== Pages =====*/}
      {pages > 1 && (
        <nav aria-label={m.form_results_pages()} className="flex items-center justify-between gap-4">
          <p className="text-body-sm text-muted-foreground">{m.form_results_page_of({ page: answers.page, pages })}</p>
          <div className="flex gap-2">
            {answers.page > 1 && (
              <Link
                to="/admin/forms/$formId/results"
                params={{ formId }}
                search={{ tab: "answers", page: answers.page - 1 }}
                className={buttonVariants({ variant: "edit-quiet", size: "sm" })}
              >
                {m.form_results_newer()}
              </Link>
            )}
            {answers.page < pages && (
              <Link
                to="/admin/forms/$formId/results"
                params={{ formId }}
                search={{ tab: "answers", page: answers.page + 1 }}
                className={buttonVariants({ variant: "edit-quiet", size: "sm" })}
              >
                {m.form_results_older()}
              </Link>
            )}
          </div>
        </nav>
      )}
      <p className="text-caption text-muted-foreground">{m.form_results_total_line({ count: answers.total })}</p>
    </div>
  );
}
