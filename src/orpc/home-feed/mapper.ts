import { localize, localizeOptional } from "#/lib/localized-text";
import { objectUrl } from "#/lib/storage.server";
import type { ArticleBody } from "#/orpc/home-feed/article-body";
import { FEED_CATEGORIES, FEED_KINDS } from "#/orpc/home-feed/constants";
import type { Article, FeedItem } from "#/orpc/home-feed/contract";
import type { FeedArticleRecord, PlacedArticle } from "#/orpc/home-feed/repository";
import { getLocale } from "#/paraglide/runtime";

/*===== Allowed Values =====*/
/**
 * Narrows a stored plain-text value to its allowed set.
 *
 * @throws When the value isn't allowed. Only the sync writes these columns, so this means corrupted data that should
 * surface instead of rendering a guess.
 */
function oneOf<const T extends readonly string[]>({ allowed, value }: { allowed: T; value: string }) {
  if (!allowed.includes(value)) throw new Error(`Unknown home feed value: ${value}`);
  return value as T[number];
}

/*===== Photos and Files =====*/
/**
 * Where a browser gets a photo or file an article holds. A mirrored article holds the old site's full address, and a
 * written one a place in our bucket.
 */
function articleFileUrl(value: string): string {
  return URL.canParse(value) ? value : objectUrl(value);
}

/** The size a card needs of a written article's photo, whose cover holds the `full` one. A mirrored one has just the one. */
export function cardPhotoUrl(value: string): string {
  return articleFileUrl(URL.canParse(value) ? value : value.replace(/\/full\.webp$/, "/md.webp"));
}

/** The body with its photos' and files' places in the bucket turned into addresses. */
export function bodyWithFileUrls(body: ArticleBody): ArticleBody {
  return {
    ...body,
    content: body.content.map((block) => {
      switch (block.type) {
        case "image":
          return { ...block, attrs: { ...block.attrs, src: articleFileUrl(block.attrs.src) } };
        case "gallery": {
          const images = block.attrs.images.map((image) => ({ ...image, src: articleFileUrl(image.src) }));
          return { ...block, attrs: { images } };
        }
        case "attachment":
          return { ...block, attrs: { ...block.attrs, href: articleFileUrl(block.attrs.href) } };
        default:
          return block;
      }
    }),
  };
}

/*===== Item =====*/
const SUMMARY_MAX_LENGTH = 300;

/** A lead paragraph short enough for a card, cut at a word and marked with an ellipsis. */
function shortSummary(value: string | null): string | null {
  if (!value || value.length <= SUMMARY_MAX_LENGTH) return value;
  const cut = value.slice(0, SUMMARY_MAX_LENGTH);
  return `${cut.slice(0, cut.lastIndexOf(" ")).trimEnd()}…`;
}

/**
 * The article's address here, when it has a page: a written one has it from the start, and a mirrored one once its old
 * page has been read and named its ID.
 */
function pageAddress(article: FeedArticleRecord): string | null {
  if (article.body === null || article.kind === null) return null;
  return article.pageId ?? article.sourceAssetId;
}

/**
 * The article's page here, or the old site's until its page has been read.
 *
 * @throws When it has neither, which a row the crawler or the editor wrote can't be.
 */
function articleHref(article: FeedArticleRecord): string {
  const address = pageAddress(article);
  if (address) return `/articles/${address}`;
  if (article.url) return article.url;
  throw new Error(`Article ${article.id} has no page`);
}

/** An article as a card shows it, in the request's locale, filed under `kind` and `category`. */
export function toItem({ article, kind, category }: { article: FeedArticleRecord; kind: string; category: string }) {
  return {
    id: article.id,
    kind: oneOf({ allowed: FEED_KINDS, value: kind }),
    category: oneOf({ allowed: FEED_CATEGORIES, value: category }),
    title: localize(article.title),
    summary: shortSummary(localizeOptional(article.summary)),
    publishedOn: article.publishedOn,
    url: articleHref(article),
    imageUrl: article.imageUrl && cardPhotoUrl(article.imageUrl),
  } satisfies FeedItem;
}

/** A stored article under its own kind and category, as a list shows it (an office's notices, the archive). */
export function toListedItem(article: FeedArticleRecord & { kind: string; category: string }): FeedItem {
  return toItem({ article, kind: article.kind, category: article.category });
}

/** A placed article as its block's card shows it. */
export function toFeedItem({ placement, article }: PlacedArticle): FeedItem {
  return toItem({ article, kind: placement.kind, category: placement.category });
}

/*===== Article =====*/
// The old site's document library names a file by a UUID in its path, whatever size the URL asks for.
const DOCUMENT_UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;

/** Whether the body shows the cover photo itself: the old site often repeats it as the body's first photo. */
function coverInBody(article: FeedArticleRecord): boolean {
  const id = article.imageUrl ? DOCUMENT_UUID.exec(article.imageUrl)?.[0] : undefined;
  if (!id) return false;
  return (article.body?.content ?? []).some((block) => block.type === "image" && block.attrs.src.includes(id));
}

/**
 * An article with a page, in the request's locale, and the articles shown under it.
 *
 * @throws When the article has no page (`pageAddress`); the service only asks for those.
 */
export function toArticle({ article, related }: { article: FeedArticleRecord; related: FeedArticleRecord[] }): Article {
  const address = pageAddress(article);
  if (!address || !article.body || !article.kind || !article.category) {
    throw new Error(`Article ${article.id} has no page`);
  }
  const kind = oneOf({ allowed: FEED_KINDS, value: article.kind });
  const category = oneOf({ allowed: FEED_CATEGORIES, value: article.category });
  // A whole version or none, so unlike a card's `localize` this never takes one field from each.
  const english = getLocale() === "en" ? article.bodyEn : null;

  return {
    id: address,
    kind,
    category,
    language: english ? "en" : "fa",
    title: english ? (article.title.en ?? "") : article.title.fa,
    summary: (english ? article.summary?.en : article.summary?.fa) ?? null,
    publishedOn: article.publishedOn,
    cover:
      article.imageUrl && !coverInBody(article)
        ? { src: articleFileUrl(article.imageUrl), width: article.imageWidth, height: article.imageHeight }
        : null,
    body: bodyWithFileUrls(english ?? article.body),
    source: article.source,
    related: related.map((other) => toItem({ article: other, kind, category })),
  };
}
