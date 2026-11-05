import { z } from "zod";

import { normalizePersianText } from "#/lib/persian-text";
import { issuesToErrorData } from "#/lib/schema-issues";
import { articleContentSchema, type ArticleContent } from "#/orpc/article-draft/content";
import {
  articleBodySchema,
  isAllowedArticleLink,
  type ArticleBlock,
  type ArticleBody,
  type ArticleInline,
  type ArticleText,
} from "#/orpc/home-feed/article-body";
import { cleanLine, cleanRun, cleanSummary, mapBlockRuns } from "#/orpc/home-feed/article-text";
import { FEED_KINDS } from "#/orpc/home-feed/constants";
import { m } from "#/paraglide/messages";

/*===== What an Article Holds =====*/
/** Every place in the bucket the content points to, in both languages. */
export function usedAssetKeys(content: ArticleContent): Set<string> {
  const keys = new Set<string>();
  if (content.cover) keys.add(content.cover.src);

  for (const { content: blocks } of [content.body, ...(content.en ? [content.en.body] : [])]) {
    for (const block of blocks) {
      if (block.type === "image") keys.add(block.attrs.src);
      if (block.type === "attachment") keys.add(block.attrs.href);
      if (block.type === "gallery") for (const image of block.attrs.images) keys.add(image.src);
    }
  }
  return keys;
}

/*===== Saving =====*/
// Written articles can't hotlink, and links are limited to what the page should open. The editor can't produce anything
// else, so what's refused here came from a forged request, or an undo that brought back a photo a publish has deleted.

function keepAllowedRun(run: ArticleText): ArticleText {
  const marks = run.marks?.filter((mark) => mark.type !== "link" || isAllowedArticleLink(mark.attrs.href));
  const { marks: _marks, ...rest } = run;
  return marks && marks.length > 0 ? { ...rest, marks } : rest;
}

function keepAllowedBlock({ block, assetKeys }: { block: ArticleBlock; assetKeys: Set<string> }): ArticleBlock | null {
  switch (block.type) {
    case "image":
      return assetKeys.has(block.attrs.src) ? block : null;
    case "attachment":
      return assetKeys.has(block.attrs.href) ? block : null;
    case "gallery": {
      const images = block.attrs.images.filter((image) => assetKeys.has(image.src));
      return images.length > 0 ? { type: "gallery", attrs: { images } } : null;
    }
    default:
      return mapBlockRuns({ block, mapRun: keepAllowedRun });
  }
}

function keepAllowedBody({ body, assetKeys }: { body: ArticleBody; assetKeys: Set<string> }): ArticleBody {
  return {
    type: "doc",
    content: body.content.flatMap((block) => keepAllowedBlock({ block, assetKeys }) ?? []),
  };
}

/** The content with what an article can't have dropped: other sites' photos and files, links that aren't allowed. */
export function keepAllowed({
  content,
  assetKeys,
}: {
  content: ArticleContent;
  assetKeys: Set<string>;
}): ArticleContent {
  return {
    ...content,
    body: keepAllowedBody({ body: content.body, assetKeys }),
    cover: content.cover && assetKeys.has(content.cover.src) ? content.cover : null,
    en: content.en && { ...content.en, body: keepAllowedBody({ body: content.en.body, assetKeys }) },
  };
}

/*===== Publishing =====*/
function paragraphHasText(paragraph: { content?: ArticleInline[] }): boolean {
  return (paragraph.content ?? []).some((node) => node.type === "text" && node.text.trim() !== "");
}

function blockHasContent(block: ArticleBlock): boolean {
  switch (block.type) {
    case "paragraph":
    case "heading":
      return paragraphHasText(block);
    case "bulletList":
    case "orderedList":
      return block.content.some((item) => item.content.some(paragraphHasText));
    case "table":
      return block.content.some((row) => row.content.some((cell) => cell.content.some(paragraphHasText)));
    default:
      return true;
  }
}

/** A line with nothing on it. The page's blocks have their own spacing, so an article has none: one would only widen a gap. */
export function isEmptyTextBlock(block: ArticleBlock): boolean {
  return (block.type === "paragraph" || block.type === "heading") && !block.content?.length;
}

function cleanPersianBlock(block: ArticleBlock): ArticleBlock {
  switch (block.type) {
    case "image":
      return { ...block, attrs: { ...block.attrs, alt: normalizePersianText(block.attrs.alt) } };
    case "gallery":
      return {
        ...block,
        attrs: {
          images: block.attrs.images.map((image) => ({ ...image, alt: normalizePersianText(image.alt) })),
        },
      };
    case "attachment":
      return { ...block, attrs: { ...block.attrs, label: cleanLine(block.attrs.label) } };
    default:
      return mapBlockRuns({ block, mapRun: cleanRun });
  }
}

/** The Persian body as it goes out: cleaned like imported text. A line of only invisible characters is left with nothing. */
function cleanPersianBody(body: ArticleBody): ArticleBody {
  return { type: "doc", content: body.content.map(cleanPersianBlock).filter((block) => !isEmptyTextBlock(block)) };
}

// English text only loses its outer spaces.
const publishableEnglishSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: () => m.article_draft_error_en_title() }),
  summary: z
    .string()
    .trim()
    .min(1, { error: () => m.article_draft_error_en_summary() }),
  body: articleBodySchema.refine((body) => body.content.some(blockHasContent), {
    error: () => m.article_draft_error_en_body(),
  }),
});

/** Whether an English version has all it needs to go out, which its tab says as it's written. */
export function isEnglishWhole(en: NonNullable<ArticleContent["en"]>): boolean {
  return publishableEnglishSchema.safeParse(en).success;
}

// The Persian text is checked after cleaning, so a title of only invisible characters counts as none.
const publishableSchema = articleContentSchema.extend({
  kind: z.enum(FEED_KINDS, { error: () => m.article_draft_error_kind() }),
  title: z
    .string()
    .overwrite(cleanLine)
    .min(1, { error: () => m.article_draft_error_title() }),
  summary: z
    .string()
    .overwrite(cleanSummary)
    .min(1, { error: () => m.article_draft_error_summary() }),
  body: articleBodySchema.transform(cleanPersianBody),
  source: z.string().overwrite(cleanLine),
  en: publishableEnglishSchema.nullable(),
});

export type PublishableContent = z.output<typeof publishableSchema>;

/**
 * The content as it goes on the site, or everything still missing as field messages. Browser-safe, so the publish button's
 * checklist can ask the same question.
 */
export function parsePublishable(
  content: ArticleContent,
): { ok: true; content: PublishableContent } | { ok: false; fields: Record<string, string> } {
  const parsed = publishableSchema.safeParse(content);
  const fields = parsed.success ? {} : issuesToErrorData(parsed.error.issues).fields;

  // Checked apart from the schema, so they're listed along with whatever else is missing.
  if (content.kind === "notice" && !content.category) fields.category = m.article_draft_error_category();
  if (content.kind === "occasion" && !content.cover) fields.cover = m.article_draft_error_cover();

  if (!parsed.success || Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, content: parsed.data };
}
