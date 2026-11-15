/*===== Calendar Constants =====*/
// Browser-safe values shared by the API, the seed and the calendar's pages. Stored as plain text (`src/db/schema.ts`).

/** The kinds of date the academic calendar (`/calendar`) colours its days by, in its legend's order. */
export const CALENDAR_KINDS = ["registration", "classes", "changes", "evaluation", "exams"] as const;

export type CalendarKind = (typeof CALENDAR_KINDS)[number];

/*===== Limits =====*/
// What the admin's calendar (`/admin/calendar`) accepts. The first semester of 1405 has 15 dates and 6 rules, the
// longest rule 130 characters.
export const CALENDAR_LIMITS = {
  name: 120,
  label: 120,
  rule: 600,
  dates: 60,
  rules: 20,
  entryYears: 8,
  /** The source link: the old site's are under 40 characters. */
  link: 500,
} as const;

/** A term's number in the student portal («۴۰۵۱»), and an entry year («۱۴۰۳»): four digits. */
export const FOUR_DIGITS = /^\d{4}$/;

/** A date's own key, kept across saves so a calendar app that imported it finds it again (`/calendar.ics`'s UID). */
export const DATE_KEY_PATTERN = /^[a-z0-9-]{1,40}$/;
