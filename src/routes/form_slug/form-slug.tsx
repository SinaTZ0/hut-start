import { ORPCError } from "@orpc/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";

import { FormPage } from "#/components/shared/form-page/form-page";
import { TextLink } from "#/components/shared/text-link/text-link";
import { localize } from "#/lib/localized-text";
import { pageMeta } from "#/lib/seo";
import { FORM_DRAWINGS } from "#/lib/university/drawings";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { FormAnswers } from "#/routes/form_slug/components/form-answers";
import { FormNotice } from "#/routes/form_slug/components/form-notice";

/*===== Query =====*/
// Short-lived: whether the form is open is worked out when it's read, so a page kept from a while ago could still
// offer a form that has since closed (the send would then say so).
const formQuery = (slug: string) => orpc.form.read.queryOptions({ input: { slug }, staleTime: 30_000 });

/*===== Route =====*/
// A form an admin built (docs/future-plan/cms/phase-two/form-builder.md → The Form Page). Never indexed: it's reached by
// a shared link, and it closes.
export const Route = createFileRoute("/_site-layout/form/$slug")({
  loader: async ({ context, params }) => {
    try {
      return await context.queryClient.ensureQueryData(formQuery(params.slug));
    } catch (error) {
      if (error instanceof ORPCError && error.code === "NOT_FOUND") throw notFound();
      throw error;
    }
  },
  head: (args) => {
    const form = args.loaderData;
    if (!form) return pageMeta({ args, title: m.form_page_not_found_title(), index: false });
    const intro = localize(form.intro);
    return pageMeta({
      args,
      title: localize(form.title),
      description: intro || m.form_page_description(),
      index: false,
    });
  },
  component: BuiltFormPage,
  notFoundComponent: BuiltFormNotFound,
});

/*===== Page =====*/
function BuiltFormPage() {
  const { slug } = Route.useParams();
  const { data: form } = useSuspenseQuery(formQuery(slug));
  const intro = localize(form.intro);
  const title = localize(form.title);

  return (
    <FormPage
      id="form"
      crumb={title}
      kicker={m.form_page_kicker()}
      title={title}
      // `<bdi>`: an English page shows the Persian intro where there's no English one.
      lede={intro && <bdi className="whitespace-pre-line">{intro}</bdi>}
      steps={[
        { title: m.form_page_step_fill(), description: m.form_page_step_fill_description() },
        { title: m.form_page_step_send(), description: m.form_page_step_send_description() },
        { title: m.form_step_code(), description: m.form_step_code_description() },
      ]}
      privacy={m.form_page_privacy()}
      drawing={FORM_DRAWINGS.built}
    >
      {form.state === "open" && form.questions ? (
        <FormAnswers slug={form.slug} questions={form.questions} closesAt={form.closesAt} />
      ) : (
        <FormNotice waiting={form.state === "waiting"} opensAt={form.opensAt} closesAt={form.closesAt} />
      )}
    </FormPage>
  );
}

/*===== Not Found =====*/
function BuiltFormNotFound() {
  return (
    <div className="mx-auto flex max-w-site flex-col items-center gap-4 px-gutter py-section text-center">
      <h1 className="text-h1">{m.form_page_not_found_title()}</h1>
      <p className="max-w-xl text-muted-foreground">{m.form_page_not_found_details()}</p>
      <TextLink href="/">{m.form_receipt_home()}</TextLink>
    </div>
  );
}
