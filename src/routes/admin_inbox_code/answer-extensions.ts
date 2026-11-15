import { ListItem } from "@tiptap/extension-list";
import { StarterKit } from "@tiptap/starter-kit";

import { isAllowedArticleLink } from "#/orpc/home-feed/article-body";

/*===== What the Answer Editor Offers =====*/
// Exactly what an answer may hold (`src/orpc/inbox/answer.ts`): paragraphs, bold, links and two kinds of list. Anything
// else, from a paste, has no place in this schema and drops away.

export const ANSWER_EXTENSIONS = [
  StarterKit.configure({
    heading: false,
    link: {
      // A typed address stays text unless it's made a link, as in the article editor.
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
