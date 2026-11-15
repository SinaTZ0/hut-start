import type { Database } from "#/db/client.server";
import type { LocalizedText } from "#/lib/localized-text";
import { localize } from "#/lib/localized-text";
import { createLogger } from "#/lib/logger.server";
import { oneOf } from "#/orpc/allowed-values";
import { DIRECTORY_GROUPS, DIRECTORY_ROLES, type DirectoryGroup, type DirectoryRole } from "#/orpc/directory/constants";
import type { AdminUnit, AdminUnitSummary, Phonebook } from "#/orpc/directory/contract";
import {
  countEntriesPerUnit,
  deleteUnit,
  type DirectoryEntryRecord,
  type DirectoryUnitRecord,
  findEntries,
  findUnit,
  findUnitEntries,
  findUnits,
  insertUnit,
  nextUnitPosition,
  replaceUnitEntries,
  updateUnit,
} from "#/orpc/directory/repository";

const log = createLogger("directory");

/*===== Outcomes =====*/
type NotFound = { kind: "not-found" };
type Changed = { kind: "changed" };
type Done = { kind: "success" };

/*===== Order =====*/

const rank = (group: string) => DIRECTORY_GROUPS.indexOf(group as DirectoryGroup);

/**
 * The page's order: by division (`DIRECTORY_GROUPS`), then the admin's order within it. A unit's position only means
 * something among its division's, so moving a unit to another division puts it last there.
 */
function inPageOrder<T extends { group: string; position: number }>(units: T[]): T[] {
  return units.toSorted((a, b) => rank(a.group) - rank(b.group) || a.position - b.position);
}

const asGroup = (value: string) => oneOf({ allowed: DIRECTORY_GROUPS, value, what: "directory group" });
const asRole = (value: string | null): DirectoryRole | null =>
  value ? oneOf({ allowed: DIRECTORY_ROLES, value, what: "directory role" }) : null;

/** The stored form of a name the admin typed: an empty English is left out, so `/en` shows the Persian. */
function storedName(name: { fa: string; en?: string | undefined }): LocalizedText {
  return name.en ? { fa: name.fa, en: name.en } : { fa: name.fa };
}

/*===== Phone Book =====*/
/** Every unit with its people, in the request's locale. Units with nobody in them are left out. */
export async function getPhonebook({ db }: { db: Database }): Promise<Phonebook> {
  const [units, entries] = await Promise.all([findUnits({ db }), findEntries({ db })]);

  const result = inPageOrder(units)
    .map((unit) => ({
      key: unit.key,
      group: asGroup(unit.group),
      name: localize(unit.name),
      entries: entries
        .filter((entry) => entry.unitId === unit.id)
        .map((entry) => ({
          id: entry.id,
          name: localize(entry.name),
          role: asRole(entry.role),
          extensions: entry.extensions,
        })),
    }))
    .filter((unit) => unit.entries.length > 0);

  const updatedAt = units.reduce<Date | null>(
    (latest, unit) => (latest && latest > unit.updatedAt ? latest : unit.updatedAt),
    null,
  );
  return { units: result, updatedAt };
}

/*===== Admin: Read =====*/

export async function listUnits({ db }: { db: Database }): Promise<{ units: AdminUnitSummary[] }> {
  const [units, people] = await Promise.all([findUnits({ db }), countEntriesPerUnit({ db })]);
  return {
    units: inPageOrder(units).map((unit) => ({
      id: unit.id,
      group: asGroup(unit.group),
      name: unit.name,
      people: people.get(unit.id) ?? 0,
    })),
  };
}

function toAdminUnit(unit: DirectoryUnitRecord, entries: DirectoryEntryRecord[]): AdminUnit {
  return {
    id: unit.id,
    group: asGroup(unit.group),
    name: unit.name,
    updatedAt: unit.updatedAt,
    entries: entries.map((entry) => ({ name: entry.name, role: asRole(entry.role), extensions: entry.extensions })),
  };
}

export async function getUnit({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<{ kind: "success"; unit: AdminUnit } | NotFound> {
  const unit = await findUnit({ db, id });
  if (!unit) return { kind: "not-found" };
  return { kind: "success", unit: toAdminUnit(unit, await findUnitEntries({ db, unitId: id })) };
}

/*===== Admin: Changes =====*/

export async function createUnit({
  db,
  userId,
  group,
  name,
}: {
  db: Database;
  userId: string;
  group: DirectoryGroup;
  name: { fa: string; en?: string | undefined };
}): Promise<{ id: string }> {
  const id = await db.transaction(async (tx) =>
    insertUnit({
      db: tx,
      unit: {
        // The public page's anchor for the unit; the seed's units have readable ones, a new one a random one.
        key: `unit-${crypto.randomUUID().slice(0, 8)}`,
        group,
        name: storedName(name),
        position: await nextUnitPosition({ db: tx }),
      },
    }),
  );
  log.info({ userId, unitId: id }, "directory unit created");
  return { id };
}

/**
 * Saves a unit whole: its name, its division and its people in their order. Refused as `changed` when the unit isn't
 * the version the admin's page read, so a save from another tab is never overwritten unseen.
 */
export async function saveUnit({
  db,
  userId,
  id,
  updatedAt,
  group,
  name,
  entries,
}: {
  db: Database;
  userId: string;
  id: string;
  updatedAt: Date;
  group: DirectoryGroup;
  name: { fa: string; en?: string | undefined };
  entries: { name: { fa: string; en?: string | undefined }; role: DirectoryRole | null; extensions: string[] }[];
}): Promise<{ kind: "success"; unit: AdminUnit } | NotFound | Changed> {
  const outcome = await db.transaction(async (tx) => {
    const unit = await findUnit({ db: tx, id, lock: true });
    if (!unit) return { kind: "not-found" } as const;
    // Compared as read back, at the millisecond a `Date` keeps: Postgres keeps microseconds.
    if (unit.updatedAt.getTime() !== updatedAt.getTime()) return { kind: "changed" } as const;

    const saved = await updateUnit({
      db: tx,
      id,
      values: {
        group,
        name: storedName(name),
        position: group === unit.group ? unit.position : await nextUnitPosition({ db: tx }),
        updatedAt: new Date(),
      },
    });
    if (!saved) return { kind: "not-found" } as const;
    await replaceUnitEntries({
      db: tx,
      unitId: id,
      entries: entries.map((entry) => ({
        name: storedName(entry.name),
        role: entry.role,
        extensions: entry.extensions,
      })),
    });
    return { kind: "success", unit: toAdminUnit(saved, await findUnitEntries({ db: tx, unitId: id })) } as const;
  });

  if (outcome.kind === "success") log.info({ userId, unitId: id, people: entries.length }, "directory unit saved");
  return outcome;
}

/** Swaps a unit with its neighbour in the same division. At either end of the division nothing moves. */
export async function moveUnit({
  db,
  userId,
  id,
  direction,
}: {
  db: Database;
  userId: string;
  id: string;
  direction: "up" | "down";
}): Promise<Done | NotFound> {
  const outcome = await db.transaction(async (tx) => {
    const units = inPageOrder(await findUnits({ db: tx, lock: true }));
    const at = units.findIndex((unit) => unit.id === id);
    const unit = units[at];
    if (!unit) return { kind: "not-found" } as const;

    const to = direction === "up" ? at - 1 : at + 1;
    const other = units[to];
    if (!other || other.group !== unit.group) return { kind: "success" } as const;

    // Every unit renumbered in its new order, so the positions stay distinct whatever gaps removals left.
    units[at] = other;
    units[to] = unit;
    for (const [position, each] of units.entries()) {
      if (each.position !== position) await updateUnit({ db: tx, id: each.id, values: { position } });
    }
    return { kind: "success" } as const;
  });

  if (outcome.kind === "success") log.info({ userId, unitId: id, direction }, "directory unit moved");
  return outcome;
}

export async function removeUnit({
  db,
  userId,
  id,
}: {
  db: Database;
  userId: string;
  id: string;
}): Promise<Done | NotFound> {
  if (!(await deleteUnit({ db, id }))) return { kind: "not-found" };
  log.info({ userId, unitId: id }, "directory unit removed");
  return { kind: "success" };
}
