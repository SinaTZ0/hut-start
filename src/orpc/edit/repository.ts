import { and, eq, getTableColumns, type SQL, sql } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";

import type { Database } from "#/db/client.server";
import {
  department,
  departmentDocument,
  departmentField,
  departmentLab,
  departmentLabFile,
  departmentMember,
  departmentTrack,
  office,
  officeLink,
  officeList,
  officeListItem,
  officeMember,
} from "#/db/schema";
import type { EditField, EditRowName } from "#/orpc/edit/field";

/*===== Rows =====*/
// Where each kind of row lives, and the page it belongs to: `owner` is the table whose `updatedAt` is that page's
// «last updated», and `ownerId` finds the owner's row from this one.

type Owner = { touch: (input: { db: Database; id: string }) => Promise<unknown> };

const DEPARTMENT: Owner = {
  touch: ({ db, id }) => db.update(department).set({ updatedAt: new Date() }).where(eq(department.id, id)),
};
const OFFICE: Owner = {
  touch: ({ db, id }) => db.update(office).set({ updatedAt: new Date() }).where(eq(office.id, id)),
};

type EditRow = {
  table: PgTable;
  id: AnyPgColumn;
  owner: Owner;
  ownerId: AnyPgColumn | SQL<string>;
  /** Narrows the table: a row outside this isn't found. */
  where?: SQL;
};

const memberRow = {
  table: departmentMember,
  id: departmentMember.id,
  owner: DEPARTMENT,
  ownerId: departmentMember.departmentId,
};

/** A list item's page is its list's office. */
const LIST_ITEM_OFFICE = sql<string>`(select ${officeList.officeId} from ${officeList} where ${officeList.id} = ${officeListItem.listId})`;

const EDIT_ROWS: Record<EditRowName, EditRow> = {
  department: { table: department, id: department.id, owner: DEPARTMENT, ownerId: department.id },
  member: memberRow,
  faculty: { ...memberRow, where: eq(departmentMember.kind, "faculty") },
  field: {
    table: departmentField,
    id: departmentField.id,
    owner: DEPARTMENT,
    ownerId: departmentField.departmentId,
  },
  track: {
    table: departmentTrack,
    id: departmentTrack.id,
    owner: DEPARTMENT,
    ownerId: departmentTrack.departmentId,
  },
  lab: { table: departmentLab, id: departmentLab.id, owner: DEPARTMENT, ownerId: departmentLab.departmentId },
  document: {
    table: departmentDocument,
    id: departmentDocument.id,
    owner: DEPARTMENT,
    ownerId: departmentDocument.departmentId,
  },
  labFile: {
    table: departmentLabFile,
    id: departmentLabFile.id,
    owner: DEPARTMENT,
    ownerId: departmentLabFile.departmentId,
  },
  office: { table: office, id: office.id, owner: OFFICE, ownerId: office.id },
  officeMember: { table: officeMember, id: officeMember.id, owner: OFFICE, ownerId: officeMember.officeId },
  officeLink: { table: officeLink, id: officeLink.id, owner: OFFICE, ownerId: officeLink.officeId },
  officeList: { table: officeList, id: officeList.id, owner: OFFICE, ownerId: officeList.officeId },
  officeListItem: { table: officeListItem, id: officeListItem.id, owner: OFFICE, ownerId: LIST_ITEM_OFFICE },
};

/*===== Editing =====*/

/** The field's column on its table, by the name a field is declared with. */
function columnOf({ table, field }: { table: PgTable; field: EditField }): AnyPgColumn {
  const column = getTableColumns(table)[field.column];
  if (!column) throw new Error(`No column ${field.column} for an edit field`);
  return column;
}

/** Reads a value and locks its row until the transaction ends, so two edits can't overwrite each other's language. */
export async function lockFieldValue({
  db,
  field,
  id,
}: {
  db: Database;
  field: EditField;
  id: string;
}): Promise<{ value: unknown; ownerId: string } | undefined> {
  const row = EDIT_ROWS[field.row];
  const [found] = await db
    .select({ value: columnOf({ table: row.table, field }), ownerId: row.ownerId })
    .from(row.table)
    .where(and(eq(row.id, id), row.where))
    .limit(1)
    .for("update");
  return found as { value: unknown; ownerId: string } | undefined;
}

/** The page a row belongs to, or nothing when there's no such row of this kind. */
export async function findOwnerId({
  db,
  row: name,
  id,
}: {
  db: Database;
  row: EditRowName;
  id: string;
}): Promise<string | undefined> {
  const row = EDIT_ROWS[name];
  const [found] = await db
    .select({ ownerId: row.ownerId })
    .from(row.table)
    .where(and(eq(row.id, id), row.where))
    .limit(1);
  return (found as { ownerId: string } | undefined)?.ownerId;
}

/** Writes a value, and moves «last updated» on the page it belongs to. */
export async function writeFieldValue({
  db,
  field,
  id,
  ownerId,
  value,
  also,
}: {
  db: Database;
  field: EditField;
  id: string;
  ownerId: string;
  value: unknown;
  /** Other columns that follow this value, such as a file's format. */
  also?: Record<string, unknown>;
}): Promise<void> {
  const row = EDIT_ROWS[field.row];
  await db
    .update(row.table)
    .set({ [field.column]: value, ...also })
    .where(eq(row.id, id));
  await row.owner.touch({ db, id: ownerId });
}
