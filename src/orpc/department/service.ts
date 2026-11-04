import { z } from "zod";

import type { Database } from "#/db/client.server";
import { toLatinDigits } from "#/lib/digits";
import type { LocalizedText } from "#/lib/localized-text";
import { createLogger } from "#/lib/logger.server";
import { normalizePersianText } from "#/lib/persian-text";
import {
  ACADEMIC_RANKS,
  type AcademicRank,
  DEPARTMENT_SLUG_PATTERN,
  type DepartmentEditTarget,
  type DepartmentTextTarget,
  MEMBER_RANK_TARGET,
  type MemberContactTarget,
  STUDENT_COUNT_TARGET,
} from "#/orpc/department/constants";
import type { Department, DepartmentSummary } from "#/orpc/department/contract";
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
  lockMemberContact,
  lockMemberRank,
  lockStudentCount,
  lockTextField,
  touchDepartment,
  writeMemberContact,
  writeMemberRank,
  writeStudentCount,
  writeTextField,
} from "#/orpc/department/repository";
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

/*===== Editing =====*/
// There's no audit table yet: each write logs who changed what, from what, which is also how a mistake gets restored.

type EditResult = { kind: "success" } | { kind: "not-found" } | { kind: "invalid"; message: string };

const NAME_MAX_LENGTH = 120;
const STUDENT_COUNT_MAX = 1_000_000;

const TEXT_RULES: Record<DepartmentTextTarget, { required: boolean; max: number; multiline?: boolean }> = {
  "department.quote": { required: false, max: 500 },
  "department.intro": { required: true, max: 8000, multiline: true },
  "member.name": { required: true, max: NAME_MAX_LENGTH },
  "member.jobTitle": { required: false, max: NAME_MAX_LENGTH },
  "member.office": { required: false, max: NAME_MAX_LENGTH },
  "field.name": { required: true, max: NAME_MAX_LENGTH },
  "field.summary": { required: true, max: 1000 },
  "lab.name": { required: true, max: NAME_MAX_LENGTH },
  "document.title": { required: true, max: 200 },
};

/** Normalizes typed text. Line breaks only survive where they mean something; a paste into a title loses them. */
function cleanText({ value, multiline = false }: { value: string; multiline?: boolean }): string {
  return normalizePersianText(multiline ? value : value.replace(/\s*\n\s*/g, " "));
}

/**
 * The stored text after writing `value` in `locale`; the other language is kept.
 *
 * Persian is the fallback every other language reads, so it can't go missing while anything else remains: emptying it
 * empties an optional field whole and is refused on a required one, and a translation needs Persian to sit beside.
 * Emptying a translation removes it, so the Persian shows again.
 */
function nextText({
  current,
  locale,
  value,
  required,
}: {
  current: LocalizedText | null;
  locale: Locale;
  value: string;
  required: boolean;
}): { kind: "ok"; text: LocalizedText | null } | { kind: "invalid"; message: string } {
  if (locale === baseLocale) {
    if (value) return { kind: "ok", text: { ...current, [baseLocale]: value } };
    return required ? { kind: "invalid", message: m.department_edit_required() } : { kind: "ok", text: null };
  }

  if (!current) {
    return value ? { kind: "invalid", message: m.department_edit_persian_first() } : { kind: "ok", text: null };
  }
  if (value) return { kind: "ok", text: { ...current, [locale]: value } };
  const { [locale]: _removed, ...rest } = current;
  return { kind: "ok", text: rest as LocalizedText };
}

function editText({
  db,
  userId,
  locale,
  target,
  id,
  value,
}: {
  db: Database;
  userId: string;
  locale: Locale;
  target: DepartmentTextTarget;
  id: string;
  value: string;
}): Promise<EditResult> {
  const rules = TEXT_RULES[target];
  const cleaned = cleanText({ value, multiline: rules.multiline });
  if (cleaned.length > rules.max) {
    return Promise.resolve({ kind: "invalid", message: m.department_edit_too_long({ max: rules.max }) });
  }

  return db.transaction(async (tx) => {
    const field = await lockTextField({ db: tx, target, id });
    if (!field) return { kind: "not-found" };

    const next = nextText({ current: field.text, locale, value: cleaned, required: rules.required });
    if (next.kind === "invalid") return next;
    if (JSON.stringify(next.text) === JSON.stringify(field.text)) return { kind: "success" };

    await writeTextField({ db: tx, target, id, text: next.text });
    await touchDepartment({ db: tx, id: field.departmentId });
    log.info({ userId, target, id, locale, before: field.text, after: next.text }, "department text edited");
    return { kind: "success" };
  });
}

function editStudentCount({
  db,
  userId,
  id,
  value,
}: {
  db: Database;
  userId: string;
  id: string;
  value: string;
}): Promise<EditResult> {
  const digits = toLatinDigits(value.trim());
  const studentCount = Number(digits);
  // At least 1, because the page hides a figure of zero: the number would be gone with no place left to fix it.
  if (!/^\d+$/.test(digits) || studentCount < 1 || studentCount > STUDENT_COUNT_MAX) {
    return Promise.resolve({ kind: "invalid", message: m.department_edit_student_count() });
  }

  return db.transaction(async (tx) => {
    const current = await lockStudentCount({ db: tx, id });
    if (!current) return { kind: "not-found" };
    if (current.studentCount === studentCount) return { kind: "success" };

    await writeStudentCount({ db: tx, id, studentCount });
    await touchDepartment({ db: tx, id });
    log.info(
      { userId, target: STUDENT_COUNT_TARGET, id, before: current.studentCount, after: studentCount },
      "department student count edited",
    );
    return { kind: "success" };
  });
}

const PHONE_SEPARATORS = /[\s\-()]/g;
const PHONE_FORMAT = /^0\d{10}$/;
const EMAIL_FORMAT = z.email().max(254);

const CONTACT_RULES: Record<
  MemberContactTarget,
  { clean: (value: string) => string; isValid: (value: string) => boolean; message: () => string }
> = {
  // The page shows «۰۸۱-۳۸۴۱۱۵۲۶» and links to `tel:08138411526`, so what's typed comes back to the stored digits.
  "member.phone": {
    clean: (value) => toLatinDigits(value).replace(PHONE_SEPARATORS, ""),
    isValid: (value) => PHONE_FORMAT.test(value),
    message: m.department_edit_phone,
  },
  // Byte-exact apart from the trim: no Persian text normalization.
  "member.email": {
    clean: (value) => value.trim(),
    isValid: (value) => EMAIL_FORMAT.safeParse(value).success,
    message: m.form_error_email_invalid,
  },
};

/** Changes a member's phone or email. Empty clears it, since a member may publish neither. */
function editMemberContact({
  db,
  userId,
  target,
  id,
  value,
}: {
  db: Database;
  userId: string;
  target: MemberContactTarget;
  id: string;
  value: string;
}): Promise<EditResult> {
  const rules = CONTACT_RULES[target];
  const cleaned = rules.clean(value);
  if (cleaned && !rules.isValid(cleaned)) return Promise.resolve({ kind: "invalid", message: rules.message() });
  const next = cleaned || null;

  return db.transaction(async (tx) => {
    const current = await lockMemberContact({ db: tx, target, id });
    if (!current) return { kind: "not-found" };
    if (current.value === next) return { kind: "success" };

    await writeMemberContact({ db: tx, target, id, value: next });
    await touchDepartment({ db: tx, id: current.departmentId });
    log.info({ userId, target, id, before: current.value, after: next }, "department member contact edited");
    return { kind: "success" };
  });
}

/** Changes a faculty member's rank. The page's tabs, counts and order follow from it. */
function editMemberRank({
  db,
  userId,
  id,
  value,
}: {
  db: Database;
  userId: string;
  id: string;
  value: string;
}): Promise<EditResult> {
  if (!ACADEMIC_RANKS.includes(value as AcademicRank)) {
    return Promise.resolve({ kind: "invalid", message: m.department_edit_failed() });
  }
  const rank = value as AcademicRank;

  return db.transaction(async (tx) => {
    const current = await lockMemberRank({ db: tx, id });
    if (!current) return { kind: "not-found" };
    if (current.rank === rank) return { kind: "success" };

    await writeMemberRank({ db: tx, id, rank });
    await touchDepartment({ db: tx, id: current.departmentId });
    log.info(
      { userId, target: MEMBER_RANK_TARGET, id, before: current.rank, after: rank },
      "department member rank edited",
    );
    return { kind: "success" };
  });
}

/** Changes one text, the student count, or a member's phone, email or rank. An unchanged value writes nothing, so «last updated» stays. */
export function editDepartmentField({
  target,
  ...rest
}: {
  db: Database;
  userId: string;
  locale: Locale;
  target: DepartmentEditTarget;
  id: string;
  value: string;
}): Promise<EditResult> {
  if (target === STUDENT_COUNT_TARGET) return editStudentCount(rest);
  if (target === MEMBER_RANK_TARGET) return editMemberRank(rest);
  if (target === "member.phone" || target === "member.email") return editMemberContact({ ...rest, target });
  return editText({ ...rest, target });
}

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
  const rules = TEXT_RULES["lab.name"];
  const cleaned = cleanText({ value: name });
  if (locale !== baseLocale) return Promise.resolve({ kind: "invalid", message: m.department_edit_persian_first() });
  if (!cleaned) return Promise.resolve({ kind: "invalid", message: m.department_edit_required() });
  if (cleaned.length > rules.max) {
    return Promise.resolve({ kind: "invalid", message: m.department_edit_too_long({ max: rules.max }) });
  }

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
