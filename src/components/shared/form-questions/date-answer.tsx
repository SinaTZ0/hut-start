import { useState } from "react";

import { Input } from "#/components/primitive/input/input";
import { toLatinDigits } from "#/lib/digits";
import { formatDate, isoToDate } from "#/lib/locale";
import { fromJalali, toJalali } from "#/lib/university/semester";

/*===== Reading a Date =====*/
// A date is typed, not picked: a birth date is decades back, and a month-by-month calendar is no way to get there. The
// visitor writes year/month/day the way Iranian forms ask for it, in Persian or Latin digits, and the line under the
// input says the date it read, so a slip shows before sending. A year from 1700 on is a Western one, for visitors who
// think in that calendar; the two never overlap.

const DATE_TEXT = /^(\d{4})[\s/.-]+(\d{1,2})[\s/.-]+(\d{1,2})$/;
const FIRST_WESTERN_YEAR = 1700;

/** The `YYYY-MM-DD` a visitor's text names, or null when it names no day. */
export function readDateText(text: string): string | null {
  const match = DATE_TEXT.exec(toLatinDigits(text).trim());
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  /*------ Western ------*/
  if (year >= FIRST_WESTERN_YEAR) {
    const date = new Date(Date.UTC(year, month - 1, day, 12));
    return date.getUTCMonth() === month - 1 ? date.toISOString().slice(0, 10) : null;
  }

  /*------ Jalali ------*/
  // `fromJalali` steps past a day the month doesn't have (31 Mehr) into the next month, so the round trip catches it.
  const date = fromJalali([year, month, day]);
  const [backYear, backMonth, backDay] = toJalali(date);
  if (backYear !== year || backMonth !== month || backDay !== day) return null;
  return date.toISOString().slice(0, 10);
}

/** A stored date as the visitor would type it in Jalali: `1405/08/15`. */
function dateText(iso: unknown): string {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [year, month, day] = toJalali(isoToDate(iso));
  return `${year}/${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`;
}

/*===== Date Answer =====*/

/**
 * A text input for a date. It reports the `YYYY-MM-DD` it reads, or the text itself while it names no day, which the
 * form's check then refuses as "not a date" (an empty input reports `""`, which counts as no answer).
 *
 * @param renderReading Renders the line under the input, given the date read in the page's own calendar, or null.
 */
export function DateAnswer({
  value,
  onChange,
  renderReading,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: unknown;
  onChange: (value: string) => void;
  renderReading: (date: string | null) => React.ReactNode;
}) {
  // Kept apart from the value, so what the visitor typed («۱۴۰۵/۸/۱۵») stays as typed.
  const [text, setText] = useState(() => dateText(value));
  const iso = readDateText(text);

  return (
    <>
      <Input
        {...props}
        dir="ltr"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          onChange(readDateText(next) ?? next);
        }}
      />
      {renderReading(iso && formatDate(isoToDate(iso), { dateStyle: "long", timeZone: "UTC" }))}
    </>
  );
}
