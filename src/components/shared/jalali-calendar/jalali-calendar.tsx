import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { formatIranDate, IRAN_ZONE } from "#/lib/iran-time";
import { formatDate, formatNumber } from "#/lib/locale";
import { fromJalali, toJalali, type JDate } from "#/lib/university/semester";
import { m } from "#/paraglide/messages";

/*===== Months =====*/
const DAY_MS = 86_400_000;

/** Every day of a Jalali month, from the platform's calendar, so a leap Esfand has its thirtieth. */
function daysOfMonth({ year, month }: { year: number; month: number }): JDate[] {
  const days: JDate[] = [];
  for (let at = fromJalali([year, month, 1]); toJalali(at)[1] === month; at = new Date(at.getTime() + DAY_MS)) {
    days.push(toJalali(at));
  }
  return days;
}

/** The next or previous month. */
function shifted({ year, month }: { year: number; month: number }, by: 1 | -1) {
  const next = month + by;
  if (next < 1) return { year: year - 1, month: 12 };
  if (next > 12) return { year: year + 1, month: 1 };
  return { year, month: next };
}

const sameDay = (one: JDate, other: JDate) => one[0] === other[0] && one[1] === other[1] && one[2] === other[2];

/*===== Calendar =====*/

/**
 * A month of the Jalali calendar to pick a day from, starting on Saturday, with the days before `today` closed. The repo had
 * no date picker: this is only what a schedule needs.
 */
export function JalaliCalendar({
  value,
  today,
  onChange,
}: {
  value: JDate;
  today: JDate;
  onChange: (day: JDate) => void;
}) {
  const [view, setView] = useState({ year: value[0], month: value[1] });
  const days = daysOfMonth(view);
  const first = fromJalali(days[0]);
  // Days of the week count from Sunday, and a row here starts on Saturday.
  const blanks = (first.getUTCDay() + 1) % 7;
  const saturday = first.getTime() - blanks * DAY_MS;
  const atFirstMonth = view.year === today[0] && view.month === today[1];

  return (
    <div className="grid gap-2">
      {/*------ Month ------*/}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={m.article_schedule_previous_month()}
          disabled={atFirstMonth}
          onClick={() => setView(shifted(view, -1))}
        >
          <ChevronRightIcon className="ltr:rotate-180" />
        </Button>
        <span aria-live="polite" className="font-bold text-heading">
          {/* In two parts, since asked for both together the platform puts the Persian year first and adds "AP" in English. */}
          {formatDate(first, { calendar: "persian", month: "long", timeZone: IRAN_ZONE })}{" "}
          {formatNumber(view.year, { useGrouping: false })}
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={m.article_schedule_next_month()}
          onClick={() => setView(shifted(view, 1))}
        >
          <ChevronLeftIcon className="ltr:rotate-180" />
        </Button>
      </div>

      {/*------ Days ------*/}
      <div className="grid grid-cols-7 justify-items-center gap-y-1">
        {Array.from({ length: 7 }, (_, index) => (
          <span key={index} aria-hidden className="text-caption font-bold text-muted-foreground">
            {formatDate(saturday + index * DAY_MS, { weekday: "narrow", timeZone: IRAN_ZONE })}
          </span>
        ))}
        {Array.from({ length: blanks }, (_, index) => (
          <span key={index} />
        ))}
        {days.map((day) => {
          const picked = sameDay(day, value);
          const isToday = sameDay(day, today);
          const moment = fromJalali(day);
          return (
            <Button
              key={day[2]}
              size="icon-xs"
              variant={picked ? "edit" : isToday ? "edit-quiet" : "ghost"}
              aria-label={formatIranDate(moment)}
              aria-pressed={picked}
              disabled={moment < fromJalali(today)}
              onClick={() => onChange(day)}
            >
              {formatNumber(day[2], { useGrouping: false })}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
