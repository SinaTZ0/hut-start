import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { DepartmentGrid } from "#/components/shared/department-grid/department-grid";
import { PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { pageText } from "#/lib/pages";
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

/*===== Route =====*/
export const Route = createFileRoute("/_site-layout/departments")({
  head: (args) => pageMeta({ args, ...pageText("departments") }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(storedDepartmentsQuery),
      context.queryClient.ensureQueryData(storedLabsQuery),
    ]),
  component: DepartmentsPage,
});

/*===== Page =====*/

/** The eight departments as shelves of the fields they teach, then the same eight as cards into their labs. */
function DepartmentsPage() {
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
    <>
      <PageHero
        id="departments-title"
        crumbs={[{ label: m.nav_education(), href: "/education" }, { label: m.nav_education_departments() }]}
        title={m.nav_education_departments()}
        lede={m.departments_lede()}
        drawing={NAV_DRAWINGS.education}
      />
      <section aria-label={m.nav_education_departments()} className="mx-auto max-w-site px-gutter pb-section">
        <DepartmentShelves summaries={summaries} />
      </section>
      <section aria-labelledby="departments-labs" className="border-t bg-background-alt">
        <div className="mx-auto max-w-site px-gutter py-section">
          <RuledHeading id="departments-labs" title={m.nav_research_labs()} />
          <div className="mt-8">
            <DepartmentGrid to="labs" />
          </div>
        </div>
      </section>
    </>
  );
}
