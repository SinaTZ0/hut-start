import { zodResolver } from "@hookform/resolvers/zod";
import { ORPCError } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ClockIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";

import { FormAlert } from "#/components/shared/form-alert/form-alert";
import { FormSubmit, type SubmitStage, swapFormBody } from "#/components/shared/form-page/form-page";
import { emptyAnswers, FormQuestions } from "#/components/shared/form-questions/form-questions";
import { SubmissionReceipt } from "#/components/shared/submission-receipt/submission-receipt";
import { useCaptchaCheck } from "#/hooks/use-captcha-check";
import { describeApiFailure } from "#/lib/api-error";
import { formatIranClock, formatIranDate } from "#/lib/iran-time";
import { orpc } from "#/orpc/client";
import type { FormQuestion } from "#/orpc/form/catalogue";
import { compileForm, type FormAnswers as Answers } from "#/orpc/form/compile";
import { m } from "#/paraglide/messages";

/*===== Form Answers =====*/

/**
 * A built form, open: its questions, checked as the visitor goes by the schema the server checks with (`compileForm`),
 * then the security check, the send and the receipt, as on `/feedback`. One answer each is the point of a survey, so
 * the receipt offers no «send another».
 */
export function FormAnswers({
  slug,
  questions,
  closesAt,
}: {
  slug: string;
  questions: FormQuestion[];
  closesAt: Date;
}) {
  const queryClient = useQueryClient();
  const captcha = useCaptchaCheck();
  const [stage, setStage] = useState<SubmitStage>("idle");
  const [captchaError, setCaptchaError] = useState<string>();
  const schema = useMemo(() => compileForm({ questions }), [questions]);
  const form = useForm<Record<string, unknown>, unknown, Answers>({
    resolver: zodResolver(schema),
    defaultValues: emptyAnswers(questions),
  });
  const { errors } = form.formState;

  const submit = useMutation(orpc.form.submit.mutationOptions());
  // Apart from `submit.data`, so the swap to the receipt runs in a Transition and animates (`swapFormBody`).
  const [sent, setSent] = useState<typeof submit.data>();
  const failure = submit.error ? describeApiFailure({ error: submit.error, fallback: m.form_submit_failed() }) : null;

  /*------ Errors ------*/
  // The server names a question by its id, and a problem inside a list answer by `<id>.<n>`: either shows under it.
  const serverError = (id: string) =>
    failure?.fields[id] ?? Object.entries(failure?.fields ?? {}).find(([path]) => path.startsWith(`${id}.`))?.[1];
  const errorOf = (id: string) => errors[id]?.message ?? serverError(id);
  // A question this page doesn't show: the admin published a new version while the visitor was answering.
  const shown = new Set(questions.map((question) => question.id));
  const changed = Object.keys(failure?.fields ?? {}).some((path) => !shown.has(path.split(".")[0]));

  const onSubmit = form.handleSubmit(async (answers) => {
    setCaptchaError(undefined);
    submit.reset();

    /*------ Captcha ------*/
    if (captcha.state !== "verified") setStage("captcha");
    const answer = await captcha.take();
    if (!answer) {
      setStage("idle");
      return setCaptchaError(m.form_captcha_unavailable());
    }

    /*------ Send ------*/
    // The answer was spent either way, so a failed send solves a new one.
    setStage("sending");
    const result = await submit.mutateAsync({ slug, answers, captcha: answer }).catch((error: unknown) => {
      // Closed while the visitor was answering: reading the form again swaps the questions for the closed notice.
      if (error instanceof ORPCError && error.code === "FORM_CLOSED") {
        void queryClient.invalidateQueries({ queryKey: orpc.form.read.key() });
      }
      return undefined;
    });
    if (!result) {
      void captcha.start();
      return setStage("idle");
    }

    /*------ Receipt ------*/
    swapFormBody(() => {
      setStage("idle");
      setSent(result);
    });
  });

  /*===== Sent =====*/
  if (sent) {
    return (
      <SubmissionReceipt
        title={m.form_page_receipt_title()}
        description={m.form_page_receipt_description()}
        trackingCode={sent.trackingCode}
        createdAt={sent.createdAt}
      />
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-10">
      {/*===== Open Until =====*/}
      <p className="flex items-center gap-2 text-body-sm text-muted-foreground">
        <ClockIcon aria-hidden className="size-4 shrink-0" />
        {m.form_page_open_until({ date: formatIranDate(closesAt), time: formatIranClock(closesAt) })}
      </p>

      <FormAlert message={captchaError ?? (changed ? m.form_error_changed() : failure?.message) ?? undefined} />

      {/*===== Questions =====*/}
      <FormQuestions questions={questions} control={form.control} errorOf={errorOf} />

      <FormSubmit stage={stage} label={m.form_page_submit()} privacy={m.form_page_privacy()} captcha={captcha} />
    </form>
  );
}
