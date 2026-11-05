import { ORPCError } from "@orpc/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";

import { Button } from "#/components/primitive/button/button";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { ArticleView } from "#/components/shared/article/article-view";
import { pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== Query =====*/
const previewQuery = (id: string) => orpc.articleDraft.preview.queryOptions({ input: { id } });

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/articles/$draftId/preview")({
  // Always fetched, never from the cache: a preview shows what's saved at this moment.
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.fetchQuery({ ...previewQuery(params.draftId), staleTime: 0 });
    } catch (error) {
      if (error instanceof ORPCError && ["NOT_FOUND", "BAD_REQUEST", "INVALID_INPUT"].includes(error.code))
        throw notFound();
      throw error;
    }
  },
  head: (args) => pageMeta({ args, title: m.article_preview_page_title(), index: false }),
  component: PreviewPage,
  notFoundComponent: PreviewNotFound,
});

/*===== Page =====*/

const BAND = {
  nothing: m.article_preview_visitors_nothing,
  older: m.article_preview_visitors_older,
  this: m.article_preview_visitors_this,
};

/** The article page itself, drawn from the working copy (the plan's rule 5), under a band saying that's what it is. */
function PreviewPage() {
  const { draftId } = Route.useParams();
  const navigate = useNavigate();
  const { data: preview } = useSuspenseQuery(previewQuery(draftId));

  const close = () => {
    window.close();
    // A browser only lets a page close a tab a script opened. Reached any other way, this goes back to the writing page.
    if (!window.closed) void navigate({ to: "/admin/articles/$draftId", params: { draftId } });
  };

  return (
    <>
      <div className="sticky top-0 z-30 flex min-h-12 items-center justify-center gap-4 bg-edit px-4 py-1.5 text-body-sm font-bold text-edit-foreground print:hidden">
        {BAND[preview.visitorsSee]()}
        <Button variant="edit-on-band" size="xs" onClick={close}>
          {m.article_preview_close()}
        </Button>
      </div>

      {preview.article ? (
        <ArticleView article={preview.article} />
      ) : (
        <p className="p-section text-center text-muted-foreground">{m.article_preview_needs_kind()}</p>
      )}
    </>
  );
}

/*===== States =====*/

function PreviewNotFound() {
  return (
    <div className="grid min-h-svh place-content-center justify-items-center gap-4 p-8 text-center">
      <h1 className="text-h3 text-heading">{m.article_editor_gone()}</h1>
      <Link to="/admin/articles" className={buttonVariants({ variant: "edit" })}>
        {m.article_admin_title()}
      </Link>
    </div>
  );
}
