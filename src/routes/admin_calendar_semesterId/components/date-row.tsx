import { Trash2Icon } from "lucide-react";
import { useId } from "react";

import { Button } from "#/components/primitive/button/button";
import { Checkbox } from "#/components/primitive/checkbox/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/primitive/select/select";
import { LocalizedField } from "#/components/shared/localized-field/localized-field";
import { formatDate } from "#/lib/locale";
import { KIND_LABELS } from "#/lib/university/calendar-labels";
import { cohortName, fromJalali, readJalaliText } from "#/lib/university/semester";
import { CALENDAR_KINDS, CALENDAR_LIMITS, type CalendarKind } from "#/orpc/calendar/constants";
import { m } from "#/paraglide/messages";
import type { DraftDate, DraftRule } from "./semester-editor";

/*===== Helpers =====*/

const NO_RULE = "none";
// A rule's start, enough to tell it from the others in the list.
const RULE_PREVIEW = 60;

/** What a typed day reads as, in the page's calendar, under its input: the slip shows before saving. */
function reading(typed: string): string | null {
  const day = readJalaliText(typed);
  return day ? formatDate(fromJalali(day), { day: "numeric", month: "long", year: "numeric" }) : null;
}

/*===== Date Row =====*/

/** One date of the semester: its title in both languages, kind, days, entry years, rule and whether it's a milestone. */
export function DateRow({
  date,
  number,
  years,
  rules,
  problemAt,
  onChange,
  onRemove,
}: {
  date: DraftDate;
  /** Its place in the list, for the remove button's name when the row has no title yet. */
  number: number;
  /** The semester's entry years as typed so far, which the date can be set for. */
  years: number[];
  rules: DraftRule[];
  /** The server's message for one of its fields (`label`, `start`, …). */
  problemAt: (field: string) => string | undefined;
  onChange: (next: Partial<DraftDate>) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const what = date.label.fa.trim() || m.calendar_admin_date_number({ number });
  const kinds = CALENDAR_KINDS.map((kind) => ({ value: kind, label: KIND_LABELS[kind]() }));
  const ruleItems = [
    { value: NO_RULE, label: m.calendar_admin_no_rule() },
    ...rules.map((rule, at) => {
      const text = rule.text.fa.trim();
      return {
        value: rule.key,
        label: m.calendar_admin_rule_option({
          number: at + 1,
          text: text.length > RULE_PREVIEW ? `${text.slice(0, RULE_PREVIEW)}…` : text,
        }),
      };
    }),
  ];
  const startRead = reading(date.start);
  const endRead = reading(date.end);

  return (
    <li className="grid gap-4 rounded-lg border bg-card p-4">
      {/*------ Title and Kind ------*/}
      <div className="grid items-start gap-4 md:grid-cols-2">
        <LocalizedField
          label={m.calendar_admin_date_label()}
          value={date.label}
          onChange={(label) => onChange({ label })}
          max={CALENDAR_LIMITS.label}
          problem={problemAt("label")}
        />
        <div className="grid gap-4">
          <Field>
            <FieldLabel htmlFor={`${id}-kind`}>{m.calendar_admin_kind()}</FieldLabel>
            <Select
              items={kinds}
              value={date.kind}
              onValueChange={(next) => next && onChange({ kind: next as CalendarKind })}
            >
              <SelectTrigger id={`${id}-kind`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {kinds.map((kind) => (
                  <SelectItem key={kind.value} value={kind.value}>
                    {kind.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field orientation="horizontal">
            <Checkbox
              id={`${id}-milestone`}
              checked={date.milestone}
              onCheckedChange={(milestone) => onChange({ milestone })}
            />
            <FieldLabel htmlFor={`${id}-milestone`}>{m.calendar_admin_milestone()}</FieldLabel>
          </Field>
        </div>
      </div>

      {/*------ Days ------*/}
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Field data-invalid={!!problemAt("start") || undefined}>
          <FieldLabel htmlFor={`${id}-start`}>{m.calendar_admin_start()}</FieldLabel>
          <Input
            id={`${id}-start`}
            dir="ltr"
            inputMode="numeric"
            autoComplete="off"
            placeholder="1405/06/15"
            aria-invalid={!!problemAt("start")}
            aria-describedby={`${id}-start-hint`}
            value={date.start}
            onChange={(event) => onChange({ start: event.target.value })}
          />
          <FieldDescription id={`${id}-start-hint`}>{startRead ?? m.calendar_admin_day_hint()}</FieldDescription>
          <FieldError>{problemAt("start")}</FieldError>
        </Field>
        <Field data-invalid={!!problemAt("end") || undefined}>
          <FieldLabel htmlFor={`${id}-end`}>{m.calendar_admin_end()}</FieldLabel>
          <Input
            id={`${id}-end`}
            dir="ltr"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={!!problemAt("end")}
            aria-describedby={`${id}-end-hint`}
            value={date.end}
            onChange={(event) => onChange({ end: event.target.value })}
          />
          <FieldDescription id={`${id}-end-hint`}>{endRead ?? m.calendar_admin_end_hint()}</FieldDescription>
          <FieldError>{problemAt("end")}</FieldError>
        </Field>
      </div>

      {/*------ Who and Rule ------*/}
      <div className="grid items-start gap-4 md:grid-cols-2">
        <FieldSet data-invalid={!!problemAt("entryYears") || undefined}>
          <FieldLegend variant="label">{m.calendar_admin_for_years()}</FieldLegend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {years.map((year) => (
              <Field key={year} orientation="horizontal" className="w-auto">
                <Checkbox
                  id={`${id}-year-${year}`}
                  checked={date.entryYears.includes(year)}
                  onCheckedChange={(checked) =>
                    onChange({
                      entryYears: checked
                        ? [...date.entryYears, year].toSorted((a, b) => a - b)
                        : date.entryYears.filter((each) => each !== year),
                    })
                  }
                />
                <FieldLabel htmlFor={`${id}-year-${year}`}>{cohortName({ year, first: years[0] ?? year })}</FieldLabel>
              </Field>
            ))}
          </div>
          <FieldDescription>{m.calendar_admin_for_years_hint()}</FieldDescription>
          <FieldError>{problemAt("entryYears")}</FieldError>
        </FieldSet>
        <Field data-invalid={!!problemAt("rule") || undefined}>
          <FieldLabel htmlFor={`${id}-rule`}>{m.calendar_admin_rule()}</FieldLabel>
          <Select
            items={ruleItems}
            value={date.ruleKey ?? NO_RULE}
            onValueChange={(next) => onChange({ ruleKey: !next || next === NO_RULE ? null : next })}
          >
            <SelectTrigger id={`${id}-rule`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ruleItems.map((rule) => (
                <SelectItem key={rule.value} value={rule.value}>
                  {rule.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError>{problemAt("rule")}</FieldError>
        </Field>
      </div>

      <Button
        type="button"
        variant="edit-quiet"
        size="sm"
        className="w-fit justify-self-end"
        aria-label={m.calendar_admin_remove_date({ name: what })}
        onClick={onRemove}
      >
        <Trash2Icon data-icon="inline-start" />
        {m.calendar_admin_remove_date_short()}
      </Button>
    </li>
  );
}
