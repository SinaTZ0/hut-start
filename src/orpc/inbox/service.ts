import type { Database } from "#/db/client.server";
import { normalizeTrackingCode, TRACKING_CODE_PATTERN } from "#/lib/tracking-code";
import type { FeedbackUnit } from "#/orpc/feedback/constants";
import type { InboxAnswer } from "#/orpc/inbox/answer";
import { INBOX_CODE_LETTERS, INBOX_PAGE_SIZE, type InboxKind, type InboxState } from "#/orpc/inbox/constants";
import type { InboxCounts, InboxMessage, InboxPage, TrackedMessage } from "#/orpc/inbox/contract";
import { toInboxMessage, toInboxRow, toTrackedMessage } from "#/orpc/inbox/mapper";
import {
  countOpen,
  findConsultationByCode,
  findFeedbackByCode,
  handleConsultation,
  handleFeedback,
  listConsultations,
  listFeedback,
  type ConsultationRecord,
  type FeedbackRecord,
} from "#/orpc/inbox/repository";
import { answerSchema } from "#/orpc/inbox/validation";

/*===== Codes =====*/

type Found =
  | { kind: "feedback"; code: string; record: FeedbackRecord }
  | { kind: "consultation"; code: string; record: ConsultationRecord };

/** Which table a code belongs to, from its letter. Nothing for a code that can't be a feedback or consultation one. */
function parseCode(value: string): { kind: InboxKind; code: string } | undefined {
  const code = normalizeTrackingCode(value);
  if (!TRACKING_CODE_PATTERN.test(code)) return undefined;
  const letter = code[4] as string;
  const kind = INBOX_CODE_LETTERS[letter as keyof typeof INBOX_CODE_LETTERS] as InboxKind | undefined;
  return kind && { kind, code };
}

async function find({ db, code: value }: { db: Database; code: string }): Promise<Found | undefined> {
  const parsed = parseCode(value);
  if (!parsed) return undefined;
  const { kind, code } = parsed;
  if (kind === "feedback") {
    const record = await findFeedbackByCode({ db, code });
    return record && { kind, code, record };
  }
  const record = await findConsultationByCode({ db, code });
  return record && { kind, code, record };
}

/*===== Admin: Read =====*/

export function inboxCounts({ db }: { db: Database }): Promise<InboxCounts> {
  return countOpen({ db });
}

/** One page of a kind's messages in a state, newest first. */
export async function listInbox({
  db,
  kind,
  state,
  unit,
  page,
}: {
  db: Database;
  kind: InboxKind;
  state: InboxState;
  unit?: FeedbackUnit;
  page: number;
}): Promise<InboxPage> {
  const window = { db, state, limit: INBOX_PAGE_SIZE, offset: (page - 1) * INBOX_PAGE_SIZE };
  if (kind === "feedback") {
    const { rows, total } = await listFeedback({ ...window, unit });
    return { rows: rows.map((record) => toInboxRow({ kind, record })), total, pageSize: INBOX_PAGE_SIZE };
  }
  const { rows, total } = await listConsultations(window);
  return { rows: rows.map((record) => toInboxRow({ kind, record })), total, pageSize: INBOX_PAGE_SIZE };
}

export async function getInboxMessage({
  db,
  code,
}: {
  db: Database;
  code: string;
}): Promise<{ kind: "found"; message: InboxMessage } | { kind: "not-found" }> {
  const found = await find({ db, code });
  return found ? { kind: "found", message: toInboxMessage(found) } : { kind: "not-found" };
}

/*===== Admin: Answer or Close =====*/

type HandleResult =
  | { kind: "success"; message: InboxMessage }
  | { kind: "invalid"; fields: Record<string, string> }
  | { kind: "not-found" }
  | { kind: "already-handled" };

/** Records the answer or the closing, once: a message already handled stays as it was. */
async function handle({ db, code, answer }: { db: Database; code: string; answer: InboxAnswer | null }) {
  const found = await find({ db, code });
  if (!found) return { kind: "not-found" } as const;
  if (found.record.handledAt) return { kind: "already-handled" } as const;

  const write = { db, code: found.code, answer, now: new Date() };
  const updated: Found | undefined =
    found.kind === "feedback"
      ? await handleFeedback(write).then((record) => record && { kind: "feedback", code: found.code, record })
      : await handleConsultation(write).then((record) => record && { kind: "consultation", code: found.code, record });
  // Found open a moment ago, so another request handled it in between.
  if (!updated) return { kind: "already-handled" } as const;
  return { kind: "success", message: toInboxMessage(updated) } as const;
}

/** Answers an open message. `invalid` with a message on `answer` when it's empty, too long or links where it can't. */
export async function answerInboxMessage({
  db,
  code,
  answer,
}: {
  db: Database;
  code: string;
  answer: unknown;
}): Promise<HandleResult> {
  const parsed = answerSchema.safeParse(answer);
  if (!parsed.success) {
    // The rules are on the whole answer, so their messages have no path of their own: they belong to the field.
    return { kind: "invalid", fields: { answer: parsed.error.issues[0]?.message ?? "" } };
  }
  return handle({ db, code, answer: parsed.data });
}

/** Closes an open message without an answer. */
export function closeInboxMessage({ db, code }: { db: Database; code: string }): Promise<HandleResult> {
  return handle({ db, code, answer: null });
}

/*===== Public =====*/

/** A visitor's own message by its code: its state and the answer, nothing else. */
export async function trackInboxMessage({
  db,
  code,
}: {
  db: Database;
  code: string;
}): Promise<{ kind: "found"; message: TrackedMessage } | { kind: "not-found" }> {
  const found = await find({ db, code });
  return found ? { kind: "found", message: toTrackedMessage(found) } : { kind: "not-found" };
}
