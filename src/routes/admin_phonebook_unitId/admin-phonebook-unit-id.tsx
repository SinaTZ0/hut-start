import { ORPCError } from "@orpc/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import { pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { UnitEditor } from "#/routes/admin_phonebook_unitId/components/unit-editor";

/*===== Queries =====*/
const unitQuery = (id: string) => orpc.directory.unit.queryOptions({ input: { id } });

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/phonebook/$unitId")({
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.ensureQueryData(unitQuery(params.unitId));
    } catch (error) {
      // An id that isn't a uuid is refused as input; either way there's no such unit.
      if (error instanceof ORPCError && ["NOT_FOUND", "BAD_REQUEST", "INVALID_INPUT"].includes(error.code))
        throw notFound();
      throw error;
    }
  },
  head: (args) => pageMeta({ args, title: m.phonebook_admin_unit_title(), index: false }),
  component: UnitPage,
  notFoundComponent: () => <p className="p-8 text-center text-h4">{m.phonebook_admin_unit_gone()}</p>,
});

/*===== Page =====*/

/** One unit of the phone book: its name, its division and its people, saved together. */
function UnitPage() {
  const { unitId } = Route.useParams();
  const { data: unit } = useSuspenseQuery(unitQuery(unitId));

  return (
    <div className="mx-auto grid max-w-5xl gap-6 px-gutter py-8">
      <Link to="/admin/phonebook" className={buttonVariants({ variant: "ghost", size: "sm", className: "w-fit" })}>
        <ArrowRightIcon data-icon="inline-start" className="ltr:rotate-180" />
        {m.phonebook_admin_back()}
      </Link>
      {/* A new version (after a save, or read again after a conflict) starts the editor afresh from it. */}
      <UnitEditor key={unit.updatedAt.getTime()} unit={unit} />
    </div>
  );
}
