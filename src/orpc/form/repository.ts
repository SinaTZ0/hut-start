import { and, count, desc, eq, getTableColumns, inArray, isNull, sql } from "drizzle-orm";

import type { Database } from "#/db/client.server";
import { form, formSubmission, formVersion } from "#/db/schema";
import type { FormContent } from "#/orpc/form/content";

/*===== Types =====*/
export type FormRecord = typeof form.$inferSelect;
export type FormVersionRecord = typeof formVersion.$inferSelect;
export type FormSubmissionRecord = typeof formSubmission.$inferSelect;

/** A form with what visitors get and how many answered. */
export type FormWithVersion = FormRecord & {
  currentContent: FormContent | null;
  versionNumber: number | null;
  answerCount: number;
};

/*===== Forms =====*/
const ANSWER_COUNT = sql<number>`(select count(*) from ${formSubmission} where ${formSubmission.formId} = ${form.id})`
  .mapWith(Number)
  .as("answer_count");

const formWithVersion = {
  ...getTableColumns(form),
  currentContent: formVersion.content,
  versionNumber: formVersion.number,
  answerCount: ANSWER_COUNT,
};

/** Every form the admin hasn't deleted, newest first. */
export function findForms({ db }: { db: Database }): Promise<FormWithVersion[]> {
  return db
    .select(formWithVersion)
    .from(form)
    .leftJoin(formVersion, eq(form.currentVersionId, formVersion.id))
    .where(isNull(form.deletedAt))
    .orderBy(desc(form.createdAt));
}

/** A form the admin hasn't deleted. */
export async function findForm({ db, id }: { db: Database; id: string }): Promise<FormWithVersion | undefined> {
  const [row] = await db
    .select(formWithVersion)
    .from(form)
    .leftJoin(formVersion, eq(form.currentVersionId, formVersion.id))
    .where(and(eq(form.id, id), isNull(form.deletedAt)))
    .limit(1);
  return row;
}

/** The form at an address, deleted or not (a deleted one still answers its old links), with what visitors get. */
export async function findFormBySlug({
  db,
  slug,
}: {
  db: Database;
  slug: string;
}): Promise<(FormRecord & { current: FormVersionRecord | null }) | undefined> {
  const [row] = await db
    .select({ form, current: formVersion })
    .from(form)
    .leftJoin(formVersion, eq(form.currentVersionId, formVersion.id))
    .where(eq(form.slug, slug))
    .limit(1);
  return row && { ...row.form, current: row.current };
}

/** The form, locked until the transaction ends, so a publish and anything racing it happen one after the other. */
export async function lockForm({ db, id }: { db: Database; id: string }): Promise<FormRecord | undefined> {
  const [row] = await db
    .select()
    .from(form)
    .where(and(eq(form.id, id), isNull(form.deletedAt)))
    .limit(1)
    .for("update");
  return row;
}

/** Inserts a form. A taken slug fails on its unique index. */
export async function insertForm({
  db,
  values,
}: {
  db: Database;
  values: Pick<typeof form.$inferInsert, "slug" | "content">;
}): Promise<FormRecord> {
  const [row] = await db.insert(form).values(values).returning();
  if (!row) throw new Error("insertForm: insert returned no row");
  return row;
}

/**
 * Saves the working copy if the form is still at `version`. One statement, so two tabs saving at once can't both win.
 *
 * @returns The saved form, or undefined when it's unknown, deleted, or has moved on.
 */
export async function saveFormContent({
  db,
  id,
  version,
  content,
}: {
  db: Database;
  id: string;
  version: number;
  content: FormContent;
}): Promise<FormRecord | undefined> {
  const [row] = await db
    .update(form)
    .set({ content, version: version + 1 })
    .where(and(eq(form.id, id), eq(form.version, version), isNull(form.deletedAt)))
    .returning();
  return row;
}

export async function updateForm({
  db,
  id,
  values,
}: {
  db: Database;
  id: string;
  values: Partial<
    Pick<typeof form.$inferInsert, "content" | "currentVersionId" | "opensAt" | "closesAt" | "deletedAt" | "version">
  >;
}): Promise<FormRecord> {
  const [row] = await db.update(form).set(values).where(eq(form.id, id)).returning();
  if (!row) throw new Error(`updateForm: form ${id} not found`);
  return row;
}

/** Deletes a form for good. Only for one never published: nothing can link to it, and it has no answers. */
export async function deleteFormRow({ db, id }: { db: Database; id: string }): Promise<void> {
  await db.delete(form).where(eq(form.id, id));
}

/*===== Versions =====*/

/** A form's versions, newest first. */
export function findVersions({ db, formId }: { db: Database; formId: string }): Promise<FormVersionRecord[]> {
  return db.select().from(formVersion).where(eq(formVersion.formId, formId)).orderBy(desc(formVersion.number));
}

export function findVersionsByIds({ db, ids }: { db: Database; ids: string[] }): Promise<FormVersionRecord[]> {
  if (ids.length === 0) return Promise.resolve([]);
  return db.select().from(formVersion).where(inArray(formVersion.id, ids));
}

export async function insertVersion({
  db,
  values,
}: {
  db: Database;
  values: Pick<typeof formVersion.$inferInsert, "formId" | "number" | "content" | "publishedAt">;
}): Promise<FormVersionRecord> {
  const [row] = await db.insert(formVersion).values(values).returning();
  if (!row) throw new Error("insertVersion: insert returned no row");
  return row;
}

/** Rewrites a version that has no answers yet: before its first answer, nothing reads it but the form page. */
export async function replaceVersionContent({
  db,
  id,
  content,
  publishedAt,
}: {
  db: Database;
  id: string;
  content: FormContent;
  publishedAt: Date;
}): Promise<void> {
  await db.update(formVersion).set({ content, publishedAt }).where(eq(formVersion.id, id));
}

/*===== Submissions =====*/

export async function insertSubmission({
  db,
  values,
}: {
  db: Database;
  values: Pick<typeof formSubmission.$inferInsert, "formId" | "versionId" | "trackingCode" | "answers">;
}): Promise<FormSubmissionRecord> {
  const [row] = await db.insert(formSubmission).values(values).returning();
  if (!row) throw new Error("insertSubmission: insert returned no row");
  return row;
}

export async function versionHasAnswers({ db, versionId }: { db: Database; versionId: string }): Promise<boolean> {
  const [row] = await db
    .select({ id: formSubmission.id })
    .from(formSubmission)
    .where(eq(formSubmission.versionId, versionId))
    .limit(1);
  return Boolean(row);
}

/** How many answers each version got. */
export async function countAnswersByVersion({
  db,
  formId,
}: {
  db: Database;
  formId: string;
}): Promise<Map<string, number>> {
  const rows = await db
    .select({ versionId: formSubmission.versionId, count: count() })
    .from(formSubmission)
    .where(eq(formSubmission.formId, formId))
    .groupBy(formSubmission.versionId);
  return new Map(rows.map((row) => [row.versionId, row.count]));
}

/** Newest first, a page at a time. */
export function findSubmissions({
  db,
  formId,
  limit,
  offset = 0,
}: {
  db: Database;
  formId: string;
  limit?: number;
  offset?: number;
}): Promise<FormSubmissionRecord[]> {
  const query = db
    .select()
    .from(formSubmission)
    .where(eq(formSubmission.formId, formId))
    .orderBy(desc(formSubmission.createdAt), desc(formSubmission.id))
    .offset(offset);
  return limit === undefined ? query : query.limit(limit);
}

/*===== Results =====*/
// Counted in Postgres over the jsonb, so a chart never loads every answer into the server (the plan's Storage). Each
// query reads one form's answers, through `form_submission_form_id_created_at_idx`.

/** Answers per day in Iran. Stored times are UTC. */
export async function countAnswersPerDay({
  db,
  formId,
}: {
  db: Database;
  formId: string;
}): Promise<{ day: string; count: number }[]> {
  const day = sql<string>`((${formSubmission.createdAt} at time zone 'UTC') at time zone 'Asia/Tehran')::date::text`;
  return db
    .select({ day, count: count() })
    .from(formSubmission)
    .where(eq(formSubmission.formId, formId))
    .groupBy(day)
    .orderBy(day);
}

/** How many answers have each question id. */
export async function countAnswered({ db, formId }: { db: Database; formId: string }): Promise<Map<string, number>> {
  const result = await db.execute<{ key: string; count: string }>(sql`
    select e.key, count(*) as count
    from ${formSubmission} s, jsonb_each(s.answers) e
    where s.form_id = ${formId}
    group by e.key`);
  return new Map(result.rows.map((row) => [row.key, Number(row.count)]));
}

/**
 * How often each single value was given, per question: an option id, a scale point, a date. A list (several choices) counts
 * each of its items.
 */
export async function countValues({
  db,
  formId,
  ids,
}: {
  db: Database;
  formId: string;
  ids: string[];
}): Promise<{ key: string; value: string; count: number }[]> {
  if (ids.length === 0) return [];
  const result = await db.execute<{ key: string; value: string; count: string }>(sql`
    select e.key, v.value, count(*) as count
    from ${formSubmission} s,
      jsonb_each(s.answers) e,
      jsonb_array_elements_text(case jsonb_typeof(e.value) when 'array' then e.value else jsonb_build_array(e.value) end) v(value)
    where s.form_id = ${formId} and e.key in ${ids}
    group by e.key, v.value`);
  return result.rows.map((row) => ({ key: row.key, value: row.value, count: Number(row.count) }));
}

/** The lowest, average and highest number given, per question. */
export async function numberStats({
  db,
  formId,
  ids,
}: {
  db: Database;
  formId: string;
  ids: string[];
}): Promise<Map<string, { lowest: number; average: number; highest: number }>> {
  if (ids.length === 0) return new Map();
  const result = await db.execute<{ key: string; lowest: string; average: string; highest: string }>(sql`
    select e.key, min(n) as lowest, avg(n) as average, max(n) as highest
    from ${formSubmission} s, jsonb_each(s.answers) e, lateral (select (e.value #>> '{}')::numeric as n) x
    where s.form_id = ${formId} and e.key in ${ids} and jsonb_typeof(e.value) = 'number'
    group by e.key`);
  return new Map(
    result.rows.map((row) => [
      row.key,
      { lowest: Number(row.lowest), average: Number(row.average), highest: Number(row.highest) },
    ]),
  );
}

/** The newest `limit` text answers per question. */
export async function latestTexts({
  db,
  formId,
  ids,
  limit,
}: {
  db: Database;
  formId: string;
  ids: string[];
  limit: number;
}): Promise<{ key: string; text: string; createdAt: Date }[]> {
  if (ids.length === 0) return [];
  // Milliseconds rather than the column, so the time doesn't depend on how the driver reads a raw query's `timestamp`.
  // Epoch of a zoneless `timestamp` reads it as UTC, which is how they're stored.
  const result = await db.execute<{ key: string; text: string; created_ms: string | number }>(sql`
    select key, text, extract(epoch from created_at) * 1000 as created_ms from (
      select e.key, e.value #>> '{}' as text, s.created_at,
        row_number() over (partition by e.key order by s.created_at desc, s.id desc) as rank
      from ${formSubmission} s, jsonb_each(s.answers) e
      where s.form_id = ${formId} and e.key in ${ids}
    ) ranked
    where rank <= ${limit}
    order by created_at desc`);
  return result.rows.map((row) => ({ key: row.key, text: row.text, createdAt: new Date(Number(row.created_ms)) }));
}
