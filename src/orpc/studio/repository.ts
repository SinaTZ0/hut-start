import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lt, ne, sql } from "drizzle-orm";

import type { Database } from "#/db/client.server";
import { studioAttachment, studioChat, studioEvent, studioPageCopy, type StudioCode } from "#/db/schema";
import type { BoxEvent } from "#/orpc/studio/contract";

/*===== Types =====*/
export type StudioChatRecord = typeof studioChat.$inferSelect;

/** An event as it's stored: a box's own, never a live-only one. */
export type StoredEvent = Omit<BoxEvent, "live">;

/*===== Reads =====*/

/** Every request, the newest first. */
export function findChats({ db }: { db: Database }): Promise<StudioChatRecord[]> {
  return db.select().from(studioChat).orderBy(desc(studioChat.createdAt));
}

export async function findChat({ db, id }: { db: Database; id: string }): Promise<StudioChatRecord | undefined> {
  const [row] = await db.select().from(studioChat).where(eq(studioChat.id, id));
  return row;
}

/** The newest request never written in (no title, no event) and not blocked: what New request opens again. */
export async function findUnusedChat({ db }: { db: Database }): Promise<StudioChatRecord | undefined> {
  const [row] = await db
    .select()
    .from(studioChat)
    .where(and(eq(studioChat.title, ""), eq(studioChat.lastN, 0), isNull(studioChat.blockedAt)))
    .orderBy(desc(studioChat.createdAt))
    .limit(1);
  return row;
}

/** The requests that have a box and aren't blocked: whose box may hold events not stored yet. */
export function findChatsWithBoxes({ db }: { db: Database }): Promise<StudioChatRecord[]> {
  return db
    .select()
    .from(studioChat)
    .where(and(isNotNull(studioChat.boxId), isNull(studioChat.blockedAt)));
}

/*===== Writes =====*/

/** A request's choice, as `studio_chat` stores it (`kind` null: not chosen yet). */
export type ChatChoice = Pick<StudioChatRecord, "kind" | "pageId" | "newPagePath" | "newPageName">;

/** No choice yet: the studio shows the choice before the chat. */
export const NO_CHOICE: ChatChoice = { kind: null, pageId: null, newPagePath: null, newPageName: null };

export async function insertChat({
  db,
  userId,
  choice,
}: {
  db: Database;
  userId: string;
  choice: ChatChoice;
}): Promise<StudioChatRecord> {
  const [row] = await db
    .insert(studioChat)
    .values({ createdBy: userId, ...choice })
    .returning();
  if (!row) throw new Error("inserting a studio chat returned no row");
  return row;
}

/** Sets a request's choice again, for a request with no message yet that New request opens again. */
export async function resetChatChoice({ db, id, choice }: { db: Database; id: string; choice: ChatChoice }) {
  await db.update(studioChat).set(choice).where(eq(studioChat.id, id));
}

/**
 * Stores what a request is for, and the title it gives, unless it was chosen or written in meanwhile; `false` then.
 */
export async function chooseChat({
  db,
  id,
  choice,
  title,
}: {
  db: Database;
  id: string;
  choice: ChatChoice;
  title: string;
}): Promise<boolean> {
  const rows = await db
    .update(studioChat)
    .set({ ...choice, title })
    .where(and(eq(studioChat.id, id), isNull(studioChat.kind), eq(studioChat.title, ""), eq(studioChat.lastN, 0)))
    .returning({ id: studioChat.id });
  return rows.length > 0;
}

/**
 * Marks the agent's plan for something else agreed, and with a new page in it, makes the request a copy of that page
 * there (`choice`), as the studio's Copy does. Nothing when the request isn't an unagreed free one that takes messages.
 */
export async function agreeToPlan({
  db,
  id,
  choice,
}: {
  db: Database;
  id: string;
  choice: ChatChoice | null;
}): Promise<boolean> {
  const rows = await db
    .update(studioChat)
    .set({ ...choice, planAgreedAt: new Date() })
    .where(
      and(
        eq(studioChat.id, id),
        eq(studioChat.kind, "free"),
        isNull(studioChat.planAgreedAt),
        isNull(studioChat.blockedAt),
        isNull(studioChat.submittedAt),
      ),
    )
    .returning({ id: studioChat.id });
  return rows.length > 0;
}

/** Another request whose copy makes a page at `path`, if one does. */
export async function findChatMakingPage({
  db,
  path,
  except,
}: {
  db: Database;
  path: string;
  except: string;
}): Promise<StudioChatRecord | undefined> {
  const [row] = await db
    .select()
    .from(studioChat)
    .where(and(eq(studioChat.newPagePath, path), ne(studioChat.id, except)))
    .limit(1);
  return row;
}

/**
 * Records the box made for a request, unless it has one already or is gone.
 *
 * @returns Whether it was recorded; `false` means the box belongs to nothing and should be removed.
 */
export async function attachBox({
  db,
  id,
  boxId,
  pageDates,
}: {
  db: Database;
  id: string;
  boxId: string;
  /** The live pages' dates read before the box's database was copied (`studio_chat.page_dates`). */
  pageDates: Record<string, string>;
}): Promise<boolean> {
  const rows = await db
    .update(studioChat)
    .set({ boxId, boxError: null, pageDates })
    .where(and(eq(studioChat.id, id), isNull(studioChat.boxId)))
    .returning({ id: studioChat.id });
  return rows.length > 0;
}

/** Records why making the box failed (`BoxFailure`), or clears it to try again. */
export async function setBoxError({ db, id, boxError }: { db: Database; id: string; boxError: string | null }) {
  await db.update(studioChat).set({ boxError }).where(eq(studioChat.id, id));
}

export async function deleteChat({ db, id }: { db: Database; id: string }): Promise<void> {
  await db.delete(studioChat).where(eq(studioChat.id, id));
}

/** Names a request; `false` when there is no such request. */
export async function renameChat({ db, id, title }: { db: Database; id: string; title: string }): Promise<boolean> {
  const rows = await db.update(studioChat).set({ title }).where(eq(studioChat.id, id)).returning({ id: studioChat.id });
  return rows.length > 0;
}

/** Names a request after its first message, unless the admin named it first. */
export async function nameUntitledChat({ db, id, title }: { db: Database; id: string; title: string }) {
  await db
    .update(studioChat)
    .set({ title })
    .where(and(eq(studioChat.id, id), eq(studioChat.title, "")));
}

/** Marks the request as used now, so the list's order and the reuse of empty ones follow it. */
export async function touchChat({ db, id }: { db: Database; id: string }) {
  await db.update(studioChat).set({ updatedAt: new Date() }).where(eq(studioChat.id, id));
}

/*===== Events =====*/

/** The request's stored events after `after`, oldest first. */
export async function findEvents({
  db,
  chatId,
  after,
}: {
  db: Database;
  chatId: string;
  after: number;
}): Promise<StoredEvent[]> {
  const rows = await db
    .select()
    .from(studioEvent)
    .where(and(eq(studioEvent.chatId, chatId), gt(studioEvent.n, after)))
    .orderBy(asc(studioEvent.n));
  return rows.map((row) => ({
    n: row.n,
    at: row.at.getTime(),
    source: row.source === "dsh" ? "dsh" : "bridge",
    type: row.type,
    data: row.data,
  }));
}

/**
 * Postgres's `jsonb` refuses the NUL character, which a tool's output can hold (a binary file read as text): it's
 * dropped, as the transcript would never show it.
 */
function storableData(data: unknown): unknown {
  if (typeof data === "string") return data.includes("\0") ? data.replaceAll("\0", "") : data;
  if (Array.isArray(data)) return data.map(storableData);
  if (typeof data === "object" && data !== null) {
    return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, storableData(value)]));
  }
  return data ?? null;
}

/**
 * Stores one event and moves the request's `last_n` to it. An event stored before (a stream read again after a
 * drop) is skipped. `false` when the request is gone or blocked, so the event belongs to nothing.
 */
export async function storeEvent({
  db,
  chatId,
  event,
}: {
  db: Database;
  chatId: string;
  event: StoredEvent;
}): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [chat] = await tx
      .select({ blockedAt: studioChat.blockedAt })
      .from(studioChat)
      .where(eq(studioChat.id, chatId))
      .for("update");
    if (!chat || chat.blockedAt) return false;
    await tx
      .insert(studioEvent)
      .values({
        chatId,
        n: event.n,
        at: new Date(event.at),
        source: event.source,
        type: event.type,
        data: storableData(event.data),
      })
      .onConflictDoNothing();
    await tx
      .update(studioChat)
      .set({ lastN: event.n })
      .where(and(eq(studioChat.id, chatId), lt(studioChat.lastN, event.n)));
    return true;
  });
}

/**
 * Blocks a request and stores `notice` as its next event, so the chat shows why after a reload too. The box's stream
 * ends with the leak, so no later event of the box takes its number.
 *
 * @returns The stored notice, or `undefined` when the request is gone.
 */
export async function blockChat({
  db,
  chatId,
  notice,
}: {
  db: Database;
  chatId: string;
  notice: Pick<StoredEvent, "source" | "type" | "data">;
}): Promise<StoredEvent | undefined> {
  return db.transaction(async (tx) => {
    const [chat] = await tx
      .update(studioChat)
      .set({ blockedAt: new Date(), lastN: sql`${studioChat.lastN} + 1` })
      .where(eq(studioChat.id, chatId))
      .returning({ lastN: studioChat.lastN });
    if (!chat) return undefined;
    const event: StoredEvent = { n: chat.lastN, at: Date.now(), ...notice };
    await tx.insert(studioEvent).values({
      chatId,
      n: event.n,
      at: new Date(event.at),
      source: event.source,
      type: event.type,
      data: event.data,
    });
    return event;
  });
}

/*===== Attachments =====*/

export type AttachmentCopy = { id: string; name: string; mimeType: string; bytes: Buffer; mediaId?: string | null };

export async function insertAttachments({
  db,
  chatId,
  copies,
}: {
  db: Database;
  chatId: string;
  copies: AttachmentCopy[];
}) {
  if (copies.length === 0) return;
  await db.insert(studioAttachment).values(copies.map((copy) => ({ chatId, ...copy })));
}

export async function deleteAttachments({ db, chatId, ids }: { db: Database; chatId: string; ids: string[] }) {
  if (ids.length === 0) return;
  await db.delete(studioAttachment).where(and(eq(studioAttachment.chatId, chatId), inArray(studioAttachment.id, ids)));
}

export async function findAttachment({
  db,
  chatId,
  id,
}: {
  db: Database;
  chatId: string;
  id: string;
}): Promise<AttachmentCopy | undefined> {
  const [row] = await db
    .select({
      id: studioAttachment.id,
      name: studioAttachment.name,
      mimeType: studioAttachment.mimeType,
      bytes: studioAttachment.bytes,
    })
    .from(studioAttachment)
    .where(and(eq(studioAttachment.chatId, chatId), eq(studioAttachment.id, id)));
  return row;
}

/** The request's attachments that became photos in its box, by those photos' ids. */
export async function findAttachmentPhotos({
  db,
  chatId,
  mediaIds,
}: {
  db: Database;
  chatId: string;
  mediaIds: string[];
}): Promise<{ name: string; bytes: Buffer; mediaId: string }[]> {
  if (mediaIds.length === 0) return [];
  const rows = await db
    .select({ name: studioAttachment.name, bytes: studioAttachment.bytes, mediaId: studioAttachment.mediaId })
    .from(studioAttachment)
    .where(and(eq(studioAttachment.chatId, chatId), inArray(studioAttachment.mediaId, mediaIds)));
  return rows.flatMap((row) => (row.mediaId ? [{ ...row, mediaId: row.mediaId }] : []));
}

/*===== Submit =====*/

/** Reads a request and locks it until the transaction ends, so two submits of it can't both write. */
export async function lockChat({ db, id }: { db: Database; id: string }): Promise<StudioChatRecord | undefined> {
  const [row] = await db.select().from(studioChat).where(eq(studioChat.id, id)).for("update");
  return row;
}

export async function markSubmitted({ db, id }: { db: Database; id: string }): Promise<void> {
  await db.update(studioChat).set({ submittedAt: new Date() }).where(eq(studioChat.id, id));
}

/** Makes the request read only while its code is checked and pushed. */
export async function markSending({ db, id }: { db: Database; id: string }): Promise<void> {
  const now = new Date();
  await db.update(studioChat).set({ submittedAt: now, sendingAt: now }).where(eq(studioChat.id, id));
}

/** Records where its code went and the documents that wait for it. */
export async function markSent({
  db,
  id,
  code,
  waitingPages,
}: {
  db: Database;
  id: string;
  code: StudioCode;
  waitingPages: Record<string, unknown> | null;
}): Promise<void> {
  await db.update(studioChat).set({ sendingAt: null, code, waitingPages }).where(eq(studioChat.id, id));
}

/** Undoes `markSending` after a push that failed: the request can be submitted again. */
export async function unmarkSending({ db, id }: { db: Database; id: string }): Promise<void> {
  await db.update(studioChat).set({ submittedAt: null, sendingAt: null }).where(eq(studioChat.id, id));
}

/** The waiting documents were written. */
export async function clearWaitingPages({ db, id }: { db: Database; id: string }): Promise<void> {
  await db.update(studioChat).set({ waitingPages: null }).where(eq(studioChat.id, id));
}

/** Keeps a page's document as it was before a submit wrote over it. */
export async function insertPageCopy({
  db,
  chatId,
  pageId,
  content,
  updatedAt,
}: {
  db: Database;
  chatId: string;
  pageId: string;
  content: unknown;
  updatedAt: Date | null;
}): Promise<void> {
  await db.insert(studioPageCopy).values({ chatId, pageId, content, updatedAt });
}
