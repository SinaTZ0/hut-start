import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRightIcon, CopyIcon, PlusIcon } from "lucide-react";

import { Button } from "#/components/primitive/button/button";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/primitive/table/table";
import { FormStateBadge } from "#/components/shared/form-state/form-state";
import { describeApiFailure } from "#/lib/api-error";
import { formatIranDate } from "#/lib/iran-time";
import { formatNumber } from "#/lib/locale";
import { pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import type { FormRow } from "#/orpc/form/contract";
import { m } from "#/paraglide/messages";
import { nextSlug, SlugDialog } from "#/routes/admin_forms/components/slug-dialog";

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/forms")({
  loader: ({ context }) => context.queryClient.ensureQueryData(orpc.form.list.queryOptions()),
  head: (args) => pageMeta({ args, title: m.form_admin_title(), index: false }),
  component: FormsPage,
});

/*===== Page =====*/

/** Every form an admin has built, newest first, deleted ones left out. */
function FormsPage() {
  const { data: forms } = useSuspenseQuery(orpc.form.list.queryOptions());

  return (
    <div className="mx-auto grid max-w-site gap-6 px-gutter py-8">
      <Link to="/admin/articles" className={buttonVariants({ variant: "ghost", size: "sm", className: "w-fit" })}>
        <ArrowRightIcon data-icon="inline-start" className="ltr:rotate-180" />
        {m.article_admin_title()}
      </Link>

      <div className="flex items-center justify-between gap-4">
        <div className="grid gap-1">
          <h1 className="text-h2 text-heading">{m.form_admin_title()}</h1>
          <p className="text-muted-foreground">{m.form_admin_lede()}</p>
        </div>
        <NewFormButton />
      </div>

      {forms.length > 0 ? <FormsTable forms={forms} /> : <NoForms />}
    </div>
  );
}

/*===== New and Copy =====*/

/** Creates the form or copy with its address, then opens it in the builder. */
function useStartForm() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return {
    onSuccess: async (form: { id: string }) => {
      await queryClient.invalidateQueries({ queryKey: orpc.form.list.key() });
      await navigate({ to: "/admin/forms/$formId", params: { formId: form.id } });
    },
  };
}

/** The server's word on the address, or on what went wrong. */
function slugError(error: unknown): string | undefined {
  if (!error) return undefined;
  const failure = describeApiFailure({ error, fallback: m.form_admin_start_failed() });
  return failure.fields.slug ?? failure.message ?? undefined;
}

function NewFormButton() {
  const create = useMutation(orpc.form.create.mutationOptions(useStartForm()));
  return (
    <SlugDialog
      trigger={
        <Button variant="edit">
          <PlusIcon data-icon="inline-start" />
          {m.form_admin_new()}
        </Button>
      }
      title={m.form_admin_new()}
      description={m.form_admin_new_description()}
      confirm={m.form_admin_new_confirm()}
      initial=""
      pending={create.isPending}
      error={slugError(create.error)}
      onSubmit={(slug) => create.mutate({ slug })}
      onOpenChange={() => create.reset()}
    />
  );
}

function DuplicateButton({ form }: { form: FormRow }) {
  const duplicate = useMutation(orpc.form.duplicate.mutationOptions(useStartForm()));
  return (
    <SlugDialog
      trigger={
        <Button variant="ghost" size="xs">
          <CopyIcon data-icon="inline-start" />
          {m.form_admin_duplicate()}
        </Button>
      }
      title={m.form_admin_duplicate_title()}
      description={m.form_admin_duplicate_description()}
      confirm={m.form_admin_duplicate()}
      initial={nextSlug(form.slug)}
      pending={duplicate.isPending}
      error={slugError(duplicate.error)}
      onSubmit={(slug) => duplicate.mutate({ id: form.id, slug })}
      onOpenChange={() => duplicate.reset()}
    />
  );
}

/*===== List =====*/

function FormsTable({ forms }: { forms: FormRow[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{m.form_admin_col_title()}</TableHead>
          <TableHead>{m.form_admin_col_state()}</TableHead>
          <TableHead>{m.form_admin_col_dates()}</TableHead>
          <TableHead>{m.form_admin_col_answers()}</TableHead>
          <TableHead>
            <span className="sr-only">{m.form_admin_col_actions()}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {forms.map((form) => (
          <TableRow key={form.id}>
            <TableCell>
              <Link
                to="/admin/forms/$formId"
                params={{ formId: form.id }}
                dir="auto"
                className="block max-w-100 truncate font-bold text-heading hover:underline"
              >
                {form.title || m.form_admin_untitled()}
              </Link>
              <span dir="ltr" className="text-caption text-muted-foreground">
                /form/{form.slug}
              </span>
            </TableCell>
            <TableCell>
              <div className="flex flex-col items-start gap-1">
                <FormStateBadge state={form.state} />
                {form.state !== "draft" && form.hasChanges && (
                  <span className="text-caption text-warning">{m.form_admin_unpublished_changes()}</span>
                )}
              </div>
            </TableCell>
            <TableCell>
              {form.opensAt && form.closesAt
                ? m.form_admin_dates({ opens: formatIranDate(form.opensAt), closes: formatIranDate(form.closesAt) })
                : null}
            </TableCell>
            <TableCell>
              {form.state === "draft" ? (
                formatNumber(form.answerCount)
              ) : (
                <Link
                  to="/admin/forms/$formId/results"
                  params={{ formId: form.id }}
                  aria-label={m.form_admin_results_of({ count: form.answerCount })}
                  className="font-bold text-heading hover:underline"
                >
                  {formatNumber(form.answerCount)}
                </Link>
              )}
            </TableCell>
            <TableCell className="text-end">
              <DuplicateButton form={form} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function NoForms() {
  return (
    <div className="grid justify-items-center gap-1 rounded-lg border border-dashed border-edit-edge p-12 text-center">
      <h2 className="text-h4 text-heading">{m.form_admin_empty_title()}</h2>
      <p className="text-muted-foreground">{m.form_admin_empty_body()}</p>
    </div>
  );
}
