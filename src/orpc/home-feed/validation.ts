import { z } from "zod";

import { normalizePersianText, persianDigits, persianText } from "#/lib/persian-text";
import { ARTICLE_LINK_PROTOCOLS } from "#/orpc/home-feed/article-body";
import type { ArticleBlock, ArticleBody, ArticleText } from "#/orpc/home-feed/article-body";
import { cleanLine, cleanRun, cleanSummary, mapBlockRuns } from "#/orpc/home-feed/article-text";
import { SOURCE_ORIGIN } from "#/orpc/home-feed/constants";
import type { RawArticle, RawItem } from "#/orpc/home-feed/parse.server";

/*===== Old Site URLs =====*/
// Only links and images on the old site itself are kept, so a compromised or mistyped block can't point the home page
// anywhere else. The messages are diagnostics for the sync's log; no visitor sees them.

const SOURCE_HOSTS = new Set(["hut.ac.ir", "www.hut.ac.ir"]);

/** The theme's stand-in for an item without a photo. Its size arrives glued to the path: `placeholder.jpg&width=350`. */
const PLACEHOLDER_IMAGE = /\/images\/placeholder\.[a-z]+(&|$)/;

/** `value` as an absolute https URL on the old site, or null. Plain http is upgraded: the old site redirects it. */
function sourceUrl(value: string): URL | null {
  let url: URL;
  try {
    url = new URL(value, SOURCE_ORIGIN);
  } catch {
    return null;
  }
  if (!SOURCE_HOSTS.has(url.hostname) || (url.protocol !== "https:" && url.protocol !== "http:")) return null;
  url.protocol = "https:";
  url.hash = "";
  return url;
}

/**
 * An article's address without `?redirect=` or `?p_l_back_url=` (the archive listings' back link), which only say which
 * page linked to it. Identifies it across runs and across the homepage and the listings.
 */
const articleUrlSchema = z.string().transform((value, context) => {
  const url = sourceUrl(value);
  if (!url) {
    context.addIssue({ code: "custom", message: `Not an old-site link: ${value}` });
    return z.NEVER;
  }
  url.searchParams.delete("redirect");
  url.searchParams.delete("p_l_back_url");
  return url.href;
});

/**
 * A photo at full size (the homepage asks for `width=350` thumbnails, the archive listings for `imagePreview=1`), or
 * null for none or the placeholder.
 */
const imageUrlSchema = z
  .string()
  .nullable()
  .transform((value) => {
    const url = value ? sourceUrl(value) : null;
    if (!url || PLACEHOLDER_IMAGE.test(url.pathname)) return null;
    url.searchParams.delete("width");
    url.searchParams.delete("imagePreview");
    return url.href;
  });

/*===== Text =====*/
const CUT_SHORT = /(\.{3}|…)$/;

/** Whether the old homepage cut the title short; the full one is on the article's page. */
export function isCutShort(title: string): boolean {
  return CUT_SHORT.test(title);
}

const titleSchema = persianText()
  .min(1)
  // One ellipsis character in place of three dots, in case the title stays cut short.
  .overwrite((value) => persianDigits(value.replace(/\.{3}$/, "…")));

// Stored whole: the article page shows it as the lead, and cards cut it short (`mapper.ts`).
const summarySchema = z
  .string()
  .nullable()
  .transform((value) => (value ? cleanSummary(value) || null : null));

/*===== Items =====*/
const itemSchema = z.object({
  href: articleUrlSchema,
  title: titleSchema,
  summary: summarySchema,
  publishedOn: z.iso.date().nullable(),
  image: imageUrlSchema,
  sourceAssetId: z.string().regex(/^\d+$/).nullable().catch(null),
});

export type FeedItemInput = {
  url: string;
  title: string;
  cutShort: boolean;
  summary: string | null;
  publishedOn: string | null;
  imageUrl: string | null;
  sourceAssetId: string | null;
};

/** A homepage item checked and normalized for storing, or the reason it can't be. */
export function parseFeedItem(raw: RawItem): { ok: true; item: FeedItemInput } | { ok: false; reason: string } {
  const result = itemSchema.safeParse(raw);
  if (!result.success) return { ok: false, reason: z.prettifyError(result.error) };

  const { href, title, image, ...rest } = result.data;
  return { ok: true, item: { ...rest, url: href, title, cutShort: isCutShort(title), imageUrl: image } };
}

/*===== Article Body =====*/
// The body keeps the editors' emoji: in running text they're the channel's tone, not noise. Photos and files must be
// on the old site, like the cards' (they're hotlinked); links in the text may go anywhere on the web, but only there.

/** A text run cleaned, keeping only the links with an address that stands on its own. */
function cleanImportedRun(node: ArticleText): ArticleText | null {
  const marks = node.marks?.filter((mark) => {
    if (mark.type !== "link") return true;
    try {
      return ARTICLE_LINK_PROTOCOLS.has(new URL(mark.attrs.href).protocol);
    } catch {
      return false;
    }
  });
  return cleanRun({ ...node, marks });
}

/** A photo or file on the old site, as a full-size https URL; null for anything else. */
function sourceFile(value: string): string | null {
  const url = sourceUrl(value);
  if (!url || PLACEHOLDER_IMAGE.test(url.pathname)) return null;
  url.searchParams.delete("width");
  return url.href;
}

function cleanBlock(block: ArticleBlock): ArticleBlock | null {
  switch (block.type) {
    case "image": {
      const src = sourceFile(block.attrs.src);
      return src ? { ...block, attrs: { ...block.attrs, src, alt: normalizePersianText(block.attrs.alt) } } : null;
    }
    case "gallery": {
      const images = block.attrs.images.flatMap((image) => {
        const src = sourceFile(image.src);
        return src ? [{ src, alt: normalizePersianText(image.alt) }] : [];
      });
      return images.length > 0 ? { type: "gallery", attrs: { images } } : null;
    }
    case "attachment": {
      const href = sourceUrl(block.attrs.href)?.href;
      const label = cleanLine(block.attrs.label);
      return href ? { ...block, attrs: { ...block.attrs, href, label } } : null;
    }
    default:
      return mapBlockRuns({ block, mapRun: cleanImportedRun });
  }
}

/** The body with its text normalized and anything pointing off the old site (photos, files) or nowhere left out. */
function cleanBody(blocks: ArticleBlock[]): ArticleBody {
  return { type: "doc", content: blocks.map(cleanBlock).filter((block) => block !== null) };
}

/*===== Article Page =====*/
const articleSchema = itemSchema.omit({ href: true }).extend({
  source: z
    .string()
    .nullable()
    .transform((value) => (value ? cleanLine(value) || null : null)),
});

export type FeedArticleInput = Omit<FeedItemInput, "url" | "cutShort"> & { body: ArticleBody; source: string | null };

/** An article page's fields, checked and normalized, or null when the page doesn't have them. */
export function parseFeedArticle(raw: RawArticle): FeedArticleInput | null {
  const { body, ...fields } = raw;
  const result = articleSchema.safeParse(fields);
  if (!result.success) return null;

  const { image, ...rest } = result.data;
  return { ...rest, imageUrl: image, body: cleanBody(body) };
}
