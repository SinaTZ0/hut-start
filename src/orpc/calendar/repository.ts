import { and, asc, count, eq, max, min, ne, sql } from "drizzle-orm";

import type { Database } from "#/db/client.server";
import { semester, semesterDate, semesterRule } from "#/db/schema";

/*===== Types =====*/
export type SemesterRecord = typeof semester.$inferSelect;
export type SemesterDateRecord = typeof semesterDate.$inferSelect;
export type SemesterRuleRecord = typeof semesterRule.$inferSelect;
export type NewSemesterDate = Omit<typeof semesterDate.$inferInsert, "id" | "semesterId" | "ruleId" | "position"> & {
  /** Its rule's place in `rules`. */
  rule: number | null;
};

/*===== Reads =====*/
export function findSemesters({ db }: { db: Database }): Promise<SemesterRecord[]> {
  return db.select().from(semester);
}

/** Each semester's number of dates, first start and latest end, by semester id. */
export async function dateSpans({
  db,
}: {
  db: Database;
}): Promise<Map<string, { dates: number; start: string | null; end: string | null }>> {
  const rows = await db
    .select({
      semesterId: semesterDate.semesterId,
      dates: count(),
      start: min(semesterDate.start),
      end: max(sql<string>`coalesce(${semesterDate.end}, ${semesterDate.start})`),
    })
    .from(semesterDate)
    .groupBy(semesterDate.semesterId);
  return new Map(rows.map(({ semesterId, ...span }) => [semesterId, span]));
}

/**
 * One semester. `lock` holds its row until the transaction ends, so a save compares and writes without another save in
 * between.
 */
export async function findSemester({
  db,
  id,
  lock = false,
}: {
  db: Database;
  id: string;
  lock?: boolean;
}): Promise<SemesterRecord | null> {
  const query = db.select().from(semester).where(eq(semester.id, id));
  const [row] = await (lock ? query.for("update") : query);
  return row ?? null;
}

export async function findCurrentSemester({ db }: { db: Database }): Promise<SemesterRecord | null> {
  const [row] = await db.select().from(semester).where(eq(semester.current, true));
  return row ?? null;
}

/** Whether another semester has this portal code. */
export async function codeTaken({ db, code, except }: { db: Database; code: number; except?: string }) {
  const rows = await db
    .select({ id: semester.id })
    .from(semester)
    .where(except ? and(eq(semester.code, code), ne(semester.id, except)) : eq(semester.code, code))
    .limit(1);
  return rows.length > 0;
}

export function findRules({ db, semesterId }: { db: Database; semesterId: string }): Promise<SemesterRuleRecord[]> {
  return db
    .select()
    .from(semesterRule)
    .where(eq(semesterRule.semesterId, semesterId))
    .orderBy(asc(semesterRule.position));
}

/** A semester's dates by start; dates that start the same day in the admin's order. */
export function findDates({ db, semesterId }: { db: Database; semesterId: string }): Promise<SemesterDateRecord[]> {
  return db
    .select()
    .from(semesterDate)
    .where(eq(semesterDate.semesterId, semesterId))
    .orderBy(asc(semesterDate.start), asc(semesterDate.position));
}

/*===== Writes =====*/
export async function insertSemester({
  db,
  values,
}: {
  db: Database;
  values: typeof semester.$inferInsert;
}): Promise<string> {
  const [row] = await db.insert(semester).values(values).returning({ id: semester.id });
  if (!row) throw new Error("semester insert returned no row");
  return row.id;
}

export async function updateSemester({
  db,
  id,
  values,
}: {
  db: Database;
  id: string;
  values: Partial<Pick<SemesterRecord, "name" | "code" | "entryYears" | "sourceHref" | "updatedAt">>;
}): Promise<void> {
  await db.update(semester).set(values).where(eq(semester.id, id));
}

/**
 * Replaces a semester's rules and dates, each in its order. The dates go first: they point at the rules, by place in
 * `rules` here and by id once stored.
 */
export async function replaceContents({
  db,
  semesterId,
  rules,
  dates,
}: {
  db: Database;
  semesterId: string;
  rules: SemesterRuleRecord["text"][];
  dates: NewSemesterDate[];
}): Promise<void> {
  await db.delete(semesterDate).where(eq(semesterDate.semesterId, semesterId));
  await db.delete(semesterRule).where(eq(semesterRule.semesterId, semesterId));

  const ruleIds =
    rules.length === 0
      ? []
      : (
          await db
            .insert(semesterRule)
            .values(rules.map((text, position) => ({ semesterId, text, position })))
            .returning({ id: semesterRule.id, position: semesterRule.position })
        )
          .toSorted((a, b) => a.position - b.position)
          .map((row) => row.id);

  if (dates.length === 0) return;
  await db.insert(semesterDate).values(
    dates.map(({ rule, ...date }, position) => ({
      ...date,
      semesterId,
      ruleId: rule === null ? null : (ruleIds[rule] ?? null),
      position,
    })),
  );
}

/**
 * Makes one semester the current one. The old one is cleared first: the unique index allows one current semester, and
 * it's checked after each statement.
 */
export async function setCurrent({ db, id }: { db: Database; id: string }): Promise<void> {
  await db.update(semester).set({ current: false }).where(eq(semester.current, true));
  await db.update(semester).set({ current: true }).where(eq(semester.id, id));
}

/** Removes a semester; its dates and rules go with it (`on delete cascade`). */
export async function deleteSemester({ db, id }: { db: Database; id: string }): Promise<void> {
  await db.delete(semester).where(eq(semester.id, id));
}
