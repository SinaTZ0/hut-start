import { asc, count, eq, max } from "drizzle-orm";

import type { Database } from "#/db/client.server";
import { directoryEntry, directoryUnit } from "#/db/schema";

/*===== Types =====*/
export type DirectoryUnitRecord = typeof directoryUnit.$inferSelect;
export type DirectoryEntryRecord = typeof directoryEntry.$inferSelect;
export type NewDirectoryEntry = Omit<typeof directoryEntry.$inferInsert, "id" | "unitId" | "position">;

/*===== Reads =====*/
/** Every unit. `lock` holds their rows until the transaction ends, for a change to the order. */
export function findUnits({ db, lock = false }: { db: Database; lock?: boolean }): Promise<DirectoryUnitRecord[]> {
  const query = db.select().from(directoryUnit).orderBy(asc(directoryUnit.position));
  return lock ? query.for("update") : query;
}

export function findEntries({ db }: { db: Database }): Promise<DirectoryEntryRecord[]> {
  return db.select().from(directoryEntry).orderBy(asc(directoryEntry.position));
}

/** Each unit's number of people, by unit id. */
export async function countEntriesPerUnit({ db }: { db: Database }): Promise<Map<string, number>> {
  const rows = await db
    .select({ unitId: directoryEntry.unitId, people: count() })
    .from(directoryEntry)
    .groupBy(directoryEntry.unitId);
  return new Map(rows.map((row) => [row.unitId, row.people]));
}

/**
 * One unit. `lock` holds its row until the transaction ends, so a save compares and writes without another save in
 * between.
 */
export async function findUnit({
  db,
  id,
  lock = false,
}: {
  db: Database;
  id: string;
  lock?: boolean;
}): Promise<DirectoryUnitRecord | null> {
  const query = db.select().from(directoryUnit).where(eq(directoryUnit.id, id));
  const [unit] = await (lock ? query.for("update") : query);
  return unit ?? null;
}

export function findUnitEntries({ db, unitId }: { db: Database; unitId: string }): Promise<DirectoryEntryRecord[]> {
  return db
    .select()
    .from(directoryEntry)
    .where(eq(directoryEntry.unitId, unitId))
    .orderBy(asc(directoryEntry.position));
}

/** One past the highest position, which puts a unit last in its division (the order is division, then position). */
export async function nextUnitPosition({ db }: { db: Database }): Promise<number> {
  const [row] = await db.select({ top: max(directoryUnit.position) }).from(directoryUnit);
  return (row?.top ?? -1) + 1;
}

/*===== Writes =====*/
export async function insertUnit({
  db,
  unit,
}: {
  db: Database;
  unit: typeof directoryUnit.$inferInsert;
}): Promise<string> {
  const [row] = await db.insert(directoryUnit).values(unit).returning({ id: directoryUnit.id });
  if (!row) throw new Error("directory unit insert returned no row");
  return row.id;
}

export async function updateUnit({
  db,
  id,
  values,
}: {
  db: Database;
  id: string;
  values: Partial<Pick<DirectoryUnitRecord, "group" | "name" | "position" | "updatedAt">>;
}): Promise<DirectoryUnitRecord | null> {
  const [row] = await db.update(directoryUnit).set(values).where(eq(directoryUnit.id, id)).returning();
  return row ?? null;
}

/** Replaces a unit's people with `entries`, in their order. */
export async function replaceUnitEntries({
  db,
  unitId,
  entries,
}: {
  db: Database;
  unitId: string;
  entries: NewDirectoryEntry[];
}): Promise<void> {
  await db.delete(directoryEntry).where(eq(directoryEntry.unitId, unitId));
  if (entries.length === 0) return;
  await db.insert(directoryEntry).values(entries.map((entry, position) => ({ ...entry, unitId, position })));
}

/** Removes a unit; its people go with it (`on delete cascade`). False when there was none. */
export async function deleteUnit({ db, id }: { db: Database; id: string }): Promise<boolean> {
  const rows = await db.delete(directoryUnit).where(eq(directoryUnit.id, id)).returning({ id: directoryUnit.id });
  return rows.length > 0;
}
