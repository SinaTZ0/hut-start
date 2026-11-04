import type { Article } from "#/orpc/home-feed/contract";
import { ArticleBody } from "./article-body";
import { ArticleHeader } from "./article-header";
import { PhotoViewerProvider } from "./photo-viewer";
import { RelatedArticles } from "./related-articles";

/*===== Article View =====*/

/**
 * One article as a visitor reads it (a story, notice, achievement or event): its header, the body in one reading column,
 * and three more of its kind. Every photo on the page opens in one viewer. The editor's preview draws this too, so what an
 * admin checks is what goes out.
 */
export function ArticleView({ article }: { article: Article }) {
  return (
    <PhotoViewerProvider article={article}>
      <div className="mx-auto max-w-site px-gutter pt-8 pb-section md:pt-10">
        <article aria-labelledby="article-title" className="mx-auto grid max-w-190 gap-5 sm:gap-6">
          <ArticleHeader article={article} />
          <ArticleBody article={article} />
        </article>
        {article.related.length > 0 && <RelatedArticles items={article.related} />}
      </div>
    </PhotoViewerProvider>
  );
}
