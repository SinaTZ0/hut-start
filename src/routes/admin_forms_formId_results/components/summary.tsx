import type { CSSProperties } from "react";

import { Badge } from "#/components/primitive/badge/badge";
import { formatDate, formatNumber, isoToDate } from "#/lib/locale";
import { localize } from "#/lib/localized-text";
import { fromJalali } from "#/lib/university/semester";
import { cn } from "#/lib/utils";
import type { FormResults, QuestionResult } from "#/orpc/form/contract";
import { m } from "#/paraglide/messages";

/*===== Summary =====*/
// The Summary tab (the plan's Results Page): the answer count, answers per day, then a chart per question in the form's
// order. Every chart is one series, so one hue (`chart-1`, with its own dark step), no legend, and the value at each
// bar's tip in text colors (the dataviz skill). Bars and numbers only, in plain HTML: no chart library.

const DAY_MS = 86_400_000;

/** Every day from the first answer to the last, the ones with none at zero, so the gaps show as gaps. */
function everyDay(perDay: FormResults["perDay"]): { day: string; count: number }[] {
  const [first] = perDay;
  const last = perDay.at(-1);
  if (!first || !last) return [];
  const counts = new Map(perDay.map((entry) => [entry.day, entry.count]));
  const days = [];
  for (let at = isoToDate(first.day).getTime(); at <= isoToDate(last.day).getTime(); at += DAY_MS) {
    const day = new Date(at).toISOString().slice(0, 10);
    days.push({ day, count: counts.get(day) ?? 0 });
  }
  return days;
}

const percent = (count: number, of: number) => formatNumber(of === 0 ? 0 : count / of, { style: "percent" });

export function Summary({ results }: { results: FormResults }) {
  const days = everyDay(results.perDay);
  // Sections numbered as the form page numbers them.
  const sectionNumbers = new Map<string, number>();
  for (const question of results.questions) {
    if (question.type === "section") sectionNumbers.set(question.id, sectionNumbers.size + 1);
  }

  return (
    <div className="grid gap-8">
      {/*===== Totals =====*/}
      <div className="flex flex-col gap-6 rounded-lg border bg-card p-6 md:flex-row">
        <div className="grid content-start gap-1">
          <p className="text-body-sm text-muted-foreground">{m.form_results_total()}</p>
          <p className="text-stat text-heading tabular-nums">{formatNumber(results.total)}</p>
          {results.versions.length > 1 && (
            <ul className="mt-2 grid gap-0.5 text-caption text-muted-foreground">
              {results.versions.map((version) => (
                <li key={version.number}>
                  {m.form_results_version_line({
                    number: version.number,
                    date: formatDate(version.publishedAt, { dateStyle: "medium" }),
                    count: version.answers,
                  })}
                </li>
              ))}
            </ul>
          )}
        </div>
        {days.length > 0 && (
          <figure className="grid min-w-0 flex-1 gap-2">
            <figcaption className="text-body-sm font-bold text-heading">{m.form_results_per_day()}</figcaption>
            <Columns
              columns={days.map(({ day, count }) => ({
                key: day,
                count,
                label: formatDate(isoToDate(day), { day: "numeric", month: "short", timeZone: "UTC" }),
              }))}
            />
          </figure>
        )}
      </div>

      {results.total === 0 && <p className="text-muted-foreground">{m.form_results_none_yet()}</p>}

      {/*===== Questions =====*/}
      {results.questions.map((question) => {
        if (question.type === "section") {
          return (
            <h2 key={question.id} dir="auto" className="mt-4 text-h3 text-heading">
              <span aria-hidden className="me-3 text-kicker font-bold text-highlight-text">
                {formatNumber(sectionNumbers.get(question.id) ?? 0, { minimumIntegerDigits: 2 })}
              </span>
              {localize(question.title)}
            </h2>
          );
        }
        return <QuestionCard key={question.id} question={question} />;
      })}
    </div>
  );
}

/*===== One Question =====*/

type Answering = Exclude<QuestionResult, { type: "section" }>;

function QuestionCard({ question }: { question: Answering }) {
  return (
    <section className="grid gap-4 rounded-lg border bg-card p-6">
      <header className="grid gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 dir="auto" className="text-h4 text-heading">
            {localize(question.title)}
          </h3>
          {question.removed && <Badge variant="outline">{m.form_results_removed()}</Badge>}
        </div>
        <p className="text-body-sm text-muted-foreground">{m.form_results_answered({ count: question.answered })}</p>
      </header>
      <QuestionChart question={question} />
    </section>
  );
}

function QuestionChart({ question }: { question: Answering }) {
  switch (question.type) {
    case "choice":
      return (
        <>
          {question.multiple && <p className="text-caption text-muted-foreground">{m.form_results_many_note()}</p>}
          <Bars
            rows={question.options.map((option) => ({
              key: option.id,
              label: localize(option.label),
              note: option.removed ? m.form_results_removed() : undefined,
              count: option.count,
              value: m.form_results_count_share({
                count: option.count,
                share: percent(option.count, question.answered),
              }),
            }))}
          />
        </>
      );

    case "scale":
      return (
        <div className="grid gap-4">
          {question.average !== null && (
            <p className="text-body-sm text-muted-foreground">
              {m.form_results_average_of({
                average: formatNumber(question.average, { maximumFractionDigits: 1 }),
                points: question.points,
              })}
            </p>
          )}
          <Columns
            labelled
            columns={question.counts.map((count, index) => ({
              key: String(index + 1),
              count,
              label: formatNumber(index + 1),
            }))}
          />
          <div aria-hidden className="flex justify-between gap-4 text-caption text-muted-foreground">
            <bdi>{question.lowLabel.fa ? localize(question.lowLabel) : null}</bdi>
            <bdi>{question.highLabel.fa ? localize(question.highLabel) : null}</bdi>
          </div>
        </div>
      );

    case "number":
      return (
        <dl className="grid grid-cols-3 gap-4">
          {(
            [
              [m.form_results_lowest, question.lowest],
              [m.form_results_average, question.average],
              [m.form_results_highest, question.highest],
            ] as const
          ).map(([label, value]) => (
            <div key={label()} className="grid gap-1">
              <dt className="text-body-sm text-muted-foreground">{label()}</dt>
              <dd className="text-stat-sm text-heading tabular-nums">
                {value === null ? "—" : formatNumber(value, { maximumFractionDigits: 2 })}
              </dd>
            </div>
          ))}
        </dl>
      );

    case "date":
      return question.months.length > 0 ? (
        <Bars
          rows={question.months.map(({ year, month, count }) => ({
            key: `${year}-${month}`,
            label: formatDate(fromJalali([year, month, 1]), {
              calendar: "persian",
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            }),
            count,
            value: formatNumber(count),
          }))}
        />
      ) : null;

    case "text":
    case "longText": {
      if (question.latest.length === 0) return null;
      const shown = question.latest.slice(0, SHOWN_TEXTS);
      const more = question.latest.slice(SHOWN_TEXTS);
      return (
        <div className="grid gap-2">
          <p className="text-caption text-muted-foreground">{m.form_results_latest()}</p>
          <TextList entries={shown} />
          {more.length > 0 && (
            <details className="group grid gap-2">
              <summary className="cursor-pointer text-body-sm font-bold text-edit group-open:mb-2">
                {m.form_results_more({ count: more.length })}
              </summary>
              <TextList entries={more} />
            </details>
          )}
        </div>
      );
    }

    case "consent":
      return null;
  }
}

/*===== Texts =====*/

// The rest of the sample waits behind «more», so a short-answer question doesn't fill the page.
const SHOWN_TEXTS = 5;

function TextList({ entries }: { entries: { text: string; createdAt: Date }[] }) {
  return (
    <ul className="grid divide-y rounded-md bg-background-alt">
      {entries.map((entry, index) => (
        <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-2.5">
          <p dir="auto" className="whitespace-pre-line">
            {entry.text}
          </p>
          <p className="text-caption text-muted-foreground">
            {formatDate(entry.createdAt, { dateStyle: "medium", timeStyle: "short" })}
          </p>
        </li>
      ))}
    </ul>
  );
}

/*===== Bars =====*/

/** Horizontal bars from one baseline, each with its label before it and its value at its tip. */
function Bars({ rows }: { rows: { key: string; label: string; note?: string; count: number; value: string }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <ul className="grid gap-3">
      {rows.map((row) => (
        <li key={row.key} className="grid gap-1 md:grid-cols-3 md:items-center md:gap-4">
          <span dir="auto" className={cn("text-body-sm", row.note && "text-muted-foreground")}>
            {row.label}
            {row.note && <span className="ms-2 text-caption">({row.note})</span>}
          </span>
          <span className="flex items-center gap-3 md:col-span-2">
            <span
              aria-hidden
              style={{ "--bar": `${(row.count / max) * 100}%` } as CSSProperties}
              className="h-3 w-(--bar) min-w-0.5 rounded-e-mark bg-chart-1"
            />
            <span className="shrink-0 text-body-sm text-heading tabular-nums">{row.value}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/*===== Columns =====*/

/**
 * Columns from one baseline, at most 24px thick. Each says its label and count on hover or focus; `labelled` also writes
 * every label and count, for a short row like a scale's points.
 */
function Columns({
  columns,
  labelled = false,
}: {
  columns: { key: string; label: string; count: number }[];
  labelled?: boolean;
}) {
  const max = Math.max(1, ...columns.map((column) => column.count));
  const first = columns[0];
  const last = columns.at(-1);

  return (
    <div className="grid gap-1">
      <ul className="flex h-32 items-end gap-0.5 border-b">
        {columns.map((column) => (
          <li key={column.key} className="group relative flex h-full flex-1 flex-col items-center justify-end">
            {labelled && (
              <span className="mb-1 text-caption text-heading tabular-nums">{formatNumber(column.count)}</span>
            )}
            <span
              // A mark to hover and to reach by keyboard, saying what the column shows.
              tabIndex={labelled ? undefined : 0}
              aria-label={m.form_results_column({ label: column.label, count: column.count })}
              // Room above the tallest for its count, when counts are written.
              style={{ "--bar": `${(column.count / max) * (labelled ? 80 : 100)}%` } as CSSProperties}
              className="h-(--bar) w-full max-w-6 rounded-t-mark bg-chart-1 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
            />
            {!labelled && (
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full z-10 mb-1 rounded-sm bg-popover px-2 py-1 text-caption whitespace-nowrap text-popover-foreground opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-has-focus-visible:opacity-100"
              >
                {m.form_results_column({ label: column.label, count: column.count })}
              </span>
            )}
          </li>
        ))}
      </ul>
      {labelled ? (
        <ul aria-hidden className="flex gap-0.5">
          {columns.map((column) => (
            <li key={column.key} className="flex-1 text-center text-caption text-muted-foreground">
              {column.label}
            </li>
          ))}
        </ul>
      ) : (
        first &&
        last && (
          <div aria-hidden className="flex justify-between text-caption text-muted-foreground">
            <span>{first.label}</span>
            {last !== first && <span>{last.label}</span>}
          </div>
        )
      )}
    </div>
  );
}
