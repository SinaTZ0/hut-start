import { and, desc, eq, isNull } from "drizzle-orm";

import type { Database } from "#/db/client.server";
import { studioChat } from "#/db/schema";

/*===== Types =====*/
export type StudioChatRecord = typeof studioChat.$inferSelect;

/*===== Reads =====*/

/** Every request, the newest first. */
export function findChats({ db }: { db: Database }): Promise<StudioChatRecord[]> {
  return db.select().from(studioChat).orderBy(desc(studioChat.createdAt));
}

export async function findChat({ db, id }: { db: Database; id: string }): Promise<StudioChatRecord | undefined> {
  const [row] = await db.select().from(studioChat).where(eq(studioChat.id, id));
  return row;
}

/*===== Writes =====*/

export async function insertChat({ db, userId }: { db: Database; userId: string }): Promise<StudioChatRecord> {
  const [row] = await db.insert(studioChat).values({ createdBy: userId }).returning();
  if (!row) throw new Error("inserting a studio chat returned no row");
  return row;
}

/**
 * Records the box made for a request, unless it has one already or is gone.
 *
 * @returns Whether it was recorded; `false` means the box belongs to nothing and should be removed.
 */
export async function attachBox({ db, id, boxId }: { db: Database; id: string; boxId: string }): Promise<boolean> {
  const rows = await db
    .update(studioChat)
    .set({ boxId, boxError: null })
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
