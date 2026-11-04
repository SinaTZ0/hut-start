import { and, eq, getTableColumns, type SQL } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";

import type { Database } from "#/db/client.server";
import {
  department,
  departmentDocument,
  departmentField,
  departmentLab,
  departmentLabFile,
  departmentMember,
} from "#/db/schema";
import type { EditField, EditRowName } from "#/orpc/edit/field";

/*===== Rows =====*/
// Where each kind of row lives, and the page it belongs to: `owner` is the table whose `updatedAt` is that page's
// «last updated», and `ownerId` finds the owner's row from this one.

type OwnerTable = typeof department;

type EditRow = {
  table: PgTable;
  id: AnyPgColumn;
  owner: OwnerTable;
  ownerId: AnyPgColumn | SQL<string>;
  /** Narrows the table: a row outside this isn't found. */
  where?: SQL;
};

const memberRow = {
  table: departmentMember,
  id: departmentMember.id,
  owner: department,
  ownerId: departmentMember.departmentId,
};

const EDIT_ROWS: Record<EditRowName, EditRow> = {
  department: { table: department, id: department.id, owner: department, ownerId: department.id },
  member: memberRow,
  faculty: { ...memberRow, where: eq(departmentMember.kind, "faculty") },
  field: {
    table: departmentField,
    id: departmentField.id,
    owner: department,
    ownerId: departmentField.departmentId,
  },
  lab: { table: departmentLab, id: departmentLab.id, owner: department, ownerId: departmentLab.departmentId },
  document: {
    table: departmentDocument,
    id: departmentDocument.id,
    owner: department,
    ownerId: departmentDocument.departmentId,
  },
  labFile: {
    table: departmentLabFile,
    id: departmentLabFile.id,
    owner: department,
    ownerId: departmentLabFile.departmentId,
  },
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

/** Writes a value, and moves «last updated» on the page it belongs to. */
export async function writeFieldValue({
  db,
  field,
  id,
  ownerId,
  value,
}: {
  db: Database;
  field: EditField;
  id: string;
  ownerId: string;
  value: unknown;
}): Promise<void> {
  const row = EDIT_ROWS[field.row];
  await db
    .update(row.table)
    .set({ [field.column]: value })
    .where(eq(row.id, id));
  await db.update(row.owner).set({ updatedAt: new Date() }).where(eq(row.owner.id, ownerId));
}
