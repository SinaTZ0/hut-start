import { and, asc, count, eq, max } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";

import type { Database } from "#/db/client.server";
import type { LocalizedText } from "#/lib/localized-text";
import {
  department,
  departmentDocument,
  departmentField,
  departmentLab,
  departmentLabFile,
  departmentMember,
  departmentTrack,
  media,
} from "#/db/schema";
import type { AcademicRank, DepartmentTextTarget, MemberContactTarget } from "#/orpc/department/constants";
import type { MediaRecord } from "#/orpc/media/repository";

/*===== Types =====*/
export type DepartmentRecord = typeof department.$inferSelect;
export type DepartmentMemberRecord = typeof departmentMember.$inferSelect;
export type DepartmentFieldRecord = typeof departmentField.$inferSelect;
export type DepartmentTrackRecord = typeof departmentTrack.$inferSelect;
export type DepartmentLabRecord = typeof departmentLab.$inferSelect;
export type DepartmentDocumentRecord = typeof departmentDocument.$inferSelect;
export type DepartmentLabFileRecord = typeof departmentLabFile.$inferSelect;

/** A member with their photo row, if they have one. */
export type MemberWithPhoto = { member: DepartmentMemberRecord; photo: MediaRecord | null };

/*===== Reads =====*/
export async function findDepartmentBySlug({
  db,
  slug,
}: {
  db: Database;
  slug: string;
}): Promise<DepartmentRecord | undefined> {
  const [row] = await db.select().from(department).where(eq(department.slug, slug)).limit(1);
  return row;
}

/** Every department, in slug order; the page's content stays out. */
export function findDepartments({
  db,
}: {
  db: Database;
}): Promise<Pick<DepartmentRecord, "id" | "slug" | "name" | "updatedAt">[]> {
  return db
    .select({ id: department.id, slug: department.slug, name: department.name, updatedAt: department.updatedAt })
    .from(department)
    .orderBy(asc(department.slug));
}

/** The fields of every department, in the editor's order, for the index. */
export function findAllFields({
  db,
}: {
  db: Database;
}): Promise<Pick<DepartmentFieldRecord, "departmentId" | "key" | "name">[]> {
  return db
    .select({ departmentId: departmentField.departmentId, key: departmentField.key, name: departmentField.name })
    .from(departmentField)
    .orderBy(asc(departmentField.position));
}

/** How many faculty members each department has; a department with none has no row. */
export function countFaculty({ db }: { db: Database }): Promise<{ departmentId: string; total: number }[]> {
  return db
    .select({ departmentId: departmentMember.departmentId, total: count() })
    .from(departmentMember)
    .where(eq(departmentMember.kind, "faculty"))
    .groupBy(departmentMember.departmentId);
}

/** How many labs each department has; a department with none has no row. */
export function countLabs({ db }: { db: Database }): Promise<{ departmentId: string; total: number }[]> {
  return db
    .select({ departmentId: departmentLab.departmentId, total: count() })
    .from(departmentLab)
    .groupBy(departmentLab.departmentId);
}

/** A department's people with their photos, in the editor's order. */
export function findMembers({ db, departmentId }: { db: Database; departmentId: string }): Promise<MemberWithPhoto[]> {
  return db
    .select({ member: departmentMember, photo: media })
    .from(departmentMember)
    .leftJoin(media, eq(departmentMember.photoMediaId, media.id))
    .where(eq(departmentMember.departmentId, departmentId))
    .orderBy(asc(departmentMember.position));
}

export function findFields({
  db,
  departmentId,
}: {
  db: Database;
  departmentId: string;
}): Promise<DepartmentFieldRecord[]> {
  return db
    .select()
    .from(departmentField)
    .where(eq(departmentField.departmentId, departmentId))
    .orderBy(asc(departmentField.position));
}

export function findTracks({
  db,
  departmentId,
}: {
  db: Database;
  departmentId: string;
}): Promise<DepartmentTrackRecord[]> {
  return db
    .select()
    .from(departmentTrack)
    .where(eq(departmentTrack.departmentId, departmentId))
    .orderBy(asc(departmentTrack.position));
}

export function findLabs({ db, departmentId }: { db: Database; departmentId: string }): Promise<DepartmentLabRecord[]> {
  return db
    .select()
    .from(departmentLab)
    .where(eq(departmentLab.departmentId, departmentId))
    .orderBy(asc(departmentLab.position));
}

export function findDocuments({
  db,
  departmentId,
}: {
  db: Database;
  departmentId: string;
}): Promise<DepartmentDocumentRecord[]> {
  return db
    .select()
    .from(departmentDocument)
    .where(eq(departmentDocument.departmentId, departmentId))
    .orderBy(asc(departmentDocument.position));
}

export function findLabFiles({
  db,
  departmentId,
}: {
  db: Database;
  departmentId: string;
}): Promise<DepartmentLabFileRecord[]> {
  return db
    .select()
    .from(departmentLabFile)
    .where(eq(departmentLabFile.departmentId, departmentId))
    .orderBy(asc(departmentLabFile.position));
}

/*===== Editing =====*/
// Every editable text in one table, so the one write below serves them all and the browser never names a column.

type TextRow = { table: PgTable; id: AnyPgColumn; departmentId: AnyPgColumn<{ data: string; notNull: true }> };

const DEPARTMENT_ROW: TextRow = { table: department, id: department.id, departmentId: department.id };
const MEMBER_ROW: TextRow = {
  table: departmentMember,
  id: departmentMember.id,
  departmentId: departmentMember.departmentId,
};
const FIELD_ROW: TextRow = {
  table: departmentField,
  id: departmentField.id,
  departmentId: departmentField.departmentId,
};
const LAB_ROW: TextRow = { table: departmentLab, id: departmentLab.id, departmentId: departmentLab.departmentId };
const DOCUMENT_ROW: TextRow = {
  table: departmentDocument,
  id: departmentDocument.id,
  departmentId: departmentDocument.departmentId,
};

/** `key` is the column's name in the schema, which is what an update's `set` goes by. */
const TEXT_COLUMNS: Record<
  DepartmentTextTarget,
  TextRow & { key: string; column: AnyPgColumn<{ data: LocalizedText }> }
> = {
  "department.quote": { ...DEPARTMENT_ROW, key: "quote", column: department.quote },
  "department.intro": { ...DEPARTMENT_ROW, key: "intro", column: department.intro },
  "member.name": { ...MEMBER_ROW, key: "name", column: departmentMember.name },
  "member.jobTitle": { ...MEMBER_ROW, key: "jobTitle", column: departmentMember.jobTitle },
  "member.office": { ...MEMBER_ROW, key: "office", column: departmentMember.office },
  "field.name": { ...FIELD_ROW, key: "name", column: departmentField.name },
  "field.summary": { ...FIELD_ROW, key: "summary", column: departmentField.summary },
  "lab.name": { ...LAB_ROW, key: "name", column: departmentLab.name },
  "document.title": { ...DOCUMENT_ROW, key: "title", column: departmentDocument.title },
};

/** Reads a text and locks its row until the transaction ends, so two edits can't overwrite each other's language. */
export async function lockTextField({
  db,
  target,
  id,
}: {
  db: Database;
  target: DepartmentTextTarget;
  id: string;
}): Promise<{ text: LocalizedText | null; departmentId: string } | undefined> {
  const { table, id: idColumn, departmentId, column } = TEXT_COLUMNS[target];
  const [row] = await db
    .select({ text: column, departmentId })
    .from(table)
    .where(eq(idColumn, id))
    .limit(1)
    .for("update");
  return row;
}

export async function writeTextField({
  db,
  target,
  id,
  text,
}: {
  db: Database;
  target: DepartmentTextTarget;
  id: string;
  text: LocalizedText | null;
}): Promise<void> {
  const { table, id: idColumn, key } = TEXT_COLUMNS[target];
  await db
    .update(table)
    .set({ [key]: text })
    .where(eq(idColumn, id));
}

/** Reads a department's student count and locks its row until the transaction ends. */
export async function lockStudentCount({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<{ studentCount: number | null } | undefined> {
  const [row] = await db
    .select({ studentCount: department.studentCount })
    .from(department)
    .where(eq(department.id, id))
    .limit(1)
    .for("update");
  return row;
}

export async function writeStudentCount({
  db,
  id,
  studentCount,
}: {
  db: Database;
  id: string;
  studentCount: number;
}): Promise<void> {
  await db.update(department).set({ studentCount }).where(eq(department.id, id));
}

const CONTACT_COLUMNS = {
  "member.phone": { key: "phone", column: departmentMember.phone },
  "member.email": { key: "email", column: departmentMember.email },
} as const;

/** Reads a member's phone or email and locks their row until the transaction ends. */
export async function lockMemberContact({
  db,
  target,
  id,
}: {
  db: Database;
  target: MemberContactTarget;
  id: string;
}): Promise<{ value: string | null; departmentId: string } | undefined> {
  const [row] = await db
    .select({ value: CONTACT_COLUMNS[target].column, departmentId: departmentMember.departmentId })
    .from(departmentMember)
    .where(eq(departmentMember.id, id))
    .limit(1)
    .for("update");
  return row;
}

export async function writeMemberContact({
  db,
  target,
  id,
  value,
}: {
  db: Database;
  target: MemberContactTarget;
  id: string;
  value: string | null;
}): Promise<void> {
  await db
    .update(departmentMember)
    .set({ [CONTACT_COLUMNS[target].key]: value })
    .where(eq(departmentMember.id, id));
}

/** Reads a faculty member's rank and locks their row until the transaction ends. Staff have no rank to change. */
export async function lockMemberRank({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<{ rank: string | null; departmentId: string } | undefined> {
  const [row] = await db
    .select({ rank: departmentMember.rank, departmentId: departmentMember.departmentId })
    .from(departmentMember)
    .where(and(eq(departmentMember.id, id), eq(departmentMember.kind, "faculty")))
    .limit(1)
    .for("update");
  return row;
}

export async function writeMemberRank({
  db,
  id,
  rank,
}: {
  db: Database;
  id: string;
  rank: AcademicRank;
}): Promise<void> {
  await db.update(departmentMember).set({ rank }).where(eq(departmentMember.id, id));
}

/** Moves «last updated». Every write to a department or one of its children calls this in the same transaction. */
export async function touchDepartment({ db, id }: { db: Database; id: string }): Promise<void> {
  await db.update(department).set({ updatedAt: new Date() }).where(eq(department.id, id));
}

/**
 * Adds a lab after the department's last one.
 *
 * @returns Whether the department exists. Its row stays locked until the transaction ends, so two labs added together
 * can't take the same position.
 */
export async function insertLabAtEnd({
  db,
  departmentId,
  name,
}: {
  db: Database;
  departmentId: string;
  name: LocalizedText;
}): Promise<boolean> {
  const [owner] = await db
    .select({ id: department.id })
    .from(department)
    .where(eq(department.id, departmentId))
    .limit(1)
    .for("update");
  if (!owner) return false;

  const [last] = await db
    .select({ position: max(departmentLab.position) })
    .from(departmentLab)
    .where(eq(departmentLab.departmentId, departmentId));
  await db.insert(departmentLab).values({ departmentId, name, position: (last?.position ?? -1) + 1 });
  return true;
}

export async function deleteLab({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<Pick<DepartmentLabRecord, "departmentId" | "name"> | undefined> {
  const [row] = await db
    .delete(departmentLab)
    .where(eq(departmentLab.id, id))
    .returning({ departmentId: departmentLab.departmentId, name: departmentLab.name });
  return row;
}
