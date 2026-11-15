import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarCheckIcon, ExternalLinkIcon, PencilIcon, Trash2Icon } from "lucide-react";

import { Badge } from "#/components/primitive/badge/badge";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { toast } from "#/components/primitive/toast/toast";
import { ConfirmAction } from "#/components/shared/confirm-action/confirm-action";
import { describeApiFailure } from "#/lib/api-error";
import { formatDateRange, formatNumber } from "#/lib/locale";
import { localize } from "#/lib/localized-text";
import { pageMeta } from "#/lib/seo";
import { fromJalali } from "#/lib/university/semester";
import type { AdminSemesterSummary } from "#/orpc/calendar/contract";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { NewSemesterDialog } from "./components/new-semester-dialog";

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/calendar")({
  loader: ({ context }) => context.queryClient.ensureQueryData(orpc.calendar.semesters.queryOptions()),
  head: (args) => pageMeta({ args, title: m.calendar_admin_title(), index: false }),
  component: CalendarAdminPage,
});

/*===== Page =====*/

/**
 * The semesters, the newest term first: the current one, the site's, and the others to open, make current or remove
 * (docs/frontend/calendar.md).
 */
function CalendarAdminPage() {
  const { data } = useSuspenseQuery(orpc.calendar.semesters.queryOptions());
  const hasCurrent = data.semesters.some((semester) => semester.current);

  return (
    <div className="mx-auto grid max-w-4xl gap-8 px-gutter py-8">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="grid max-w-160 gap-1.5">
          <h1 className="text-h2 text-heading">{m.calendar_admin_title()}</h1>
          <p className="text-muted-foreground">{m.calendar_admin_lede()}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            to="/calendar"
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "edit-quiet", size: "sm" })}
          >
            <ExternalLinkIcon data-icon="inline-start" />
            {m.calendar_admin_view()}
          </Link>
          {/* A new semester is a copy of the current one: with none current there's nothing to copy. */}
          {hasCurrent && <NewSemesterDialog />}
        </div>
      </div>

      {data.semesters.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-body-sm text-muted-foreground">
          {m.calendar_admin_empty()}
        </p>
      ) : (
        <ol className="grid gap-2">
          {data.semesters.map((semester) => (
            <SemesterRow key={semester.id} semester={semester} />
          ))}
        </ol>
      )}
    </div>
  );
}

/*===== Semester Row =====*/

function onError(error: unknown) {
  const { message } = describeApiFailure({ error, fallback: m.calendar_admin_failed() });
  toast.add({ title: message ?? m.calendar_admin_failed(), type: "error" });
}

function SemesterRow({ semester }: { semester: AdminSemesterSummary }) {
  const queryClient = useQueryClient();
  const name = localize(semester.name);
  // The public pages read the current semester too: they're refreshed with the lists.
  const refresh = () => queryClient.invalidateQueries({ queryKey: orpc.calendar.key() });

  const makeCurrent = useMutation(
    orpc.calendar.makeCurrent.mutationOptions({
      onSuccess: () => toast.add({ title: m.calendar_admin_made_current({ name }), type: "success" }),
      onError,
      onSettled: refresh,
    }),
  );
  const remove = useMutation(
    orpc.calendar.removeSemester.mutationOptions({
      onSuccess: () => {
        queryClient.removeQueries({ queryKey: orpc.calendar.semester.queryKey({ input: { id: semester.id } }) });
        toast.add({ title: m.calendar_admin_removed({ name }), type: "success" });
      },
      onError,
      onSettled: refresh,
    }),
  );
  const pending = makeCurrent.isPending || remove.isPending;

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border bg-card p-3 ps-4">
      <div className="grid min-w-0 flex-1 gap-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/calendar/$semesterId"
            params={{ semesterId: semester.id }}
            dir="auto"
            className="font-bold text-heading hover:underline"
          >
            {name}
          </Link>
          {semester.current && <Badge variant="highlight">{m.calendar_admin_current()}</Badge>}
        </div>
        <span className="text-caption text-muted-foreground">
          {m.calendar_term_code({ code: formatNumber(semester.code, { useGrouping: false }) })} ·{" "}
          {formatDateRange({ start: fromJalali(semester.start), end: fromJalali(semester.end) })} ·{" "}
          {m.calendar_admin_date_count({ count: semester.dates })}
        </span>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        {!semester.current && (
          <>
            <ConfirmAction
              label={m.calendar_admin_make_current()}
              question={m.calendar_admin_make_current_question({ name })}
              detail={m.calendar_admin_make_current_detail()}
              variant="secondary"
              confirmVariant="edit"
              icon={<CalendarCheckIcon data-icon="inline-start" />}
              disabled={pending}
              onConfirm={() => makeCurrent.mutate({ id: semester.id })}
            />
            <ConfirmAction
              label={m.calendar_admin_remove()}
              question={m.calendar_admin_remove_question({ name })}
              detail={m.calendar_admin_remove_detail()}
              variant="ghost"
              icon={<Trash2Icon data-icon="inline-start" />}
              disabled={pending}
              onConfirm={() => remove.mutate({ id: semester.id })}
            />
          </>
        )}
        <Link
          to="/admin/calendar/$semesterId"
          params={{ semesterId: semester.id }}
          aria-label={m.calendar_admin_edit_semester({ name })}
          className={buttonVariants({ variant: "edit-quiet", size: "sm" })}
        >
          <PencilIcon data-icon="inline-start" />
          {m.calendar_admin_edit()}
        </Link>
      </div>
    </li>
  );
}
