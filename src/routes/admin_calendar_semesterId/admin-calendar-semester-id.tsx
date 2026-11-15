import { ORPCError } from "@orpc/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import { pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { SemesterEditor } from "#/routes/admin_calendar_semesterId/components/semester-editor";

/*===== Queries =====*/
const semesterQuery = (id: string) => orpc.calendar.semester.queryOptions({ input: { id } });

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/calendar/$semesterId")({
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.ensureQueryData(semesterQuery(params.semesterId));
    } catch (error) {
      // An id that isn't a uuid is refused as input; either way there's no such semester.
      if (error instanceof ORPCError && ["NOT_FOUND", "BAD_REQUEST", "INVALID_INPUT"].includes(error.code))
        throw notFound();
      throw error;
    }
  },
  head: (args) => pageMeta({ args, title: m.calendar_admin_semester_title(), index: false }),
  component: SemesterPage,
  notFoundComponent: () => <p className="p-8 text-center text-h4">{m.calendar_admin_gone()}</p>,
});

/*===== Page =====*/

/** One semester: its name, term number, entry years and link, its dates and its rules, saved together. */
function SemesterPage() {
  const { semesterId } = Route.useParams();
  const { data: semester } = useSuspenseQuery(semesterQuery(semesterId));

  return (
    <div className="mx-auto grid max-w-5xl gap-6 px-gutter py-8">
      <Link to="/admin/calendar" className={buttonVariants({ variant: "ghost", size: "sm", className: "w-fit" })}>
        <ArrowRightIcon data-icon="inline-start" className="ltr:rotate-180" />
        {m.calendar_admin_back()}
      </Link>
      {/* A new version (after a save, or read again after a conflict) starts the editor afresh from it. */}
      <SemesterEditor key={semester.updatedAt.getTime()} semester={semester} />
    </div>
  );
}
