import type { Database } from "#/db/client.server";
import { createLogger } from "#/lib/logger.server";
import { DEPARTMENT_SLUG_PATTERN } from "#/orpc/department/constants";
import type { Department, DepartmentSummary } from "#/orpc/department/contract";
import { DEPARTMENT_EDIT_FIELDS } from "#/orpc/department/edit-fields";
import { toDepartmentSummary, toPublicDepartment } from "#/orpc/department/mapper";
import {
  countFaculty,
  countLabs,
  deleteLab,
  findAllFields,
  findDepartmentBySlug,
  findDepartments,
  findDocuments,
  findFields,
  findLabFiles,
  findLabs,
  findMembers,
  findTracks,
  insertLabAtEnd,
  touchDepartment,
} from "#/orpc/department/repository";
import { cleanText } from "#/orpc/edit/service";
import { m } from "#/paraglide/messages";
import { baseLocale, type Locale } from "#/paraglide/runtime";

const log = createLogger("department");

/*===== Get =====*/
type GetDepartmentResult = { kind: "success"; department: Department } | { kind: "not-found" };

/**
 * Loads everything a department's page shows, in the request's locale.
 *
 * @returns `not-found` for an unknown slug, or one that can't be a slug at all.
 */
export async function getDepartment({ db, slug }: { db: Database; slug: string }): Promise<GetDepartmentResult> {
  if (!DEPARTMENT_SLUG_PATTERN.test(slug)) return { kind: "not-found" };

  const record = await findDepartmentBySlug({ db, slug });
  if (!record) return { kind: "not-found" };

  // Independent reads of the same department; the pool runs them side by side.
  const departmentId = record.id;
  const [members, fields, tracks, labs, documents, labFiles] = await Promise.all([
    findMembers({ db, departmentId }),
    findFields({ db, departmentId }),
    findTracks({ db, departmentId }),
    findLabs({ db, departmentId }),
    findDocuments({ db, departmentId }),
    findLabFiles({ db, departmentId }),
  ]);

  return {
    kind: "success",
    department: toPublicDepartment({ department: record, members, fields, tracks, labs, documents, labFiles }),
  };
}

/*===== List =====*/
/** Every department that has a page, with what the index shows of it: its fields and how many faculty and labs. */
export async function listDepartments({ db }: { db: Database }): Promise<DepartmentSummary[]> {
  const [rows, fields, faculty, labs] = await Promise.all([
    findDepartments({ db }),
    findAllFields({ db }),
    countFaculty({ db }),
    countLabs({ db }),
  ]);
  return rows.map((record) =>
    toDepartmentSummary({
      record,
      fields: fields.filter((field) => field.departmentId === record.id),
      facultyCount: faculty.find((row) => row.departmentId === record.id)?.total ?? 0,
      labCount: labs.find((row) => row.departmentId === record.id)?.total ?? 0,
    }),
  );
}

/*===== Labs =====*/
// Adding and removing a row is more than changing a value, so these stay with their feature. Each write logs who did it.

type EditResult = { kind: "success" } | { kind: "not-found" } | { kind: "invalid"; message: string };

/**
 * Adds a lab at the end of the department's list. Only in Persian: a new row needs the text every language falls back
 * to, and an English name stored there would show on the Persian page.
 */
export function addDepartmentLab({
  db,
  userId,
  locale,
  departmentId,
  name,
}: {
  db: Database;
  userId: string;
  locale: Locale;
  departmentId: string;
  name: string;
}): Promise<EditResult> {
  const { max } = DEPARTMENT_EDIT_FIELDS["lab.name"];
  const cleaned = cleanText({ value: name });
  if (locale !== baseLocale) return Promise.resolve({ kind: "invalid", message: m.edit_persian_first() });
  if (!cleaned) return Promise.resolve({ kind: "invalid", message: m.edit_required() });
  if (cleaned.length > max) return Promise.resolve({ kind: "invalid", message: m.edit_too_long({ max }) });

  return db.transaction(async (tx) => {
    const added = await insertLabAtEnd({ db: tx, departmentId, name: { [baseLocale]: cleaned } });
    if (!added) return { kind: "not-found" };

    await touchDepartment({ db: tx, id: departmentId });
    log.info({ userId, departmentId, name: cleaned }, "department lab added");
    return { kind: "success" };
  });
}

export function removeDepartmentLab({
  db,
  userId,
  id,
}: {
  db: Database;
  userId: string;
  id: string;
}): Promise<{ kind: "success" } | { kind: "not-found" }> {
  return db.transaction(async (tx) => {
    const removed = await deleteLab({ db: tx, id });
    if (!removed) return { kind: "not-found" };

    await touchDepartment({ db: tx, id: removed.departmentId });
    log.info({ userId, id, departmentId: removed.departmentId, name: removed.name }, "department lab removed");
    return { kind: "success" };
  });
}
