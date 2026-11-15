import {
  answerLinksAllowed,
  answerText,
  INBOX_ANSWER_MAX_LENGTH,
  inboxAnswerSchema,
  type InboxAnswer,
} from "#/orpc/inbox/answer";
import { m } from "#/paraglide/messages";

/*===== Answer =====*/
// Domain rules for the admin's answer. The contract has checked its shape; these check what's in it. Messages surface as
// field errors on `answer`, so each is a function zod calls in the request's locale.

/** A paragraph with nothing in it, of which the editor keeps one at the end for the caret. */
function isEmptyParagraph(block: InboxAnswer["content"][number]): boolean {
  return block.type === "paragraph" && !block.content?.length;
}

export const answerSchema = inboxAnswerSchema
  .transform((answer): InboxAnswer => ({ type: "doc", content: answer.content.filter((b) => !isEmptyParagraph(b)) }))
  .refine((answer) => answerText(answer).length > 0, { error: () => m.inbox_error_answer_empty() })
  .refine((answer) => answerText(answer).length <= INBOX_ANSWER_MAX_LENGTH, {
    error: () => m.inbox_error_answer_too_long({ max: INBOX_ANSWER_MAX_LENGTH }),
  })
  .refine(answerLinksAllowed, { error: () => m.inbox_error_answer_link() });
