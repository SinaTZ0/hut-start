import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { useCallback } from "react";

import { Editable } from "#/components/shared/editable/editable";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { LinkHub } from "#/components/shared/link-hub/link-hub";
import { schema } from "#/content/services";
import { contentAt } from "#/lib/content/path";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { pageText, usePageNames } from "#/lib/page-names";
import { page } from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { listSearchDefaults, listSearchSchema } from "#/lib/search-params";
import { PAGE_DRAWINGS } from "#/lib/university/drawings";
import { SERVICES } from "#/lib/university/services";
import { m } from "#/paraglide/messages";

/*===== Route =====*/
// The page's heading and its groups' titles are its stored document (`src/content/services.ts`); the systems are the
// catalogue the header, footer and home page read too. Its `<title>` and description are the registry's.

const EDIT_RELOADS = [pageContentQuery("services").queryKey];

const at = contentAt({ page: "services", schema });

export const Route = createFileRoute("/_site-layout/services")({
  validateSearch: listSearchSchema.extend({ edit: editSearchParam }),
  search: { middlewares: [stripSearchParams(listSearchDefaults)] },
  loader: ({ context }) => context.queryClient.ensureQueryData(pageContentQuery("services")),
  head: (args) => pageMeta({ args, ...pageText({ args, id: "services" }) }),
  component: ServicesPage,
});

/*===== Page =====*/

/** Every online system, grouped by what a person goes there to do, with a search and a chip per group. */
function ServicesPage() {
  const { content } = usePageContent<typeof schema>("services");
  const editing = useEditing();
  const entry = page("services");
  const names = usePageNames();
  const { q, group } = Route.useSearch();
  const navigate = Route.useNavigate();

  // Filters, not new pages: no history entry and no jump to the top.
  const changeGroup = useCallback(
    (next: string) =>
      void navigate({ search: (prev) => ({ ...prev, group: next }), replace: true, resetScroll: false }),
    [navigate],
  );
  const changeQuery = useCallback(
    (next: string) => void navigate({ search: (prev) => ({ ...prev, q: next }), replace: true, resetScroll: false }),
    [navigate],
  );

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <LinkHub
        id="services"
        crumbs={[{ label: names.crumb(entry) }]}
        title={<Editable target={at("title")} value={content.title} />}
        lede={(content.lede || editing) && <Editable target={at("lede")} value={content.lede} />}
        drawing={PAGE_DRAWINGS.hub}
        searchLabel={m.nav_search_label()}
        searchPlaceholder={m.nav_search_placeholder()}
        groups={content.groups.map((serviceGroup) => ({
          id: serviceGroup.id,
          title: serviceGroup.title,
          summary: serviceGroup.summary,
          edit: editing
            ? {
                title: <Editable target={at(`groups[id=${serviceGroup.id}].title`)} value={serviceGroup.title} />,
                summary: <Editable target={at(`groups[id=${serviceGroup.id}].summary`)} value={serviceGroup.summary} />,
              }
            : undefined,
          items: SERVICES.filter((service) => service.group === serviceGroup.id).map((service) => ({
            id: service.id,
            href: service.href,
            title: service.title(),
            description: service.description(),
            icon: service.icon,
            internalOnly: service.internalOnly,
            keywords: [service.short(), ...service.keywords],
          })),
        }))}
        group={group}
        query={q}
        onGroupChange={changeGroup}
        onQueryChange={changeQuery}
      />
    </EditablePage>
  );
}
