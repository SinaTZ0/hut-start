import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDownIcon, ArrowUpIcon, ExternalLinkIcon, PencilIcon } from "lucide-react";

import { Button } from "#/components/primitive/button/button";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { toast } from "#/components/primitive/toast/toast";
import { describeApiFailure } from "#/lib/api-error";
import { localize } from "#/lib/localized-text";
import { pageMeta } from "#/lib/seo";
import { GROUP_LABELS } from "#/lib/university/directory-labels";
import { orpc } from "#/orpc/client";
import { DIRECTORY_GROUPS } from "#/orpc/directory/constants";
import type { AdminUnitSummary } from "#/orpc/directory/contract";
import { m } from "#/paraglide/messages";
import { AddUnitDialog } from "./components/add-unit-dialog";

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/phonebook")({
  loader: ({ context }) => context.queryClient.ensureQueryData(orpc.directory.units.queryOptions()),
  head: (args) => pageMeta({ args, title: m.phonebook_admin_title(), index: false }),
  component: PhonebookAdminPage,
});

/*===== Page =====*/

/**
 * The phone book's units by division, in the public page's order, each to move within its division or open to edit
 * (docs/future-plan/small-cms-tools.md → Part 2).
 */
function PhonebookAdminPage() {
  const { data } = useSuspenseQuery(orpc.directory.units.queryOptions());

  return (
    <div className="mx-auto grid max-w-4xl gap-8 px-gutter py-8">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="grid max-w-160 gap-1.5">
          <h1 className="text-h2 text-heading">{m.phonebook_admin_title()}</h1>
          <p className="text-muted-foreground">{m.phonebook_admin_lede()}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            to="/phonebook"
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "edit-quiet", size: "sm" })}
          >
            <ExternalLinkIcon data-icon="inline-start" />
            {m.phonebook_admin_view()}
          </Link>
          <AddUnitDialog />
        </div>
      </div>

      {DIRECTORY_GROUPS.map((group) => {
        const units = data.units.filter((unit) => unit.group === group);
        return (
          <section key={group} aria-labelledby={`group-${group}`} className="grid gap-2.5">
            <h2 id={`group-${group}`} className="text-h4 text-heading">
              {GROUP_LABELS[group]()}
            </h2>
            {units.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-body-sm text-muted-foreground">
                {m.phonebook_admin_group_empty()}
              </p>
            ) : (
              <ol className="grid gap-2">
                {units.map((unit, index) => (
                  <UnitRow key={unit.id} unit={unit} first={index === 0} last={index === units.length - 1} />
                ))}
              </ol>
            )}
          </section>
        );
      })}
    </div>
  );
}

/*===== Unit Row =====*/

function UnitRow({ unit, first, last }: { unit: AdminUnitSummary; first: boolean; last: boolean }) {
  const queryClient = useQueryClient();
  const name = localize(unit.name);
  const move = useMutation(
    orpc.directory.moveUnit.mutationOptions({
      onError: (error) => {
        const { message } = describeApiFailure({ error, fallback: m.phonebook_admin_failed() });
        toast.add({ title: message ?? m.phonebook_admin_failed(), type: "error" });
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: orpc.directory.key() }),
    }),
  );

  return (
    <li className="flex items-center gap-4 rounded-lg border bg-card p-2.5 ps-4">
      <div className="grid min-w-0 flex-1 gap-0.5">
        <Link
          to="/admin/phonebook/$unitId"
          params={{ unitId: unit.id }}
          dir="auto"
          className="truncate font-bold text-heading hover:underline"
        >
          {name}
        </Link>
        <span className="text-caption text-muted-foreground">
          {unit.people === 0 ? m.phonebook_admin_unit_empty() : m.phonebook_people({ count: unit.people })}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          variant="edit-outline"
          size="icon-sm"
          aria-label={m.phonebook_admin_move_up({ name })}
          disabled={first || move.isPending}
          onClick={() => move.mutate({ id: unit.id, direction: "up" })}
        >
          <ArrowUpIcon />
        </Button>
        <Button
          variant="edit-outline"
          size="icon-sm"
          aria-label={m.phonebook_admin_move_down({ name })}
          disabled={last || move.isPending}
          onClick={() => move.mutate({ id: unit.id, direction: "down" })}
        >
          <ArrowDownIcon />
        </Button>
        <Link
          to="/admin/phonebook/$unitId"
          params={{ unitId: unit.id }}
          aria-label={m.phonebook_admin_edit_unit({ name })}
          className={buttonVariants({ variant: "edit-quiet", size: "sm" })}
        >
          <PencilIcon data-icon="inline-start" />
          {m.phonebook_admin_edit()}
        </Link>
      </div>
    </li>
  );
}
