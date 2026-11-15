import type { Database } from "#/db/client.server";
import type { LocalizedText } from "#/lib/localized-text";
import { localize } from "#/lib/localized-text";
import { createLogger } from "#/lib/logger.server";
import { cohortText, isoToJalali, jalaliToIso, type JDate } from "#/lib/university/semester";
import { oneOf } from "#/orpc/allowed-values";
import { CALENDAR_KINDS } from "#/orpc/calendar/constants";
import type {
  AdminSemester,
  AdminSemesterSummary,
  CalendarEvent,
  CurrentSemester,
  SemesterInput,
} from "#/orpc/calendar/contract";
import {
  codeTaken,
  dateSpans,
  deleteSemester,
  findCurrentSemester,
  findDates,
  findRules,
  findSemester,
  findSemesters,
  insertSemester,
  type NewSemesterDate,
  replaceContents,
  type SemesterDateRecord,
  type SemesterRecord,
  type SemesterRuleRecord,
  setCurrent,
  updateSemester,
} from "#/orpc/calendar/repository";
import { m } from "#/paraglide/messages";

const log = createLogger("calendar");

/*===== Outcomes =====*/
type NotFound = { kind: "not-found" };
type Changed = { kind: "changed" };
type Done = { kind: "success" };
/** The current semester, which the site can't do without. */
type IsCurrent = { kind: "current" };
/** A value the database refuses, with its message by field path. */
type Invalid = { kind: "invalid"; fields: Record<string, string> };

/*===== Helpers =====*/

const asKind = (value: string) => oneOf({ allowed: CALENDAR_KINDS, value, what: "calendar kind" });

/** The stored form of a text the admin typed: an empty English is left out, so `/en` shows the Persian. */
function storedText(text: { fa: string; en?: string | undefined }): LocalizedText {
  return text.en ? { fa: text.fa, en: text.en } : { fa: text.fa };
}

/** Each rule's place in the list, by its id: what a date points at. */
const rulePlaces = (rules: SemesterRuleRecord[]) => new Map(rules.map((rule, at) => [rule.id, at]));

/** A key for a new date: unique enough within its semester, and readable in a UID. */
const newDateKey = () => `date-${crypto.randomUUID().slice(0, 8)}`;

/** The rows of a semester's contents, read in one go. */
async function contentsOf({ db, semesterId }: { db: Database; semesterId: string }) {
  const [rules, dates] = await Promise.all([findRules({ db, semesterId }), findDates({ db, semesterId })]);
  return { rules, dates };
}

/*===== Current Semester =====*/
/** The semester the site shows, in the request's language; null on a server whose calendar was never loaded. */
export async function getCurrentSemester({ db }: { db: Database }): Promise<CurrentSemester | null> {
  const current = await findCurrentSemester({ db });
  if (!current) return null;
  const { rules, dates } = await contentsOf({ db, semesterId: current.id });
  const places = rulePlaces(rules);
  const first = current.entryYears[0] ?? 0;

  const events = dates.map<CalendarEvent>((date) => {
    const rule = date.ruleId ? places.get(date.ruleId) : undefined;
    return {
      id: date.key,
      label: localize(date.label),
      kind: asKind(date.kind),
      ...(date.entryYears.length > 0 && { cohort: cohortText({ years: date.entryYears, first }) }),
      entryYears: date.entryYears,
      ...(rule !== undefined && { rule }),
      start: isoToJalali(date.start) as [number, number, number],
      ...(date.end && { end: isoToJalali(date.end) as [number, number, number] }),
      milestone: date.milestone,
    };
  });

  return {
    name: localize(current.name),
    code: current.code,
    entryYears: current.entryYears,
    sourceHref: current.sourceHref,
    events,
    rules: rules.map((rule) => localize(rule.text)),
  };
}

/*===== Admin: Read =====*/

const asTuple = (date: JDate) => [...date] as [number, number, number];

export async function listSemesters({ db }: { db: Database }): Promise<{ semesters: AdminSemesterSummary[] }> {
  const [semesters, spans] = await Promise.all([findSemesters({ db }), dateSpans({ db })]);
  return {
    semesters: semesters
      .toSorted((a, b) => b.code - a.code)
      .flatMap((semester) => {
        const span = spans.get(semester.id);
        // A semester is never saved without dates; one without (a row added by hand) has nothing to list.
        if (!span?.start || !span.end) return [];
        return [
          {
            id: semester.id,
            name: semester.name,
            code: semester.code,
            current: semester.current,
            dates: span.dates,
            start: asTuple(isoToJalali(span.start)),
            end: asTuple(isoToJalali(span.end)),
          },
        ];
      }),
  };
}

function toAdminSemester({
  semester,
  rules,
  dates,
}: {
  semester: SemesterRecord;
  rules: SemesterRuleRecord[];
  dates: SemesterDateRecord[];
}): AdminSemester {
  const places = rulePlaces(rules);
  return {
    id: semester.id,
    name: semester.name,
    code: semester.code,
    entryYears: semester.entryYears,
    sourceHref: semester.sourceHref,
    current: semester.current,
    updatedAt: semester.updatedAt,
    dates: dates.map((date) => ({
      key: date.key,
      label: date.label,
      kind: asKind(date.kind),
      entryYears: date.entryYears,
      rule: date.ruleId ? (places.get(date.ruleId) ?? null) : null,
      start: asTuple(isoToJalali(date.start)),
      end: date.end ? asTuple(isoToJalali(date.end)) : null,
      milestone: date.milestone,
    })),
    rules: rules.map((rule) => ({ text: rule.text })),
  };
}

export async function getSemester({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<{ kind: "success"; semester: AdminSemester } | NotFound> {
  const semester = await findSemester({ db, id });
  if (!semester) return { kind: "not-found" };
  return { kind: "success", semester: toAdminSemester({ semester, ...(await contentsOf({ db, semesterId: id })) }) };
}

/*===== Admin: Changes =====*/

const codeTakenFields = () => ({ code: m.calendar_admin_error_code_taken() });

/**
 * A new semester as a copy of the current one, under its own name and code. It keeps the dates' keys, which with the
 * new code make new UIDs in `/calendar.ics`. `not-found` when no semester is current.
 */
export async function createSemester({
  db,
  userId,
  name,
  code,
}: {
  db: Database;
  userId: string;
  name: { fa: string; en?: string | undefined };
  code: number;
}): Promise<{ kind: "success"; id: string } | NotFound | Invalid> {
  const outcome = await db.transaction(async (tx) => {
    const current = await findCurrentSemester({ db: tx });
    if (!current) return { kind: "not-found" } as const;
    if (await codeTaken({ db: tx, code })) return { kind: "invalid", fields: codeTakenFields() } as const;

    const id = await insertSemester({
      db: tx,
      values: { name: storedText(name), code, entryYears: current.entryYears, sourceHref: current.sourceHref },
    });
    const { rules, dates } = await contentsOf({ db: tx, semesterId: current.id });
    const places = rulePlaces(rules);
    await replaceContents({
      db: tx,
      semesterId: id,
      rules: rules.map((rule) => rule.text),
      dates: dates.map(({ id: _id, semesterId: _semester, ruleId, position: _position, ...date }) => ({
        ...date,
        rule: ruleId ? (places.get(ruleId) ?? null) : null,
      })),
    });
    return { kind: "success", id } as const;
  });

  if (outcome.kind === "success") log.info({ userId, semesterId: outcome.id, code }, "semester created");
  return outcome;
}

/**
 * Saves a semester whole: its name, code, entry years, link, dates and rules. Refused as `changed` when the semester
 * isn't the version the admin's page read, so a save from another tab is never overwritten unseen.
 */
export async function saveSemester({
  db,
  userId,
  input,
}: {
  db: Database;
  userId: string;
  input: SemesterInput;
}): Promise<{ kind: "success"; semester: AdminSemester } | NotFound | Changed | Invalid> {
  const outcome = await db.transaction(async (tx) => {
    const stored = await findSemester({ db: tx, id: input.id, lock: true });
    if (!stored) return { kind: "not-found" } as const;
    // Compared as read back, at the millisecond a `Date` keeps: Postgres keeps microseconds.
    if (stored.updatedAt.getTime() !== input.updatedAt.getTime()) return { kind: "changed" } as const;
    if (await codeTaken({ db: tx, code: input.code, except: input.id })) {
      return { kind: "invalid", fields: codeTakenFields() } as const;
    }

    await updateSemester({
      db: tx,
      id: input.id,
      values: {
        name: storedText(input.name),
        code: input.code,
        entryYears: input.entryYears.toSorted((a, b) => a - b),
        sourceHref: input.sourceHref,
        updatedAt: new Date(),
      },
    });

    // A key the page sent twice (a pasted row) is kept by the first; the other gets a new one.
    const keys = new Set<string>();
    const dates = input.dates.map<NewSemesterDate>((date) => {
      const key = date.key && !keys.has(date.key) ? date.key : newDateKey();
      keys.add(key);
      return {
        key,
        label: storedText(date.label),
        kind: date.kind,
        entryYears: date.entryYears.toSorted((a, b) => a - b),
        rule: date.rule,
        start: jalaliToIso(date.start),
        end: date.end ? jalaliToIso(date.end) : null,
        milestone: date.milestone,
      };
    });
    await replaceContents({
      db: tx,
      semesterId: input.id,
      rules: input.rules.map((rule) => storedText(rule.text)),
      dates,
    });

    const saved = await findSemester({ db: tx, id: input.id });
    if (!saved) return { kind: "not-found" } as const;
    return {
      kind: "success",
      semester: toAdminSemester({ semester: saved, ...(await contentsOf({ db: tx, semesterId: input.id })) }),
    } as const;
  });

  if (outcome.kind === "success") {
    log.info({ userId, semesterId: input.id, dates: input.dates.length }, "semester saved");
  }
  return outcome;
}

/** Shows a semester on the site in place of the current one. */
export async function makeCurrent({
  db,
  userId,
  id,
}: {
  db: Database;
  userId: string;
  id: string;
}): Promise<Done | NotFound> {
  const outcome = await db.transaction(async (tx) => {
    const semester = await findSemester({ db: tx, id, lock: true });
    if (!semester) return { kind: "not-found" } as const;
    if (!semester.current) await setCurrent({ db: tx, id });
    return { kind: "success" } as const;
  });
  if (outcome.kind === "success") log.info({ userId, semesterId: id }, "semester made current");
  return outcome;
}

/** Removes a semester that isn't current, with its dates and rules. */
export async function removeSemester({
  db,
  userId,
  id,
}: {
  db: Database;
  userId: string;
  id: string;
}): Promise<Done | NotFound | IsCurrent> {
  const outcome = await db.transaction(async (tx) => {
    const semester = await findSemester({ db: tx, id, lock: true });
    if (!semester) return { kind: "not-found" } as const;
    if (semester.current) return { kind: "current" } as const;
    await deleteSemester({ db: tx, id });
    return { kind: "success" } as const;
  });
  if (outcome.kind === "success") log.info({ userId, semesterId: id }, "semester removed");
  return outcome;
}
