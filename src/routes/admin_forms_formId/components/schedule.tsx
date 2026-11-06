import { useState } from "react";

import { Label } from "#/components/primitive/label/label";
import { RadioGroup, RadioGroupItem } from "#/components/primitive/radio-group/radio-group";
import { JalaliCalendar } from "#/components/shared/jalali-calendar/jalali-calendar";
import { TimeField, twoDigits } from "#/components/shared/jalali-calendar/time-field";
import { formatIranClock, formatIranDate, fromIranTime, toIranTime } from "#/lib/iran-time";
import { fromJalali, todayInTehran, toJalali } from "#/lib/university/semester";
import { m } from "#/paraglide/messages";

/*===== Close Date =====*/
// Every form has an end (the plan's rule 4). The presets count from the day it opens and end that day at 23:59 in Iran,
// so "two weeks" closes at the end of a day, not at whatever minute the admin pressed publish.

const DAY_MS = 86_400_000;

export const CLOSE_PRESETS = [
  { key: "1w", days: 7, label: m.form_builder_close_week },
  { key: "2w", days: 14, label: m.form_builder_close_two_weeks },
  { key: "1m", days: 30, label: m.form_builder_close_month },
  { key: "3m", days: 90, label: m.form_builder_close_three_months },
] as const;

export type CloseChoice = (typeof CLOSE_PRESETS)[number]["key"] | "custom";

/** The end of the day `days` after `from`, in Iran. */
export function endOfDayAfter({ from, days }: { from: Date; days: number }): Date {
  const { date } = toIranTime(from);
  const day = toJalali(new Date(fromJalali(date).getTime() + days * DAY_MS));
  return fromIranTime({ date: day, hour: 23, minute: 59 });
}

/** A date and time in Iran, in words: «۲۹ آبان ۱۴۰۵، ساعت ۲۳:۵۹». */
export function whenText(at: Date): string {
  return m.form_builder_when({ date: formatIranDate(at), time: formatIranClock(at) });
}

/*===== Picking a Time =====*/

/** A day from the Jalali calendar and a time, in Iran. Days before today are closed. */
export function WhenPicker({ value, onChange }: { value: Date; onChange: (at: Date) => void }) {
  const { date, hour, minute } = toIranTime(value);
  const [hourText, setHourText] = useState(twoDigits(hour));
  const [minuteText, setMinuteText] = useState(twoDigits(minute));
  const at = (next: { date?: typeof date; hour?: string; minute?: string }) =>
    fromIranTime({
      date: next.date ?? date,
      hour: Number(next.hour ?? hourText),
      minute: Number(next.minute ?? minuteText),
    });

  return (
    <div className="grid gap-3 rounded-md border p-3">
      <JalaliCalendar value={date} today={todayInTehran()} onChange={(day) => onChange(at({ date: day }))} />
      <div className="flex items-center gap-2">
        <span className="font-bold text-heading">{m.article_schedule_time()}</span>
        <span className="text-caption text-muted-foreground">{m.article_schedule_zone()}</span>
        <div dir="ltr" className="ms-auto flex items-center gap-1">
          <TimeField
            label={m.article_schedule_hour()}
            max={23}
            value={hourText}
            onChange={(next) => {
              setHourText(next);
              if (next !== "") onChange(at({ hour: next }));
            }}
          />
          <span aria-hidden className="font-bold">
            :
          </span>
          <TimeField
            label={m.article_schedule_minute()}
            max={59}
            value={minuteText}
            onChange={(next) => {
              setMinuteText(next);
              if (next !== "") onChange(at({ minute: next }));
            }}
          />
        </div>
      </div>
    </div>
  );
}

/*===== Close Picker =====*/

/**
 * The close date: one of the presets counted from `from`, or a day and time of the admin's own. Says the date it comes
 * to, so a preset is never a guess.
 */
export function ClosePicker({
  from,
  choice,
  custom,
  onChoice,
  onCustom,
}: {
  from: Date;
  choice: CloseChoice;
  custom: Date;
  onChoice: (choice: CloseChoice) => void;
  onCustom: (at: Date) => void;
}) {
  const closesAt = closeDate({ from, choice, custom });
  return (
    <div className="grid gap-3">
      <RadioGroup
        value={choice}
        onValueChange={(next) => onChoice(next as CloseChoice)}
        aria-label={m.form_builder_closes()}
        layout="row"
      >
        {[
          ...CLOSE_PRESETS.map((preset) => ({ key: preset.key, label: preset.label() })),
          { key: "custom", label: m.form_builder_close_custom() },
        ].map((option) => (
          <div key={option.key} className="flex items-center gap-2">
            <RadioGroupItem value={option.key} id={`close-${option.key}`} />
            <Label htmlFor={`close-${option.key}`}>{option.label}</Label>
          </div>
        ))}
      </RadioGroup>
      {choice === "custom" && <WhenPicker value={custom} onChange={onCustom} />}
      <p className="text-body-sm text-muted-foreground">{m.form_builder_closes_at({ when: whenText(closesAt) })}</p>
    </div>
  );
}

/** The close date a choice comes to. */
export function closeDate({ from, choice, custom }: { from: Date; choice: CloseChoice; custom: Date }): Date {
  if (choice === "custom") return custom;
  const preset = CLOSE_PRESETS.find((each) => each.key === choice);
  return endOfDayAfter({ from, days: preset?.days ?? 14 });
}
