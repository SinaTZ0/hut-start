/*===== Inbox Constants =====*/
// Browser-safe values shared by the API, the admin's inbox and `/track`.

/** The public forms the inbox holds, each in its own table: `/feedback` and `/consultation`. */
export const INBOX_KINDS = ["feedback", "consultation"] as const;
export type InboxKind = (typeof INBOX_KINDS)[number];

/**
 * Where a message is: open until the admin answers it or closes it without an answer. Not stored as such: it follows from
 * `handled_at` and `answer` (src/db/schema.ts).
 */
export const INBOX_STATES = ["open", "answered", "closed"] as const;
export type InboxState = (typeof INBOX_STATES)[number];

/** The tracking code's letter for each kind (`src/lib/tracking-code.ts`). */
export const INBOX_CODE_LETTERS = { C: "feedback", M: "consultation" } as const satisfies Record<string, InboxKind>;

export const INBOX_PAGE_SIZE = 25;
