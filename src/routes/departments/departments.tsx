import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { DepartmentGrid } from "#/components/shared/department-grid/department-grid";
import { Editable } from "#/components/shared/editable/editable";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { schema } from "#/content/departments";
import { contentAt } from "#/lib/content/path";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { pageText, usePageNames } from "#/lib/page-names";
import { page } from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { NAV_DRAWINGS } from "#/lib/university/drawings";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { type DepartmentFigures, DepartmentShelves } from "./components/department-shelves";

/*===== Queries =====*/
/** The departments' documents and their labs pages': each department's fields and people, and its labs. */
const storedDepartmentsQuery = orpc.page.list.queryOptions({ input: { group: "department" } });
const storedLabsQuery = orpc.page.list.queryOptions({ input: { group: "department-labs" } });

/**
 * What this page reads from a department's documents. Each department's page declares its own schema, so a document
 * without these keys shows no figures rather than breaking the page.
 */
const storedDepartment = z.object({
  members: z.array(z.object({ kind: z.string() })),
  fields: z.object({ items: z.array(z.object({ key: z.string(), name: z.string() })) }),
});
const storedLabs = z.object({ labs: z.object({ items: z.array(z.unknown()) }) });

const EDIT_RELOADS = [pageContentQuery("departments").queryKey];

const at = contentAt({ page: "departments", schema });

/*===== Route =====*/
// The page's heading and titles are its stored document (`src/content/departments.ts`); its `<title>` and description
// are the registry's.

export const Route = createFileRoute("/_site-layout/departments")({
  validateSearch: z.object({ edit: editSearchParam }),
  head: (args) => pageMeta({ args, ...pageText({ args, id: "departments" }) }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pageContentQuery("departments")),
      context.queryClient.ensureQueryData(storedDepartmentsQuery),
      context.queryClient.ensureQueryData(storedLabsQuery),
    ]),
  component: DepartmentsPage,
});

/*===== Page =====*/

/** The eight departments as shelves of the fields they teach, then the same eight as cards into their labs. */
function DepartmentsPage() {
  const { content } = usePageContent<typeof schema>("departments");
  const editing = useEditing();
  const entry = page("departments");
  const names = usePageNames();
  const { data: stored } = useSuspenseQuery(storedDepartmentsQuery);
  const { data: storedLabPages } = useSuspenseQuery(storedLabsQuery);

  const summaries = stored.flatMap((document): DepartmentFigures[] => {
    const department = storedDepartment.safeParse(document.content).data;
    if (!department) return [];
    const labsPage = storedLabPages.find((one) => one.pageId === `${document.pageId}-labs`);
    const labs = labsPage && storedLabs.safeParse(labsPage.content).data;
    return [
      {
        slug: document.pageId.slice("department-".length),
        fields: department.fields.items.map(({ key, name }) => ({ key, name })),
        facultyCount: department.members.filter((member) => member.kind === "faculty").length,
        labCount: labs ? labs.labs.items.length : 0,
      },
    ];
  });

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <PageHero
        id="departments-title"
        crumbs={[{ label: m.nav_education(), href: "/education" }, { label: names.crumb(entry) }]}
        title={<Editable target={at("title")} value={content.title} />}
        lede={(content.lede || editing) && <Editable target={at("lede")} value={content.lede} />}
        drawing={NAV_DRAWINGS.education}
      />
      <section aria-label={m.nav_education_departments()} className="mx-auto max-w-site px-gutter pb-section">
        <DepartmentShelves summaries={summaries} />
      </section>
      <section aria-labelledby="departments-labs" className="border-t bg-background-alt">
        <div className="mx-auto max-w-site px-gutter py-section">
          <RuledHeading id="departments-labs" title={<Editable target={at("labsTitle")} value={content.labsTitle} />} />
          <div className="mt-8">
            <DepartmentGrid to="labs" />
          </div>
        </div>
      </section>
    </EditablePage>
  );
}
