import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/primitive/select/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/primitive/table/table";
import { Tabs, TabsList, TabsTrigger } from "#/components/primitive/tabs/tabs";
import { INBOX_STATE_LABELS, InboxStateBadge } from "#/components/shared/inbox-state/inbox-state";
import { formatDate } from "#/lib/locale";
import { FIELD_OF_STUDY_LABELS } from "#/lib/public-forms/consultation-options";
import { KIND_OPTIONS, UNIT_LABELS } from "#/lib/public-forms/feedback-options";
import { pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import type { FieldOfStudy } from "#/orpc/consultation/constants";
import { FEEDBACK_UNITS, type FeedbackUnit } from "#/orpc/feedback/constants";
import { INBOX_KINDS, INBOX_STATES, type InboxKind, type InboxState } from "#/orpc/inbox/constants";
import type { InboxPage, InboxRow } from "#/orpc/inbox/contract";
import { m } from "#/paraglide/messages";

/*===== Search =====*/
const searchSchema = z.object({
  kind: z.enum(INBOX_KINDS).catch("feedback").default("feedback"),
  state: z.enum(INBOX_STATES).catch("open").default("open"),
  unit: z.enum(FEEDBACK_UNITS).optional().catch(undefined),
  page: z.number().int().min(1).catch(1).default(1),
});

type Search = z.infer<typeof searchSchema>;

/*===== Queries =====*/
// Messages come in while the page is open, so these go stale sooner than the default.
const FRESH_MS = 30_000;
const countsQuery = () => orpc.inbox.counts.queryOptions({ staleTime: FRESH_MS });
const listQuery = ({ kind, state, unit, page }: Search) =>
  orpc.inbox.list.queryOptions({
    input: { kind, state, page, ...(kind === "feedback" && unit ? { unit } : {}) },
    staleTime: FRESH_MS,
  });

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/inbox")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(countsQuery()),
      context.queryClient.ensureQueryData(listQuery(deps)),
    ]),
  head: (args) => pageMeta({ args, title: m.inbox_title(), index: false }),
  component: InboxPage,
});

/*===== Page =====*/

const KIND_LABELS: Record<InboxKind, () => string> = {
  feedback: m.inbox_kind_feedback,
  consultation: m.inbox_kind_consultation,
};

const ALL_UNITS = "all";

/**
 * What visitors sent through `/feedback` and `/consultation`, a kind to a tab, open ones first. Each opens on its own page
 * to be answered or closed (docs/future-plan/small-cms-tools.md → Part 1).
 */
function InboxPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: counts } = useSuspenseQuery(countsQuery());
  const { data: list } = useSuspenseQuery(listQuery(search));

  // A new filter starts again from the first page.
  const filter = (next: Partial<Search>) => void navigate({ search: { ...search, page: 1, ...next } });

  const stateItems = INBOX_STATES.map((state) => ({ value: state, label: INBOX_STATE_LABELS[state]() }));
  const unitItems = [
    { value: ALL_UNITS, label: m.inbox_all_units() },
    ...FEEDBACK_UNITS.map((unit) => ({ value: unit, label: UNIT_LABELS[unit]() })),
  ];

  return (
    <div className="mx-auto grid max-w-site gap-6 px-gutter py-8">
      <div className="grid gap-1">
        <h1 className="text-h2 text-heading">{m.inbox_title()}</h1>
        <p className="text-muted-foreground">{m.inbox_lede()}</p>
      </div>

      {/*===== Filters =====*/}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs value={search.kind} onValueChange={(kind) => filter({ kind: kind as InboxKind, unit: undefined })}>
          <TabsList>
            {INBOX_KINDS.map((kind) => (
              <TabsTrigger key={kind} value={kind}>
                {KIND_LABELS[kind]()}
                {counts[kind] > 0 && (
                  <span className="text-caption font-normal opacity-80">
                    {m.inbox_open_count({ count: counts[kind] })}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap gap-2">
          {search.kind === "feedback" && (
            <Select
              items={unitItems}
              value={search.unit ?? ALL_UNITS}
              onValueChange={(next) =>
                filter({ unit: next === null || next === ALL_UNITS ? undefined : (next as FeedbackUnit) })
              }
            >
              <SelectTrigger size="sm" aria-label={m.inbox_unit_label()} className="min-w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {unitItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select
            items={stateItems}
            value={search.state}
            onValueChange={(next) => next && filter({ state: next as InboxState })}
          >
            <SelectTrigger size="sm" aria-label={m.inbox_state_label()} className="min-w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {stateItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {list.total > 0 ? (
        <Messages list={list} search={search} />
      ) : (
        <p className="rounded-lg border border-dashed px-5 py-10 text-center text-muted-foreground">
          {search.state === "open" ? m.inbox_none_open() : m.inbox_none()}
        </p>
      )}
    </div>
  );
}

/*===== List =====*/

/** Who sent it and what about, on one line: the sender and the unit for feedback, the field for a question. */
function about(row: InboxRow): string {
  if (row.kind === "feedback") return `${row.name} · ${UNIT_LABELS[row.unit]()}`;
  return FIELD_OF_STUDY_LABELS[row.fieldOfStudy as FieldOfStudy]?.() ?? row.fieldOfStudy;
}

function Messages({ list, search }: { list: InboxPage; search: Search }) {
  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));

  return (
    <div className="grid gap-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{m.inbox_col_message()}</TableHead>
            <TableHead>{m.inbox_col_sent()}</TableHead>
            <TableHead>{m.inbox_col_state()}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.rows.map((row) => (
            <TableRow key={row.code}>
              <TableCell className="max-w-160 whitespace-normal">
                <Link
                  to="/admin/inbox/$code"
                  params={{ code: row.code }}
                  className="grid gap-1 hover:[&>.excerpt]:underline"
                >
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-muted-foreground">
                    <bdi className="font-bold text-heading">{about(row)}</bdi>
                    {row.kind === "feedback" && <span>{KIND_OPTIONS[row.feedbackKind].label()}</span>}
                  </span>
                  <span dir="auto" className="excerpt line-clamp-2">
                    {row.excerpt}
                  </span>
                </Link>
              </TableCell>
              <TableCell className="align-top">
                <span className="grid gap-1">
                  {formatDate(row.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                  <span dir="ltr" className="text-caption text-muted-foreground tabular-nums">
                    {row.code}
                  </span>
                </span>
              </TableCell>
              <TableCell className="align-top">
                <InboxStateBadge state={row.state} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {/*===== Pages =====*/}
      {pages > 1 && (
        <nav aria-label={m.inbox_pages()} className="flex items-center justify-between gap-4">
          <p className="text-body-sm text-muted-foreground">{m.form_results_page_of({ page: search.page, pages })}</p>
          <div className="flex gap-2">
            {search.page > 1 && (
              <Link
                to="/admin/inbox"
                search={{ ...search, page: search.page - 1 }}
                className={buttonVariants({ variant: "edit-quiet", size: "sm" })}
              >
                {m.form_results_newer()}
              </Link>
            )}
            {search.page < pages && (
              <Link
                to="/admin/inbox"
                search={{ ...search, page: search.page + 1 }}
                className={buttonVariants({ variant: "edit-quiet", size: "sm" })}
              >
                {m.form_results_older()}
              </Link>
            )}
          </div>
        </nav>
      )}
      <p className="text-caption text-muted-foreground">{m.inbox_total_line({ count: list.total })}</p>
    </div>
  );
}
