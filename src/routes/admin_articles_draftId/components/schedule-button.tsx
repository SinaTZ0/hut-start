import { CalendarClockIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { Input } from "#/components/primitive/input/input";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "#/components/primitive/popover/popover";
import { toLatinDigits } from "#/lib/digits";
import { fromIranTime, toIranTime } from "#/lib/iran-time";
import { persianDigits } from "#/lib/persian-text";
import { fromJalali, todayInTehran, toJalali, type JDate } from "#/lib/university/semester";
import type { ArticleContent } from "#/orpc/article-draft/content";
import { parsePublishable } from "#/orpc/article-draft/validation";
import { m } from "#/paraglide/messages";
import { getLocale, type Locale } from "#/paraglide/runtime";
import { JalaliCalendar } from "./jalali-calendar";
import { PublishChecks } from "./publish-button";

/*===== Schedule Button =====*/

/** Picks when the article goes live, or moves that time. Asks for what a publish asks for, since it's a publish later. */
export function ScheduleButton({
  publishAt,
  content,
  disabled,
  onSchedule,
  onShowLanguage,
}: {
  publishAt: Date | null;
  content: ArticleContent;
  disabled: boolean;
  onSchedule: (at: Date) => void;
  onShowLanguage: (language: Locale) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="edit-quiet" disabled={disabled} />}>
        <CalendarClockIcon data-icon="inline-start" />
        {publishAt ? m.article_action_change_time() : m.article_action_schedule()}
      </PopoverTrigger>
      <PopoverContent align="end">
        <ScheduleForm
          publishAt={publishAt}
          content={content}
          disabled={disabled}
          onClose={() => setOpen(false)}
          onSchedule={onSchedule}
          onShowLanguage={onShowLanguage}
        />
      </PopoverContent>
    </Popover>
  );
}

/*===== Form =====*/

const DAY_MS = 86_400_000;

/** Tomorrow at nine, a sensible time for news to go out, unless it already has a time. */
function firstChoice(publishAt: Date | null) {
  if (publishAt) return toIranTime(publishAt);
  return { date: toJalali(new Date(fromJalali(todayInTehran()).getTime() + DAY_MS)), hour: 9, minute: 0 };
}

const twoDigits = (value: number) => String(value).padStart(2, "0");

/** The popup's inside, its own component so it starts over each time it's opened, and only checks the article then. */
function ScheduleForm({
  publishAt,
  content,
  disabled,
  onClose,
  onSchedule,
  onShowLanguage,
}: {
  publishAt: Date | null;
  content: ArticleContent;
  disabled: boolean;
  onClose: () => void;
  onSchedule: (at: Date) => void;
  onShowLanguage: (language: Locale) => void;
}) {
  const [{ date: firstDate, hour: firstHour, minute: firstMinute }] = useState(() => firstChoice(publishAt));
  const [date, setDate] = useState<JDate>(firstDate);
  const [hour, setHour] = useState(twoDigits(firstHour));
  const [minute, setMinute] = useState(twoDigits(firstMinute));
  // A popup left open past its time isn't caught here, and the server's own check answers for that.
  const [openedAt] = useState(() => Date.now());

  const parsed = parsePublishable(content);
  const missing = parsed.ok ? {} : parsed.fields;

  // An empty field is someone part way through typing: nothing to judge yet.
  const complete = hour !== "" && minute !== "";
  const at = fromIranTime({ date, hour: Number(hour), minute: Number(minute) });
  const past = complete && at.getTime() <= openedAt;

  return (
    <>
      <PopoverHeader>
        <PopoverTitle>{m.article_schedule_title()}</PopoverTitle>
      </PopoverHeader>

      <JalaliCalendar value={date} today={todayInTehran()} onChange={setDate} />

      <div className="flex items-center gap-2">
        <span className="font-bold text-heading">{m.article_schedule_time()}</span>
        <span className="text-caption text-muted-foreground">{m.article_schedule_zone()}</span>
        <div dir="ltr" className="ms-auto flex items-center gap-1">
          <TimeField label={m.article_schedule_hour()} max={23} value={hour} onChange={setHour} />
          <span aria-hidden className="font-bold">
            :
          </span>
          <TimeField label={m.article_schedule_minute()} max={59} value={minute} onChange={setMinute} />
        </div>
      </div>

      {past && (
        <p role="alert" className="font-medium text-warning">
          {m.article_schedule_past()}
        </p>
      )}

      {!parsed.ok && (
        <>
          <p className="text-muted-foreground">{m.article_schedule_missing()}</p>
          <PublishChecks content={content} missing={missing} onClose={onClose} onShowLanguage={onShowLanguage} />
        </>
      )}

      <Button
        variant="edit"
        disabled={!parsed.ok || !complete || past || disabled}
        onClick={() => {
          onClose();
          onSchedule(at);
        }}
      >
        {m.article_schedule_confirm()}
      </Button>
    </>
  );
}

/*===== Time Field =====*/

/**
 * Two digits, from either keyboard, shown in the page's own digits. It's text, since a number field can't show Persian ones.
 * Too large a number stops at the most it can be, and leaving the field fills it out to two digits.
 */
function TimeField({
  label,
  max,
  value,
  onChange,
}: {
  label: string;
  max: number;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="w-12">
      <Input
        variant="compact"
        className="text-center"
        inputMode="numeric"
        autoComplete="off"
        aria-label={label}
        value={getLocale() === "fa" ? persianDigits(value) : value}
        onChange={(event) => {
          const digits = toLatinDigits(event.target.value).replaceAll(/\D/g, "").slice(0, 2);
          onChange(digits && Number(digits) > max ? String(max) : digits);
        }}
        onBlur={() => onChange(twoDigits(Number(value)))}
      />
    </div>
  );
}
