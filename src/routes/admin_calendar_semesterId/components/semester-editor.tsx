import { ORPCError } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBlocker, useNavigate } from "@tanstack/react-router";
import { PlusIcon, SaveIcon } from "lucide-react";
import { useId, useState } from "react";

import { Alert, AlertDescription } from "#/components/primitive/alert/alert";
import { Badge } from "#/components/primitive/badge/badge";
import { Button } from "#/components/primitive/button/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { toast } from "#/components/primitive/toast/toast";
import { FormAlert } from "#/components/shared/form-alert/form-alert";
import { LocalizedField } from "#/components/shared/localized-field/localized-field";
import { describeApiFailure } from "#/lib/api-error";
import { toLatinDigits } from "#/lib/digits";
import { type LocalizedText, localize } from "#/lib/localized-text";
import { jalaliText } from "#/lib/university/semester";
import { CALENDAR_LIMITS, type CalendarKind, FOUR_DIGITS } from "#/orpc/calendar/constants";
import type { AdminSemester } from "#/orpc/calendar/contract";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { DateRow } from "./date-row";
import { RuleRow } from "./rule-row";

/*===== Draft =====*/
// What the page holds while the admin types. Numbers and days stay as typed («۱۴۰۵/۶/۱۵») until they're sent; the
// server reads them (either kind of digits) and says which one it can't. A date points at its rule by the rule's draft
// key, so moving or removing a rule keeps every date on the right one.

export type DraftDate = {
  /** For React; also the stored key for a date that has one. */
  key: string;
  /** The stored key, kept across saves (`/calendar.ics`'s UID); none for a new date. */
  storedKey: string | undefined;
  label: LocalizedText;
  kind: CalendarKind;
  entryYears: number[];
  ruleKey: string | null;
  start: string;
  end: string;
  milestone: boolean;
};

export type DraftRule = { key: string; text: LocalizedText };

type Draft = {
  name: LocalizedText;
  code: string;
  entryYears: string;
  sourceHref: string;
  dates: DraftDate[];
  rules: DraftRule[];
};

function draftOf(semester: AdminSemester): Draft {
  const rules = semester.rules.map((rule) => ({ key: crypto.randomUUID(), text: rule.text }));
  return {
    name: semester.name,
    code: String(semester.code),
    entryYears: semester.entryYears.join(" "),
    sourceHref: semester.sourceHref ?? "",
    rules,
    dates: semester.dates.map((date) => ({
      key: date.key,
      storedKey: date.key,
      label: date.label,
      kind: date.kind,
      entryYears: date.entryYears,
      ruleKey: date.rule === null ? null : (rules[date.rule]?.key ?? null),
      start: jalaliText(date.start),
      end: date.end ? jalaliText(date.end) : "",
      milestone: date.milestone,
    })),
  };
}

/** The entry years typed so far that read as years, in order: what a date can be set for. */
export function yearsOf(typed: string): number[] {
  const years = typed
    .split(/[\s,،]+/)
    .map((part) => toLatinDigits(part))
    .filter((part) => FOUR_DIGITS.test(part))
    .map(Number);
  return [...new Set(years)].toSorted((a, b) => a - b);
}

/** The draft as the server takes it, and as it's compared to tell whether anything changed. */
function inputOf(draft: Draft) {
  const years = yearsOf(draft.entryYears);
  const rulePlace = new Map(draft.rules.map((rule, at) => [rule.key, at]));
  return {
    name: draft.name,
    code: draft.code,
    entryYears: draft.entryYears.split(/[\s,،]+/).filter(Boolean),
    sourceHref: draft.sourceHref,
    rules: draft.rules.map((rule) => ({ text: rule.text })),
    dates: draft.dates.map((date) => ({
      key: date.storedKey,
      label: date.label,
      kind: date.kind,
      // A year taken off the semester's list is dropped from its dates too.
      entryYears: date.entryYears.filter((year) => years.includes(year)),
      rule: date.ruleKey === null ? null : (rulePlace.get(date.ruleKey) ?? null),
      start: date.start,
      end: date.end,
      milestone: date.milestone,
    })),
  };
}

/*===== Semester Editor =====*/

/**
 * The semester's name, term number, entry years and link, then its dates and its rules. Nothing is kept until **Save**,
 * which writes the whole semester; a save made in another tab since this one read it is refused rather than
 * overwritten.
 */
export function SemesterEditor({ semester }: { semester: AdminSemester }) {
  const id = useId();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => draftOf(semester));
  const [saved] = useState(() => JSON.stringify(inputOf(draftOf(semester))));
  const dirty = JSON.stringify(inputOf(draft)) !== saved;
  const years = yearsOf(draft.entryYears);

  useBlocker({
    shouldBlockFn: () => dirty && !window.confirm(m.calendar_admin_leave_unsaved()),
    enableBeforeUnload: () => dirty,
  });

  /*------ Saving ------*/
  const semesterKey = orpc.calendar.semester.queryKey({ input: { id: semester.id } });
  // The public pages read the current semester too: they're refreshed with the lists.
  const refresh = () => queryClient.invalidateQueries({ queryKey: orpc.calendar.key() });
  /** Back to the list once the semester is gone. Its query is dropped, not read again. */
  const leave = async () => {
    await navigate({ to: "/admin/calendar", ignoreBlocker: true });
    queryClient.removeQueries({ queryKey: semesterKey });
    await refresh();
  };
  const save = useMutation(
    orpc.calendar.saveSemester.mutationOptions({
      onSuccess: async (next) => {
        // The new version's `updatedAt` starts the editor afresh (the route keys it), now matching what's stored.
        queryClient.setQueryData(semesterKey, next);
        toast.add({ title: m.calendar_admin_saved(), type: "success" });
        await refresh();
      },
      onError: async (error) => {
        if (!(error instanceof ORPCError)) return;
        if (error.code === "CONFLICT") {
          toast.add({ title: m.calendar_admin_conflict(), type: "error" });
          await queryClient.invalidateQueries({ queryKey: semesterKey });
        } else if (error.code === "NOT_FOUND") {
          toast.add({ title: m.calendar_admin_gone(), type: "error" });
          await leave();
        }
      },
    }),
  );

  const described = save.error ? describeApiFailure({ error: save.error, fallback: m.calendar_admin_failed() }) : null;
  const problems = described?.fields ?? {};
  const problemAt = (prefix: string) =>
    problems[prefix] ?? Object.entries(problems).find(([path]) => path.startsWith(`${prefix}.`))?.[1];

  /*------ Changing Dates and Rules ------*/
  const setDates = (dates: DraftDate[]) => setDraft((old) => ({ ...old, dates }));
  const changeDate = (key: string, next: Partial<DraftDate>) =>
    setDates(draft.dates.map((date) => (date.key === key ? { ...date, ...next } : date)));
  const addDate = () =>
    setDates([
      ...draft.dates,
      {
        key: crypto.randomUUID(),
        storedKey: undefined,
        label: { fa: "" },
        kind: "registration",
        entryYears: [],
        ruleKey: null,
        start: "",
        end: "",
        milestone: false,
      },
    ]);

  const setRules = (rules: DraftRule[]) => setDraft((old) => ({ ...old, rules }));
  const moveRule = (at: number, by: -1 | 1) => {
    const rules = [...draft.rules];
    const [moved] = rules.splice(at, 1);
    if (moved) rules.splice(at + by, 0, moved);
    setRules(rules);
  };
  // The dates that pointed at it are left without a rule.
  const removeRule = (key: string) =>
    setDraft((old) => ({
      ...old,
      rules: old.rules.filter((rule) => rule.key !== key),
      dates: old.dates.map((date) => (date.ruleKey === key ? { ...date, ruleKey: null } : date)),
    }));

  return (
    <form
      className="grid gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ id: semester.id, updatedAt: semester.updatedAt, ...inputOf(draft) });
      }}
    >
      {/*===== Semester =====*/}
      <div className="grid gap-5">
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 dir="auto" className="text-h2 text-heading">
              {localize(semester.name)}
            </h1>
            {semester.current && <Badge variant="highlight">{m.calendar_admin_current()}</Badge>}
          </div>
          <Alert>
            <AlertDescription>
              {semester.current ? m.calendar_admin_current_note() : m.calendar_admin_draft_note()}
            </AlertDescription>
          </Alert>
        </div>

        <div className="grid items-start gap-5 rounded-lg border bg-card p-5 md:grid-cols-2">
          <LocalizedField
            label={m.calendar_admin_name()}
            value={draft.name}
            onChange={(name) => setDraft((old) => ({ ...old, name }))}
            max={CALENDAR_LIMITS.name}
            problem={problemAt("name")}
          />
          <div className="grid gap-5">
            <Field data-invalid={!!problems.code || undefined}>
              <FieldLabel htmlFor={`${id}-code`}>{m.calendar_admin_code()}</FieldLabel>
              <Input
                id={`${id}-code`}
                dir="ltr"
                inputMode="numeric"
                autoComplete="off"
                maxLength={8}
                className="w-32"
                aria-invalid={!!problems.code}
                value={draft.code}
                onChange={(event) => setDraft((old) => ({ ...old, code: event.target.value }))}
              />
              <FieldError>{problems.code}</FieldError>
            </Field>
            <Field data-invalid={!!problemAt("entryYears") || undefined}>
              <FieldLabel htmlFor={`${id}-years`}>{m.calendar_admin_entry_years()}</FieldLabel>
              <Input
                id={`${id}-years`}
                dir="ltr"
                inputMode="numeric"
                autoComplete="off"
                aria-invalid={!!problemAt("entryYears")}
                aria-describedby={`${id}-years-hint`}
                value={draft.entryYears}
                onChange={(event) => setDraft((old) => ({ ...old, entryYears: event.target.value }))}
              />
              <FieldDescription id={`${id}-years-hint`}>{m.calendar_admin_entry_years_hint()}</FieldDescription>
              <FieldError>{problemAt("entryYears")}</FieldError>
            </Field>
          </div>
          <Field data-invalid={!!problems.sourceHref || undefined} className="md:col-span-2">
            <FieldLabel htmlFor={`${id}-source`}>{m.calendar_admin_source()}</FieldLabel>
            <Input
              id={`${id}-source`}
              dir="ltr"
              type="url"
              autoComplete="off"
              maxLength={CALENDAR_LIMITS.link}
              aria-invalid={!!problems.sourceHref}
              aria-describedby={`${id}-source-hint`}
              value={draft.sourceHref}
              onChange={(event) => setDraft((old) => ({ ...old, sourceHref: event.target.value }))}
            />
            <FieldDescription id={`${id}-source-hint`}>{m.calendar_admin_source_hint()}</FieldDescription>
            <FieldError>{problems.sourceHref}</FieldError>
          </Field>
        </div>
      </div>

      {/*===== Dates =====*/}
      <section aria-labelledby="semester-dates" className="grid gap-3">
        <div className="grid gap-0.5">
          <h2 id="semester-dates" className="text-h4 text-heading">
            {m.calendar_admin_dates({ count: draft.dates.length })}
          </h2>
          <p className="text-body-sm text-muted-foreground">{m.calendar_admin_dates_hint()}</p>
        </div>
        {draft.dates.length > 0 && (
          <ol className="grid gap-2.5">
            {draft.dates.map((date, at) => (
              <DateRow
                key={date.key}
                date={date}
                number={at + 1}
                years={years}
                rules={draft.rules}
                problemAt={(field) => problemAt(`dates.${at}.${field}`)}
                onChange={(next) => changeDate(date.key, next)}
                onRemove={() => setDates(draft.dates.filter((each) => each.key !== date.key))}
              />
            ))}
          </ol>
        )}
        <Button
          type="button"
          variant="edit-outline"
          className="w-fit"
          disabled={draft.dates.length >= CALENDAR_LIMITS.dates}
          onClick={addDate}
        >
          <PlusIcon data-icon="inline-start" />
          {m.calendar_admin_add_date()}
        </Button>
      </section>

      {/*===== Rules =====*/}
      <section aria-labelledby="semester-rules" className="grid gap-3">
        <div className="grid gap-0.5">
          <h2 id="semester-rules" className="text-h4 text-heading">
            {m.calendar_admin_rules({ count: draft.rules.length })}
          </h2>
          <p className="text-body-sm text-muted-foreground">{m.calendar_admin_rules_hint()}</p>
        </div>
        {draft.rules.length > 0 && (
          <ol className="grid gap-2.5">
            {draft.rules.map((rule, at) => (
              <RuleRow
                key={rule.key}
                rule={rule}
                number={at + 1}
                first={at === 0}
                last={at === draft.rules.length - 1}
                problem={problemAt(`rules.${at}.text`)}
                onChange={(text) =>
                  setRules(draft.rules.map((each) => (each.key === rule.key ? { ...each, text } : each)))
                }
                onMove={(by) => moveRule(at, by)}
                onRemove={() => removeRule(rule.key)}
              />
            ))}
          </ol>
        )}
        <Button
          type="button"
          variant="edit-outline"
          className="w-fit"
          disabled={draft.rules.length >= CALENDAR_LIMITS.rules}
          onClick={() => setRules([...draft.rules, { key: crypto.randomUUID(), text: { fa: "" } }])}
        >
          <PlusIcon data-icon="inline-start" />
          {m.calendar_admin_add_rule()}
        </Button>
      </section>

      {/*===== Save =====*/}
      <div className="sticky bottom-0 -mx-gutter grid gap-3 border-t bg-background/95 px-gutter py-4 backdrop-blur">
        <FormAlert
          message={
            problems.dates ??
            problems.rules ??
            described?.message ??
            // The rows it names may be far up the page.
            (Object.keys(problems).length > 0 ? m.calendar_admin_check_fields() : undefined)
          }
        />
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="edit" disabled={save.isPending || !dirty}>
            <SaveIcon data-icon="inline-start" />
            {m.calendar_admin_save()}
          </Button>
          <span className="text-body-sm text-muted-foreground">
            {dirty ? m.calendar_admin_unsaved() : m.calendar_admin_no_changes()}
          </span>
        </div>
      </div>
    </form>
  );
}
