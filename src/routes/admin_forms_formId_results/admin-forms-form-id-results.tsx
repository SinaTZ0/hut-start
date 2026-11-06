import { ORPCError } from "@orpc/client";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { ArrowRightIcon, DownloadIcon } from "lucide-react";
import { z } from "zod";

import { Button } from "#/components/primitive/button/button";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/primitive/tabs/tabs";
import { FormAlert } from "#/components/shared/form-alert/form-alert";
import { FormStateBadge } from "#/components/shared/form-state/form-state";
import { describeApiFailure } from "#/lib/api-error";
import { localize } from "#/lib/localized-text";
import { pageMeta } from "#/lib/seo";
import { client, orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { Answers } from "#/routes/admin_forms_formId_results/components/answers";
import { Summary } from "#/routes/admin_forms_formId_results/components/summary";

/*===== Search =====*/
const searchSchema = z.object({
  tab: z.enum(["summary", "answers"]).catch("summary").default("summary"),
  page: z.number().int().min(1).catch(1).default(1),
});

/*===== Queries =====*/
// Answers come in while the page is open, so these go stale sooner than the default.
const FRESH_MS = 30_000;
const formQuery = (id: string) => orpc.form.get.queryOptions({ input: { id } });
const resultsQuery = (id: string) => orpc.form.results.queryOptions({ input: { id }, staleTime: FRESH_MS });
const answersQuery = ({ id, page }: { id: string; page: number }) =>
  orpc.form.answers.queryOptions({ input: { id, page }, staleTime: FRESH_MS });

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/forms/$formId/results")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, params, deps }) => {
    try {
      await Promise.all([
        context.queryClient.ensureQueryData(formQuery(params.formId)),
        deps.tab === "summary"
          ? context.queryClient.ensureQueryData(resultsQuery(params.formId))
          : context.queryClient.ensureQueryData(answersQuery({ id: params.formId, page: deps.page })),
      ]);
    } catch (error) {
      if (error instanceof ORPCError && ["NOT_FOUND", "BAD_REQUEST", "INVALID_INPUT"].includes(error.code))
        throw notFound();
      throw error;
    }
  },
  head: (args) => pageMeta({ args, title: m.form_results_title(), index: false }),
  component: ResultsPage,
  notFoundComponent: () => <p className="p-8 text-center text-h4">{m.form_builder_gone()}</p>,
});

/*===== Page =====*/

/** What a form's answers say: counts and charts, then each answer whole, and the CSV for Excel. */
function ResultsPage() {
  const { formId } = Route.useParams();
  const { tab, page } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: form } = useSuspenseQuery(formQuery(formId));

  return (
    <div className="mx-auto grid max-w-site gap-6 px-gutter py-8">
      <Link
        to="/admin/forms/$formId"
        params={{ formId }}
        className={buttonVariants({ variant: "ghost", size: "sm", className: "w-fit" })}
      >
        <ArrowRightIcon data-icon="inline-start" className="ltr:rotate-180" />
        {m.form_results_back()}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="grid gap-1">
          <p className="text-kicker font-bold text-muted-foreground">{m.form_results_title()}</p>
          <div className="flex items-center gap-3">
            <h1 dir="auto" className="text-h2 text-heading">
              {localize(form.content.title) || m.form_admin_untitled()}
            </h1>
            <FormStateBadge state={form.state} />
          </div>
        </div>
        <ExportButton formId={formId} />
      </div>

      <Tabs
        value={tab}
        onValueChange={(next) => void navigate({ search: { tab: next as "summary" | "answers", page: 1 } })}
      >
        <TabsList className="mb-6">
          <TabsTrigger value="summary">{m.form_results_tab_summary()}</TabsTrigger>
          <TabsTrigger value="answers">{m.form_results_tab_answers()}</TabsTrigger>
        </TabsList>
        <TabsContent value="summary">{tab === "summary" && <SummaryTab formId={formId} />}</TabsContent>
        <TabsContent value="answers">{tab === "answers" && <AnswersTab formId={formId} page={page} />}</TabsContent>
      </Tabs>
    </div>
  );
}

function SummaryTab({ formId }: { formId: string }) {
  const { data: results } = useSuspenseQuery(resultsQuery(formId));
  return <Summary results={results} />;
}

function AnswersTab({ formId, page }: { formId: string; page: number }) {
  const { data: answers } = useSuspenseQuery(answersQuery({ id: formId, page }));
  return <Answers formId={formId} answers={answers} />;
}

/*===== Export =====*/

/** Downloads every answer as CSV, named after the form's address. */
function ExportButton({ formId }: { formId: string }) {
  const exportCsv = useMutation({
    mutationFn: () => client.form.export({ id: formId }),
    onSuccess: ({ filename, csv }) => {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    },
  });
  const failure = exportCsv.error
    ? (describeApiFailure({ error: exportCsv.error, fallback: m.form_builder_action_failed() }).message ?? undefined)
    : undefined;

  return (
    <div className="grid justify-items-end gap-2">
      <Button variant="edit" disabled={exportCsv.isPending} onClick={() => exportCsv.mutate()}>
        <DownloadIcon data-icon="inline-start" />
        {m.form_results_export()}
      </Button>
      <FormAlert message={failure} />
    </div>
  );
}
