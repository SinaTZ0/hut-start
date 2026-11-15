import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { Editable } from "#/components/shared/editable/editable";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { FormPage } from "#/components/shared/form-page/form-page";
import { schema } from "#/content/track";
import { contentAt } from "#/lib/content/path";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { pageText, usePageNames } from "#/lib/page-names";
import { page } from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { FORM_DRAWINGS } from "#/lib/university/drawings";
import { TrackLookup } from "#/routes/track/components/track-lookup";

/*===== Route =====*/
// The text around the lookup is the page's stored document (`src/content/track.ts`); its `<title>` and description are
// the registry's. The lookup, its errors and what it shows stay with the page. The code is typed, never put in the
// address, so it isn't kept in a history or a server's log.

const EDIT_RELOADS = [pageContentQuery("track").queryKey];

const at = contentAt({ page: "track", schema });

export const Route = createFileRoute("/_site-layout/track")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pageContentQuery("track")),
  head: (args) => pageMeta({ args, ...pageText({ args, id: "track" }) }),
  component: TrackPage,
});

/*===== Page =====*/
function TrackPage() {
  const { content } = usePageContent<typeof schema>("track");
  const editing = useEditing();
  const entry = page("track");
  const names = usePageNames();
  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <FormPage
        id="track"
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
        <TrackLookup />
      </FormPage>
    </EditablePage>
  );
}
