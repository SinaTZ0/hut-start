import { formatDate } from "#/lib/locale";
import { fromJalali, toJalali, type JDate } from "#/lib/university/semester";

/*===== Iran Time =====*/
// A scheduled article's time is set and shown in Iran's time and calendar, whatever the page's language or the viewer's
// clock (the plan's Scheduling).

export const IRAN_ZONE = "Asia/Tehran";

export type IranTime = { date: JDate; hour: number; minute: number };

const clockParts = new Intl.DateTimeFormat("en-u-nu-latn", {
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
  timeZone: IRAN_ZONE,
});

/** This moment on a clock and calendar in Iran. */
export function toIranTime(value: Date): IranTime {
  const parts = Object.fromEntries(clockParts.formatToParts(value).map((part) => [part.type, part.value]));
  return { date: toJalali(value, IRAN_ZONE), hour: Number(parts.hour), minute: Number(parts.minute) };
}

const dayParts = new Intl.DateTimeFormat("en-u-nu-latn", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: IRAN_ZONE,
});

/** The day this moment falls on in Iran, as a Gregorian `YYYY-MM-DD`: what "today" means for a date answer. */
export function isoDateInIran(value: Date): string {
  const parts = Object.fromEntries(dayParts.formatToParts(value).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** The clock's reading taken as if it were UTC, for comparing one reading with another. */
function asUtc({ date, hour, minute }: IranTime): number {
  return fromJalali(date).setUTCHours(hour, minute, 0, 0);
}

/**
 * The moment a clock and calendar in Iran show this. Iran's offset comes from the platform's zone data, not a fixed number,
 * so a change to its clocks can't move a scheduled article: it's the gap between a reading and that same instant's reading
 * in Iran.
 */
export function fromIranTime(time: IranTime): Date {
  const guess = asUtc(time);
  return new Date(guess - (asUtc(toIranTime(new Date(guess))) - guess));
}

/** A date in the Jalali calendar the admin picked it in, in the page's language: «۲۰ آبان ۱۴۰۵». */
export function formatIranDate(value: Date): string {
  return formatDate(value, {
    calendar: "persian",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: IRAN_ZONE,
  });
}

/** The time on a clock in Iran: «۰۹:۰۰». */
export function formatIranClock(value: Date): string {
  return formatDate(value, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: IRAN_ZONE });
}
