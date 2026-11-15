import { and, count, desc, eq, isNotNull, isNull, type SQL } from "drizzle-orm";

import type { Database } from "#/db/client.server";
import { consultationRequest, feedbackMessage } from "#/db/schema";
import type { FeedbackUnit } from "#/orpc/feedback/constants";
import type { InboxAnswer } from "#/orpc/inbox/answer";
import type { InboxState } from "#/orpc/inbox/constants";

/*===== Types =====*/
export type FeedbackRecord = typeof feedbackMessage.$inferSelect;
export type ConsultationRecord = typeof consultationRequest.$inferSelect;

type Table = typeof feedbackMessage | typeof consultationRequest;

/*===== Filters =====*/

/** The rows in a state: see `INBOX_STATES`. */
function inState(table: Table, state: InboxState): SQL | undefined {
  if (state === "open") return isNull(table.handledAt);
  if (state === "answered") return isNotNull(table.answer);
  return and(isNotNull(table.handledAt), isNull(table.answer));
}

/*===== Reads =====*/

/** Open messages of each kind. */
export async function countOpen({ db }: { db: Database }): Promise<{ feedback: number; consultation: number }> {
  const [[feedback], [consultation]] = await Promise.all([
    db.select({ count: count() }).from(feedbackMessage).where(isNull(feedbackMessage.handledAt)),
    db.select({ count: count() }).from(consultationRequest).where(isNull(consultationRequest.handledAt)),
  ]);
  return { feedback: feedback?.count ?? 0, consultation: consultation?.count ?? 0 };
}

type PageInput = { db: Database; state: InboxState; limit: number; offset: number };

/** A page of feedback in a state, newest first, and how many there are in all. */
export async function listFeedback({
  db,
  state,
  unit,
  limit,
  offset,
}: PageInput & { unit?: FeedbackUnit }): Promise<{ rows: FeedbackRecord[]; total: number }> {
  const where = and(inState(feedbackMessage, state), unit ? eq(feedbackMessage.unit, unit) : undefined);
  const [rows, [total]] = await Promise.all([
    db.select().from(feedbackMessage).where(where).orderBy(desc(feedbackMessage.createdAt)).limit(limit).offset(offset),
    db.select({ count: count() }).from(feedbackMessage).where(where),
  ]);
  return { rows, total: total?.count ?? 0 };
}

/** A page of consultation questions in a state, newest first, and how many there are in all. */
export async function listConsultations({
  db,
  state,
  limit,
  offset,
}: PageInput): Promise<{ rows: ConsultationRecord[]; total: number }> {
  const where = inState(consultationRequest, state);
  const [rows, [total]] = await Promise.all([
    db
      .select()
      .from(consultationRequest)
      .where(where)
      .orderBy(desc(consultationRequest.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(consultationRequest).where(where),
  ]);
  return { rows, total: total?.count ?? 0 };
}

export async function findFeedbackByCode({ db, code }: { db: Database; code: string }) {
  const [row] = await db.select().from(feedbackMessage).where(eq(feedbackMessage.trackingCode, code));
  return row;
}

export async function findConsultationByCode({ db, code }: { db: Database; code: string }) {
  const [row] = await db.select().from(consultationRequest).where(eq(consultationRequest.trackingCode, code));
  return row;
}

/*===== Writes =====*/

type HandleInput = { db: Database; code: string; answer: InboxAnswer | null; now: Date };

/**
 * Answers or closes a message that is still open. Returns nothing when there's no open message with that code, so a
 * second tab can't overwrite what the first sent.
 */
export async function handleFeedback({ db, code, answer, now }: HandleInput): Promise<FeedbackRecord | undefined> {
  const [row] = await db
    .update(feedbackMessage)
    .set({ answer, handledAt: now })
    .where(and(eq(feedbackMessage.trackingCode, code), isNull(feedbackMessage.handledAt)))
    .returning();
  return row;
}

/** `handleFeedback` for a consultation question. */
export async function handleConsultation({
  db,
  code,
  answer,
  now,
}: HandleInput): Promise<ConsultationRecord | undefined> {
  const [row] = await db
    .update(consultationRequest)
    .set({ answer, handledAt: now })
    .where(and(eq(consultationRequest.trackingCode, code), isNull(consultationRequest.handledAt)))
    .returning();
  return row;
}
