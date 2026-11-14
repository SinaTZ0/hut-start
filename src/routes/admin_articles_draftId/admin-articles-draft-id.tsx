import { ORPCError } from "@orpc/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import { pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { ArticleWriter } from "./components/article-writer";
import { generalImagesQuery } from "./components/general-pictures";

/*===== Query =====*/
const draftQuery = (id: string) => orpc.articleDraft.get.queryOptions({ input: { id } });

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/articles/$draftId")({
  // Always fetched, never from the cache: the page starts from what it reads here and saves on top of it, so starting from
  // an old copy would only end in being told another tab has moved on. An address that can't be a draft is not found too.
  loader: async ({ context, params }) => {
    try {
      await Promise.all([
        context.queryClient.fetchQuery({ ...draftQuery(params.draftId), staleTime: 0 }),
        // The cover field shows the general pictures; a cached list is fine, they change rarely.
        context.queryClient.ensureQueryData(generalImagesQuery()),
      ]);
    } catch (error) {
      if (error instanceof ORPCError && ["NOT_FOUND", "BAD_REQUEST", "INVALID_INPUT"].includes(error.code))
        throw notFound();
      throw error;
    }
  },
  head: (args) => pageMeta({ args, title: m.article_editor_page_title(), index: false }),
  component: WritingPage,
  notFoundComponent: DraftNotFound,
});

/*===== Page =====*/

function WritingPage() {
  const { draftId } = Route.useParams();
  const { data: draft } = useSuspenseQuery(draftQuery(draftId));

  return <ArticleWriter key={draft.id} draft={draft} />;
}

/*===== States =====*/

function DraftNotFound() {
  return (
    <div className="grid min-h-svh place-content-center justify-items-center gap-4 p-8 text-center">
      <h1 className="text-h3 text-heading">{m.article_editor_gone()}</h1>
      <Link to="/admin/articles" className={buttonVariants({ variant: "edit" })}>
        {m.article_admin_title()}
      </Link>
    </div>
  );
}
