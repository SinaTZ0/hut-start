import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRightIcon, ClipboardListIcon, GalleryHorizontalIcon, PlusIcon } from "lucide-react";

import { Button } from "#/components/primitive/button/button";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/primitive/table/table";
import { toast } from "#/components/primitive/toast/toast";
import { ArticleStateBadge } from "#/components/shared/article-state/article-state";
import { describeApiFailure } from "#/lib/api-error";
import { formatIranClock, formatIranDate, IRAN_ZONE } from "#/lib/iran-time";
import { formatDate, isoToDate } from "#/lib/locale";
import { pageMeta } from "#/lib/seo";
import { KIND_LABELS } from "#/lib/university/feed";
import type { ArticleDraftRow } from "#/orpc/article-draft/contract";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/articles")({
  loader: ({ context }) => context.queryClient.ensureQueryData(orpc.articleDraft.list.queryOptions()),
  head: (args) => pageMeta({ args, title: m.article_admin_title(), index: false }),
  component: ArticlesPage,
});

/*===== Dates =====*/
const DAY_FORMAT = { day: "numeric", month: "long", year: "numeric", timeZone: IRAN_ZONE } as const;

/** The date that says most about the article: when it goes live, when it went live, or when it was last worked on. */
function rowDate({ state, publishAt, publishedOn, updatedAt }: ArticleDraftRow): string {
  if (state === "scheduled" && publishAt) {
    return m.article_admin_date_goes_live({ date: formatIranDate(publishAt), time: formatIranClock(publishAt) });
  }
  if (publishedOn) return m.article_admin_date_live({ date: formatDate(isoToDate(publishedOn), DAY_FORMAT) });
  return m.article_admin_date_edited({ date: formatDate(updatedAt, DAY_FORMAT) });
}

/*===== Page =====*/

/** Every written article, newest first. Mirrored articles aren't here: they're changed on the old site. */
function ArticlesPage() {
  const { data: drafts } = useSuspenseQuery(orpc.articleDraft.list.queryOptions());

  return (
    <div className="mx-auto grid max-w-site gap-6 px-gutter py-8">
      <Link to="/" className={buttonVariants({ variant: "ghost", size: "sm", className: "w-fit" })}>
        <ArrowRightIcon data-icon="inline-start" className="ltr:rotate-180" />
        {m.article_admin_back_to_site()}
      </Link>

      <div className="flex items-center justify-between gap-4">
        <h1 className="text-h2 text-heading">{m.article_admin_title()}</h1>
        <div className="flex items-center gap-2.5">
          <Link to="/admin/hero" className={buttonVariants({ variant: "edit-outline" })}>
            <GalleryHorizontalIcon data-icon="inline-start" />
            {m.nav_admin_hero()}
          </Link>
          <Link to="/admin/forms" className={buttonVariants({ variant: "edit-outline" })}>
            <ClipboardListIcon data-icon="inline-start" />
            {m.nav_admin_forms()}
          </Link>
          <NewArticleButton />
        </div>
      </div>

      {drafts.length > 0 ? <ArticlesTable drafts={drafts} /> : <NoArticles />}
    </div>
  );
}

/*===== New Article =====*/

/** Starts an article right away, so the writing page has something to save to from the first letter. */
function NewArticleButton() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const create = useMutation(
    orpc.articleDraft.create.mutationOptions({
      onSuccess: async (draft) => {
        await queryClient.invalidateQueries({ queryKey: orpc.articleDraft.list.key() });
        await navigate({ to: "/admin/articles/$draftId", params: { draftId: draft.id } });
      },
      onError: (error) => {
        const { message } = describeApiFailure({ error, fallback: m.article_admin_new_failed() });
        toast.add({ title: message ?? m.article_admin_new_failed(), type: "error" });
      },
    }),
  );

  return (
    <Button variant="edit" disabled={create.isPending} onClick={() => create.mutate()}>
      <PlusIcon data-icon="inline-start" />
      {m.article_admin_new()}
    </Button>
  );
}

/*===== List =====*/

function ArticlesTable({ drafts }: { drafts: ArticleDraftRow[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{m.article_admin_col_title()}</TableHead>
          <TableHead>{m.article_admin_col_kind()}</TableHead>
          <TableHead>{m.article_admin_col_state()}</TableHead>
          <TableHead>{m.article_admin_col_date()}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {drafts.map((draft) => (
          <TableRow key={draft.id}>
            <TableCell>
              <Link
                to="/admin/articles/$draftId"
                params={{ draftId: draft.id }}
                dir="auto"
                className="block max-w-120 truncate font-bold text-heading hover:underline"
              >
                {draft.title || m.article_admin_untitled()}
              </Link>
            </TableCell>
            <TableCell>{draft.kind ? KIND_LABELS[draft.kind].one() : null}</TableCell>
            <TableCell>
              <ArticleStateBadge state={draft.state} />
            </TableCell>
            <TableCell>
              {draft.publishMissedAt ? (
                <span className="font-medium text-warning">
                  {m.article_admin_date_missed({ date: formatIranDate(draft.publishMissedAt) })}
                </span>
              ) : (
                rowDate(draft)
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function NoArticles() {
  return (
    <div className="grid justify-items-center gap-1 rounded-lg border border-dashed border-edit-edge p-12 text-center">
      <h2 className="text-h4 text-heading">{m.article_admin_empty_title()}</h2>
      <p className="text-muted-foreground">{m.article_admin_empty_body()}</p>
    </div>
  );
}
