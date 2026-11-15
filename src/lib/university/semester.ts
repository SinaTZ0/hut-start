/*===== Jalali Dates =====*/
// The academic calendar is set in the Jalali (Solar Hijri) calendar. These helpers do date arithmetic on it through
// the platform's `Intl` Persian calendar, so leap years follow the platform. They compute, never display: showing a
// date is `formatDate` / `formatDateRange` (src/lib/locale.ts). Every date is taken at UTC noon, so a time zone a few
// hours either side never moves it to another day.

/** A Jalali date as [year, month, day]. */
export type JDate = readonly [number, number, number];

import { toLatinDigits } from "#/lib/digits";
import { formatList, formatNumber, isoToDate } from "#/lib/locale";
import type { CalendarEvent } from "#/orpc/calendar/contract";
import { m } from "#/paraglide/messages";

const DAY_MS = 86_400_000;

// Latin digits and the Persian calendar in a fixed locale: these parts are parsed back into numbers, not shown.
const partsFormats = new Map<string, Intl.DateTimeFormat>();
function partsFormat(timeZone: string): Intl.DateTimeFormat {
  let format = partsFormats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      timeZone,
    });
    partsFormats.set(timeZone, format);
  }
  return format;
}

export function toJalali(date: Date, timeZone = "UTC"): JDate {
  const parts = Object.fromEntries(
    partsFormat(timeZone)
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return [Number(parts.year), Number(parts.month), Number(parts.day)];
}

/** Orders Jalali dates as plain numbers (YYYYMMDD). */
export const jKey = ([year, month, day]: JDate) => year * 10_000 + month * 100 + day;

/** The Gregorian `Date` (UTC noon) of a Jalali date. */
export function fromJalali(date: JDate): Date {
  const [year, month, day] = date;
  const dayOfYear = month <= 6 ? (month - 1) * 31 + day : 186 + (month - 7) * 30 + day;
  // 1 Farvardin falls on 20 or 21 March: start from 21 March and step at most a few days to the exact date.
  const guess = new Date(Date.UTC(year + 621, 2, 21 + dayOfYear - 1, 12));
  const target = jKey(date);
  for (let step = 0; step < 4; step++) {
    const key = jKey(toJalali(guess));
    if (key === target) break;
    guess.setUTCDate(guess.getUTCDate() + (key < target ? 1 : -1));
  }
  return guess;
}

/** A Jalali date as a calendar date (`2026-09-06`), the way it's stored. */
export function jalaliToIso(date: JDate): string {
  return fromJalali(date).toISOString().slice(0, 10);
}

/** A stored calendar date (`2026-09-06`) as a Jalali date. */
export function isoToJalali(iso: string): JDate {
  return toJalali(isoToDate(iso));
}

const JALALI_TEXT = /^(\d{4})[\s/.-]+(\d{1,2})[\s/.-]+(\d{1,2})$/;

/** A Jalali date as the admin types it: `1405/06/15`. */
export function jalaliText([year, month, day]: JDate): string {
  return `${year}/${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`;
}

/**
 * The Jalali date a typed `1405/6/15` names (either kind of digits; slashes, dashes, dots or spaces between), or null
 * when it names no day. `fromJalali` steps past a day the month doesn't have (31 Mehr) into the next month, so the
 * round trip catches it.
 */
export function readJalaliText(text: string): JDate | null {
  const match = JALALI_TEXT.exec(toLatinDigits(text).trim());
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  if (year < 1300 || year > 1600 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const back = toJalali(fromJalali([year, month, day]));
  return jKey(back) === jKey([year, month, day]) ? back : null;
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: JDate, to: JDate): number {
  return Math.round((fromJalali(to).getTime() - fromJalali(from).getTime()) / DAY_MS);
}

/** Today in Tehran, where the calendar's days begin and end. */
export function todayInTehran(): JDate {
  return toJalali(new Date(), "Asia/Tehran");
}

/*===== Semester =====*/
// The semester itself is the admin's (`/admin/calendar`), read through `calendar.current` (src/orpc/calendar/). These
// work out where today falls in it.

export type EventStatus = "past" | "current" | "upcoming";

export type EventWithStatus = CalendarEvent & {
  status: EventStatus;
  /** Days from today to the start; negative once it has started. */
  daysUntil: number;
  /** Where the event starts on the semester's span, 0–1. */
  position: number;
};

export type SemesterState = {
  today: JDate;
  /** Today's place on the semester's span, clamped to 0–1. */
  progress: number;
  events: EventWithStatus[];
  /** The next milestone that hasn't ended: under way or upcoming. */
  nextMilestone?: EventWithStatus;
  totalDays: number;
};

function statusOf(event: CalendarEvent, today: JDate): EventStatus {
  if (jKey(today) < jKey(event.start)) return "upcoming";
  if (jKey(today) > jKey(event.end ?? event.start)) return "past";
  return "current";
}

/** The day a semester's dates end: the latest end, which needn't be the last date's. */
function lastDay(events: CalendarEvent[]): JDate {
  return events.reduce<JDate>((last, event) => {
    const end = event.end ?? event.start;
    return jKey(end) > jKey(last) ? end : last;
  }, events[0].start);
}

/**
 * Where `today` falls in the semester: each event's status and position, and the next milestone. `events` are in the
 * order `calendar.current` gives them, by start, and there's at least one (a semester can't be saved without).
 */
export function semesterState({ events, today }: { events: CalendarEvent[]; today: JDate }): SemesterState {
  const first = events[0].start;
  const totalDays = Math.max(1, daysBetween(first, lastDay(events)));
  const position = (date: JDate) => Math.min(1, Math.max(0, daysBetween(first, date) / totalDays));

  const withStatus = events.map<EventWithStatus>((event) => ({
    ...event,
    status: statusOf(event, today),
    daysUntil: daysBetween(today, event.start),
    position: position(event.start),
  }));

  return {
    today,
    progress: position(today),
    events: withStatus,
    nextMilestone: withStatus.find((event) => event.status !== "past" && event.milestone),
    totalDays,
  };
}

/** The months a semester's dates span: from the first start to the latest end. */
export function semesterSpan(events: CalendarEvent[]): { start: JDate; end: JDate } {
  return { start: events[0].start, end: lastDay(events) };
}

/** Whole days from `today` to a publication date (negative for the past). */
export function daysFromToday({ today, iso }: { today: JDate; iso: string }): number {
  return Math.round((isoToDate(iso).getTime() - fromJalali(today).getTime()) / DAY_MS);
}

/*===== Entry Years =====*/
// A semester offers a few entry years (1402, 1403, 1404); the first stands for itself and every year before it, since
// older students all follow the oldest year's dates.

/** A Jalali year without a thousands separator: «۱۴۰۳», not «۱٬۴۰۳». */
const yearText = (value: number) => formatNumber(value, { useGrouping: false });

/** An entry year as the calendar names it on its own: «۱۴۰۲ و ماقبل» for the first, «۱۴۰۳» for the rest. */
export function cohortName({ year, first }: { year: number; first: number }): string {
  return year === first ? m.calendar_year_and_earlier({ year: yearText(year) }) : yearText(year);
}

/** Who a date is set for: «ورودی ۱۴۰۲ و ماقبل», «ورودی ۱۴۰۳ و ۱۴۰۴». */
export function cohortText({ years, first }: { years: number[]; first: number }): string {
  return m.home_cohort({ year: formatList(years.map((year) => cohortName({ year, first }))) });
}

/** Whether a date is set for an entry year: dates without entry years are for everyone. */
export function isForCohort({ event, cohort }: { event: CalendarEvent; cohort: number | "all" }): boolean {
  return cohort === "all" || event.entryYears.length === 0 || event.entryYears.includes(cohort);
}
