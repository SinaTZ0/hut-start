import { z } from "zod";

import {
  bulletListSchema,
  isAllowedArticleLink,
  orderedListSchema,
  paragraphSchema,
  type ArticleBlock,
  type ArticleInline,
} from "#/orpc/home-feed/article-body";

/*===== Inbox Answer =====*/
// The admin's answer to a feedback message or a consultation question, as Tiptap JSON: paragraphs, bold, links and two
// kinds of list, a part of what an article holds, so `/track` draws it with the article's renderer
// (docs/future-plan/small-cms-tools.md, rule 3). Browser-safe: the contract, the editor and the page use it.

/** About two pages of text: an answer, not an article. */
export const INBOX_ANSWER_MAX_LENGTH = 8000;

const answerBlockSchema = z.discriminatedUnion("type", [paragraphSchema, bulletListSchema, orderedListSchema]);

export const inboxAnswerSchema = z.object({ type: z.literal("doc"), content: z.array(answerBlockSchema) });

export type InboxAnswer = z.infer<typeof inboxAnswerSchema>;

/*===== Reading It =====*/

function inlines(block: ArticleBlock): ArticleInline[] {
  if (block.type === "paragraph") return block.content ?? [];
  if (block.type === "bulletList" || block.type === "orderedList") {
    return block.content.flatMap((item) => item.content.flatMap((paragraph) => paragraph.content ?? []));
  }
  return [];
}

/** The answer's text, without its marks: for its length, and to see whether anything was written. */
export function answerText(answer: InboxAnswer): string {
  return answer.content
    .map((block) =>
      inlines(block)
        .map((node) => (node.type === "text" ? node.text : "\n"))
        .join(""),
    )
    .join("\n")
    .trim();
}

/** Every link's address in the answer, to check each against the allowed kinds. */
export function answerLinks(answer: InboxAnswer): string[] {
  return answer.content.flatMap((block) =>
    inlines(block).flatMap((node) =>
      node.type === "text" ? (node.marks ?? []).flatMap((mark) => (mark.type === "link" ? [mark.attrs.href] : [])) : [],
    ),
  );
}

/** Whether every link in the answer is one an article could have too. */
export function answerLinksAllowed(answer: InboxAnswer): boolean {
  return answerLinks(answer).every(isAllowedArticleLink);
}
