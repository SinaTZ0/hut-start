import { asc, count, eq, max } from "drizzle-orm";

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

/*===== Labs =====*/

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

/*===== Files =====*/

/** Locks the department until the transaction ends, so two files added together can't take the same position. */
async function lockDepartment({ db, id }: { db: Database; id: string }): Promise<boolean> {
  const [owner] = await db
    .select({ id: department.id })
    .from(department)
    .where(eq(department.id, id))
    .limit(1)
    .for("update");
  return Boolean(owner);
}

/** Adds a curriculum file after the department's last one. Returns whether the department exists. */
export async function insertDocumentAtEnd({
  db,
  values,
}: {
  db: Database;
  values: Pick<typeof departmentDocument.$inferInsert, "departmentId" | "degree" | "title" | "url" | "format">;
}): Promise<boolean> {
  if (!(await lockDepartment({ db, id: values.departmentId }))) return false;

  const [last] = await db
    .select({ position: max(departmentDocument.position) })
    .from(departmentDocument)
    .where(eq(departmentDocument.departmentId, values.departmentId));
  await db.insert(departmentDocument).values({ ...values, position: (last?.position ?? -1) + 1 });
  return true;
}

/** Adds a labs file after the department's last one. Returns whether the department exists. */
export async function insertLabFileAtEnd({
  db,
  values,
}: {
  db: Database;
  values: Pick<typeof departmentLabFile.$inferInsert, "departmentId" | "title" | "url" | "format">;
}): Promise<boolean> {
  if (!(await lockDepartment({ db, id: values.departmentId }))) return false;

  const [last] = await db
    .select({ position: max(departmentLabFile.position) })
    .from(departmentLabFile)
    .where(eq(departmentLabFile.departmentId, values.departmentId));
  await db.insert(departmentLabFile).values({ ...values, position: (last?.position ?? -1) + 1 });
  return true;
}

export async function deleteDocument({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<Pick<DepartmentDocumentRecord, "departmentId" | "url"> | undefined> {
  const [removed] = await db
    .delete(departmentDocument)
    .where(eq(departmentDocument.id, id))
    .returning({ departmentId: departmentDocument.departmentId, url: departmentDocument.url });
  return removed;
}

export async function deleteLabFile({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<Pick<DepartmentLabFileRecord, "departmentId" | "url"> | undefined> {
  const [removed] = await db
    .delete(departmentLabFile)
    .where(eq(departmentLabFile.id, id))
    .returning({ departmentId: departmentLabFile.departmentId, url: departmentLabFile.url });
  return removed;
}

export async function deleteTrack({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<Pick<DepartmentTrackRecord, "departmentId" | "planUrl" | "chartUrl"> | undefined> {
  const [removed] = await db.delete(departmentTrack).where(eq(departmentTrack.id, id)).returning({
    departmentId: departmentTrack.departmentId,
    planUrl: departmentTrack.planUrl,
    chartUrl: departmentTrack.chartUrl,
  });
  return removed;
}
