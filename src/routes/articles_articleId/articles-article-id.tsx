import { ORPCError } from "@orpc/client";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { PencilIcon } from "lucide-react";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { ArticleView } from "#/components/shared/article/article-view";
import { useCanEdit } from "#/components/shared/editable/edit-mode";
import { TextLink } from "#/components/shared/text-link/text-link";
import { absoluteUrl, jsonLd, pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import { WRITTEN_ARTICLE_ID } from "#/orpc/home-feed/constants";
import { m } from "#/paraglide/messages";
import { localizeHref } from "#/paraglide/runtime";

/*===== Query =====*/
const articleQuery = (id: string) => orpc.homeFeed.article.queryOptions({ input: { id } });

/*===== Route =====*/
export const Route = createFileRoute("/_site-layout/articles/$articleId")({
  // Returns the article as well as caching it, for `head`. An unknown ID is the route's not-found page.
  loader: async ({ context, params }) => {
    try {
      return await context.queryClient.ensureQueryData(articleQuery(params.articleId));
    } catch (error) {
      if (error instanceof ORPCError && error.code === "NOT_FOUND") throw notFound();
      throw error;
    }
  },
  head: (args) => {
    const article = args.loaderData;
    if (!article) return pageMeta({ args, title: m.article_not_found_title(), index: false });

    return {
      ...pageMeta({
        args,
        title: article.title,
        description: article.summary ?? undefined,
        image: article.cover ? { url: article.cover.src, alt: article.title } : undefined,
      }),
      scripts: [
        jsonLd({
          "@context": "https://schema.org",
          "@type": "NewsArticle",
          headline: article.title,
          description: article.summary ?? undefined,
          datePublished: article.publishedOn ?? undefined,
          image: article.cover ? [absoluteUrl({ matches: args.matches, path: article.cover.src })] : undefined,
          inLanguage: article.language,
          url: absoluteUrl({ matches: args.matches, path: localizeHref(`/articles/${article.id}`) }),
          publisher: { "@type": "CollegeOrUniversity", name: m.site_name() },
        }),
      ],
    };
  },
  component: ArticlePage,
  pendingComponent: ArticlePending,
  notFoundComponent: ArticleNotFound,
});

/*===== Page =====*/

function ArticlePage() {
  const { articleId } = Route.useParams();
  const { data: article } = useSuspenseQuery(articleQuery(articleId));

  return (
    <>
      <ArticleView article={article} />
      <EditArticleButton pageId={article.id} />
    </>
  );
}

/*===== Edit =====*/

/**
 * The way from a written article to its writing page, for an admin, from `md` up as on the editable pages. Mirrored articles
 * have none: they're changed on the old site. It's an extra for one reader, so it can arrive just after the page does.
 */
function EditArticleButton({ pageId }: { pageId: string }) {
  const canEdit = useCanEdit();
  const { data: draft } = useQuery({
    ...orpc.articleDraft.findForPage.queryOptions({ input: { pageId } }),
    enabled: canEdit && WRITTEN_ARTICLE_ID.test(pageId),
  });
  if (!draft) return null;

  return (
    <Link
      to="/admin/articles/$draftId"
      params={{ draftId: draft.id }}
      className={buttonVariants({
        variant: "edit",
        className: "fixed end-6 bottom-20 z-30 hidden md:inline-flex xl:bottom-6 print:hidden",
      })}
    >
      <PencilIcon data-icon="inline-start" />
      {m.edit_enter()}
    </Link>
  );
}

/*===== States =====*/

/** Shown only when the page takes longer than a second (`pendingMs`), as on a slow connection. */
function ArticlePending() {
  return (
    <div className="grid min-h-art-hero place-items-center">
      <Spinner className="size-8" />
    </div>
  );
}

function ArticleNotFound() {
  return (
    <div className="mx-auto flex max-w-site flex-col items-center gap-4 px-gutter py-section text-center">
      <h1 className="text-h1">{m.article_not_found_title()}</h1>
      <p className="max-w-xl text-muted-foreground">{m.article_not_found_details()}</p>
      <TextLink href="/">{m.article_not_found_back()}</TextLink>
    </div>
  );
}
