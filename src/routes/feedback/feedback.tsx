import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { Editable } from "#/components/shared/editable/editable";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { FormPage } from "#/components/shared/form-page/form-page";
import { schema } from "#/content/feedback";
import { contentAt } from "#/lib/content/path";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { pageText, usePageNames } from "#/lib/page-names";
import { page } from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { FORM_DRAWINGS } from "#/lib/university/drawings";
import { FeedbackForm } from "#/routes/feedback/components/feedback-form";

/*===== Route =====*/
// The text around the form is the page's stored document (`src/content/feedback.ts`); its `<title>` and description are
// the registry's. The form itself, its fields, errors and receipt, stays with the form.

const EDIT_RELOADS = [pageContentQuery("feedback").queryKey];

const at = contentAt({ page: "feedback", schema });

export const Route = createFileRoute("/_site-layout/feedback")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pageContentQuery("feedback")),
  head: (args) => pageMeta({ args, ...pageText({ args, id: "feedback" }) }),
  component: FeedbackPage,
});

/*===== Page =====*/
function FeedbackPage() {
  const { content } = usePageContent<typeof schema>("feedback");
  const editing = useEditing();
  const entry = page("feedback");
  const names = usePageNames();
  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <FormPage
        id="feedback"
        crumb={names.crumb(entry)}
        kicker={<Editable target={at("kicker")} value={content.kicker} />}
        title={<Editable target={at("title")} value={content.title} />}
        lede={(content.lede || editing) && <Editable target={at("lede")} value={content.lede} />}
        steps={content.steps.map((step) => ({
          title: <Editable target={at(`steps[id=${step.id}].title`)} value={step.title} />,
          description: <Editable target={at(`steps[id=${step.id}].description`)} value={step.description} />,
        }))}
        privacy={<Editable target={at("privacy")} value={content.privacy} />}
        drawing={FORM_DRAWINGS.feedback}
      >
        <FeedbackForm />
      </FormPage>
    </EditablePage>
  );
}
