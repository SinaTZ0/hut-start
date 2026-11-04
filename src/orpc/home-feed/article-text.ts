import { normalizePersianText, persianDigits } from "#/lib/persian-text";
import type { ArticleBlock, ArticleInline, ArticleParagraph, ArticleText } from "#/orpc/home-feed/article-body";

/*===== Article Text =====*/
// How an article's Persian text is cleaned, whether the crawler read it or the admin wrote it, so both read the same on
// the page. Not for English text: Persian digits and letters would be wrong there.

/** A title, source or file's label. */
export function cleanLine(value: string): string {
  return persianDigits(normalizePersianText(value));
}

// Posts copied from the university's channel scatter emoji through the text (✅ 🔴 ❇️); in a card's two lines of lead
// they're noise, and some draw as an empty box in the site's font.
const PICTOGRAPHS = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;

/** A lead paragraph. */
export function cleanSummary(value: string): string {
  return cleanLine(value.replace(PICTOGRAPHS, "").replace(/\s{2,}/g, " "));
}

/*===== Body =====*/
/** A text run normalized like the rest of the page, keeping the spaces at its ends that part it from its neighbours. */
export function cleanRun(node: ArticleText): ArticleText | null {
  const { marks } = node;
  // A link's own text is often its address, whose digits stay as typed.
  const linked = marks?.some((mark) => mark.type === "link") ?? false;
  const inner = normalizePersianText(node.text);
  const text = `${/^\s/.test(node.text) ? " " : ""}${linked ? inner : persianDigits(inner)}${/\s$/.test(node.text) && inner ? " " : ""}`;
  if (!text) return null;
  return { type: "text", text, ...(marks && marks.length > 0 ? { marks } : {}) };
}

/** What becomes of one text run; null drops it. */
type MapRun = (run: ArticleText) => ArticleText | null;

function mapInline({ nodes, mapRun }: { nodes: ArticleInline[] | undefined; mapRun: MapRun }): ArticleInline[] {
  return (nodes ?? []).flatMap((node): ArticleInline[] => {
    if (node.type !== "text") return [node];
    const run = mapRun(node);
    return run ? [run] : [];
  });
}

function mapParagraph({ paragraph, mapRun }: { paragraph: ArticleParagraph; mapRun: MapRun }): ArticleParagraph {
  return { type: "paragraph", content: mapInline({ nodes: paragraph.content, mapRun }) };
}

/** The block with `mapRun` applied to every text run in it. Photos and files have none, and come back as they are. */
export function mapBlockRuns({ block, mapRun }: { block: ArticleBlock; mapRun: MapRun }): ArticleBlock {
  switch (block.type) {
    case "paragraph":
      return mapParagraph({ paragraph: block, mapRun });
    case "heading":
      return { ...block, content: mapInline({ nodes: block.content, mapRun }) };
    case "bulletList":
    case "orderedList":
      return {
        ...block,
        content: block.content.map((item) => ({
          ...item,
          content: item.content.map((paragraph) => mapParagraph({ paragraph, mapRun })),
        })),
      };
    case "table":
      return {
        ...block,
        content: block.content.map((row) => ({
          ...row,
          content: row.content.map((cell) => ({
            ...cell,
            content: cell.content.map((paragraph) => mapParagraph({ paragraph, mapRun })),
          })),
        })),
      };
    default:
      return block;
  }
}
