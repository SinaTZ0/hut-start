import type { Database } from "#/db/client.server";
import { FIRST_FILE_TITLE } from "#/lib/content/field";
import { createLogger } from "#/lib/logger.server";
import { discardFile, type StoredFile, storeFile } from "#/lib/stored-file.server";
import type { FileFormat } from "#/lib/stored-file";
import { type Degree, DEPARTMENT_SLUG_PATTERN, DOCUMENT_FORMATS, LAB_FILE_FORMATS } from "#/orpc/department/constants";
import type { Department, DepartmentSummary } from "#/orpc/department/contract";
import { DEPARTMENT_EDIT_FIELDS } from "#/orpc/department/edit-fields";
import { toDepartmentSummary, toPublicDepartment } from "#/orpc/department/mapper";
import {
  countFaculty,
  countLabs,
  deleteDocument,
  deleteLab,
  deleteLabFile,
  deleteTrack,
  findAllFields,
  findDepartmentBySlug,
  findDepartments,
  findDocuments,
  findFields,
  findLabFiles,
  findLabs,
  findMembers,
  findTracks,
  insertDocumentAtEnd,
  insertLabAtEnd,
  insertLabFileAtEnd,
  touchDepartment,
} from "#/orpc/department/repository";
import type { EditResult } from "#/orpc/edit/service";
import { cleanText } from "#/orpc/page/values";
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

/*===== Files =====*/
// A new row of its own, so these stay with their feature too. The file is stored before the row is written, so the row
// isn't locked over the network, and it's deleted again if the row can't take it.

/**
 * Adds a file with its title. Only in Persian, as a lab: a new row needs the text every language falls back to.
 *
 * @throws When the bucket or the database fails.
 */
async function addFileRow({
  db,
  locale,
  departmentId,
  title,
  file,
  formats,
  max,
  insert,
  logged,
}: {
  db: Database;
  locale: Locale;
  departmentId: string;
  title: string;
  file: File;
  formats: readonly FileFormat[];
  max: number;
  /** Writes the row, and says whether the department exists. */
  insert: (input: {
    tx: Database;
    stored: Extract<StoredFile, { kind: "ok" }>;
    title: { [baseLocale]: string };
  }) => Promise<boolean>;
  logged: Record<string, unknown>;
}): Promise<EditResult> {
  const cleaned = cleanText({ value: title });
  if (locale !== baseLocale) return { kind: "invalid", message: m.edit_persian_first() };
  if (!cleaned) return { kind: "invalid", message: m.edit_required() };
  if (cleaned.length > max) return { kind: "invalid", message: m.edit_too_long({ max }) };

  const stored = await storeFile({ file, formats });
  if (stored.kind === "invalid") return stored;

  const added = await db
    .transaction(async (tx) => {
      if (!(await insert({ tx, stored, title: { [baseLocale]: cleaned } }))) return false;
      await touchDepartment({ db: tx, id: departmentId });
      return true;
    })
    .catch(async (error: unknown) => {
      await discardFile(stored.key);
      throw error;
    });
  if (!added) {
    await discardFile(stored.key);
    return { kind: "not-found" };
  }

  log.info({ ...logged, departmentId, title: cleaned, key: stored.key }, "department file added");
  return { kind: "success" };
}

export function addDepartmentDocument({
  db,
  userId,
  locale,
  departmentId,
  degree,
  title,
  file,
}: {
  db: Database;
  userId: string;
  locale: Locale;
  departmentId: string;
  degree: Degree;
  title: string;
  file: File;
}): Promise<EditResult> {
  return addFileRow({
    db,
    locale,
    departmentId,
    title,
    file,
    formats: DOCUMENT_FORMATS,
    max: DEPARTMENT_EDIT_FIELDS["document.title"].max,
    logged: { userId, degree },
    insert: ({ tx, stored, title: text }) =>
      insertDocumentAtEnd({
        db: tx,
        values: {
          departmentId,
          degree,
          title: text,
          files: [{ title: FIRST_FILE_TITLE, url: stored.key, format: stored.format }],
        },
      }),
  });
}

export function addDepartmentLabFile({
  db,
  userId,
  locale,
  departmentId,
  title,
  file,
}: {
  db: Database;
  userId: string;
  locale: Locale;
  departmentId: string;
  title: string;
  file: File;
}): Promise<EditResult> {
  return addFileRow({
    db,
    locale,
    departmentId,
    title,
    file,
    formats: LAB_FILE_FORMATS,
    max: DEPARTMENT_EDIT_FIELDS["labFile.title"].max,
    logged: { userId },
    insert: ({ tx, stored, title: text }) =>
      insertLabFileAtEnd({ db: tx, values: { departmentId, title: text, url: stored.key, format: stored.format } }),
  });
}

/*===== Remove a Row =====*/

/** Deletes a row with `remove`, moves «last updated», and deletes its files once that's saved. */
async function removeFileRow({
  db,
  userId,
  id,
  remove,
}: {
  db: Database;
  userId: string;
  id: string;
  remove: (tx: Database) => Promise<{ departmentId: string; urls: string[] } | undefined>;
}): Promise<{ kind: "success" } | { kind: "not-found" }> {
  const removed = await db.transaction(async (tx) => {
    const row = await remove(tx);
    if (row) await touchDepartment({ db: tx, id: row.departmentId });
    return row;
  });
  if (!removed) return { kind: "not-found" };

  for (const url of removed.urls) await discardFile(url);
  log.info({ userId, id, ...removed }, "department file row removed");
  return { kind: "success" };
}

export function removeDepartmentDocument(input: { db: Database; userId: string; id: string }) {
  return removeFileRow({
    ...input,
    remove: async (tx) => {
      const row = await deleteDocument({ db: tx, id: input.id });
      return row && { departmentId: row.departmentId, urls: row.files.map((file) => file.url) };
    },
  });
}

export function removeDepartmentLabFile(input: { db: Database; userId: string; id: string }) {
  return removeFileRow({
    ...input,
    remove: async (tx) => {
      const row = await deleteLabFile({ db: tx, id: input.id });
      return row && { departmentId: row.departmentId, urls: [row.url] };
    },
  });
}

/** A track goes from everywhere the page shows it. */
export function removeDepartmentTrack(input: { db: Database; userId: string; id: string }) {
  return removeFileRow({
    ...input,
    remove: async (tx) => {
      const row = await deleteTrack({ db: tx, id: input.id });
      return row && { departmentId: row.departmentId, urls: row.files.map((file) => file.url) };
    },
  });
}
