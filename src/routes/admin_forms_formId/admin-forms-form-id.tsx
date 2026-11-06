import { ORPCError } from "@orpc/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import { pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { FormBuilder } from "#/routes/admin_forms_formId/components/form-builder";

/*===== Query =====*/
const formQuery = (id: string) => orpc.form.get.queryOptions({ input: { id } });

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/forms/$formId")({
  // Always fetched, never from the cache, as the article editor does: the builder saves on top of what it reads here, and
  // an old copy would only end in being told another tab has moved on.
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.fetchQuery({ ...formQuery(params.formId), staleTime: 0 });
    } catch (error) {
      if (error instanceof ORPCError && ["NOT_FOUND", "BAD_REQUEST", "INVALID_INPUT"].includes(error.code))
        throw notFound();
      throw error;
    }
  },
  head: (args) => pageMeta({ args, title: m.form_builder_page_title(), index: false }),
  component: BuilderPage,
  notFoundComponent: FormGone,
});

/*===== Page =====*/

function BuilderPage() {
  const { formId } = Route.useParams();
  const { data: form } = useSuspenseQuery(formQuery(formId));
  return <FormBuilder key={form.id} initial={form} />;
}

function FormGone() {
  return (
    <div className="grid min-h-svh place-content-center justify-items-center gap-4 p-8 text-center">
      <h1 className="text-h3 text-heading">{m.form_builder_gone()}</h1>
      <Link to="/admin/forms" className={buttonVariants({ variant: "edit" })}>
        {m.form_admin_title()}
      </Link>
    </div>
  );
}
