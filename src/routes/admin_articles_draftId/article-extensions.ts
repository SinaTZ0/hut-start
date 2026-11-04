import type { JSONContent } from "@tiptap/core";
import { ListItem } from "@tiptap/extension-list";
import { StarterKit } from "@tiptap/starter-kit";

import {
  articleBodySchema,
  isAllowedArticleLink,
  type ArticleBlock,
  type ArticleBody,
} from "#/orpc/home-feed/article-body";

/*===== What the Editor Offers =====*/
// Exactly what the article page draws (the plan's rule 2): `article-body.ts` is the list. Anything else, from a toolbar
// that doesn't exist or from a paste, has no place in this schema and drops away, which is what cleans up Word's styling.

export const ARTICLE_EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    link: {
      // A typed address stays text unless it's made a link: the page has no bare-address links to match.
      autolink: false,
      openOnClick: false,
      isAllowedUri: (url) => (url ? isAllowedArticleLink(url) : false),
    },
    // One paragraph per item, below, so an item can't hold a list.
    listItem: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    italic: false,
    strike: false,
    underline: false,
  }),
  ListItem.extend({ content: "paragraph" }),
];

/*===== What Gets Stored =====*/

function isEmptyTextBlock(block: ArticleBlock): boolean {
  return (block.type === "paragraph" || block.type === "heading") && !block.content?.length;
}

/**
 * The editor's document as the working copy holds it: only what the page reads (the schema leaves out what Tiptap adds for
 * itself, like a link's `target`), and no empty lines. The page's blocks have their own spacing, so one would only widen
 * a gap, and the editor keeps one at the end for the caret.
 */
export function storableBody(document: JSONContent): ArticleBody {
  const body = articleBodySchema.parse(document);
  return { type: "doc", content: body.content.filter((block) => !isEmptyTextBlock(block)) };
}
