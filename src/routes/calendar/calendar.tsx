import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarDaysIcon, DownloadIcon, MousePointerClickIcon, PencilIcon } from "lucide-react";
import { type ReactNode, useCallback, useMemo, useRef } from "react";
import { z } from "zod";

import { Badge } from "#/components/primitive/badge/badge";
import { Button } from "#/components/primitive/button/button";
import { FilterChips } from "#/components/shared/filter-chips/filter-chips";
import { Editable } from "#/components/shared/editable/editable";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { formatNumber } from "#/lib/locale";
import { pageText, usePageNames } from "#/lib/page-names";
import { page } from "#/lib/pages";
import { schema } from "#/content/calendar";
import { contentAt } from "#/lib/content/path";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { pageMeta } from "#/lib/seo";
import { cn } from "#/lib/utils";
import { PAGE_DRAWINGS } from "#/lib/university/drawings";
import {
  cohortName,
  fromJalali,
  isForCohort,
  semesterSpan,
  semesterState,
  todayInTehran,
} from "#/lib/university/semester";
import { orpc } from "#/orpc/client";
import type { CurrentSemester } from "#/orpc/calendar/contract";
import { m } from "#/paraglide/messages";
import { MonthGrid } from "./components/month-grid";
import { MyDates } from "./components/my-dates";
import { KindSwatch, TodaySwatch } from "./components/swatches";
import { datesByDay, dayNumber, KINDS, semesterMonths, weekdays } from "./days";
import { useScrolledPast } from "./hooks/use-scrolled-past";

/*===== Search =====*/
// The reader's entry year (`/calendar?cohort=1403`), so a shared link opens on the same dates. It travels as a number:
// the router reads digits in the URL back as one, and writes a string of digits in quotes (`?cohort=%221403%22`). A
// year the semester doesn't offer (a link from an older term) counts as none picked.

const searchSchema = z.object({
  cohort: z.number().int().optional().catch(undefined),
  edit: editSearchParam,
});

/*===== Route =====*/
// The page's heading is its stored document (`src/content/calendar.ts`); its `<title>` and description are the registry's.

const EDIT_RELOADS = [pageContentQuery("calendar").queryKey];

const semesterQuery = () => orpc.calendar.current.queryOptions();

const at = contentAt({ page: "calendar", schema });

export const Route = createFileRoute("/_site-layout/calendar")({
  validateSearch: searchSchema,
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pageContentQuery("calendar")),
      context.queryClient.ensureQueryData(semesterQuery()),
    ]),
  head: (args) => pageMeta({ args, ...pageText({ args, id: "calendar" }) }),
  component: CalendarPage,
});

/*===== Helpers =====*/

/** A Jalali year without a thousands separator: «۱۴۰۳», not «۱٬۴۰۳». */
const year = (value: number) => formatNumber(value, { useGrouping: false });

/** The entry years as the picker names them. The chips' values are strings; the search holds the year as a number. */
const cohortChips = (years: number[]) =>
  years.map((each) => ({ value: String(each), label: cohortName({ year: each, first: years[0] ?? each }) }));

/** «تقویم ورودی ۱۴۰۴», the year in red: the one word that must not go unnoticed when it's the wrong one. */
function CalendarFor({ cohort, first }: { cohort: number; first: number }) {
  return (
    <>
      {m.calendar_for()} <span className="text-destructive">{cohortName({ year: cohort, first })}</span>
    </>
  );
}

/** The official calendar, as the university published it (an image and a PDF). */
function SourceLink({ href }: { href: string }) {
  return (
    <SiteLink
      href={href}
      className="inline-flex items-center gap-1.5 text-body-sm font-bold text-brand-text hover:underline"
    >
      <DownloadIcon aria-hidden className="size-4" />
      {m.home_term_source()}
    </SiteLink>
  );
}

/*===== Page =====*/

/**
 * This semester's dates as a wall calendar for one entry year: the reader picks theirs first, then gets one grid per
 * month with each date's kind as a colour, their dates listed beside it, and the rules that go with them after. Until
 * they pick, the calendar of every date shows greyed out under a prompt, so the page still shows what it holds (and
 * crawlers read it).
 */
function CalendarPage() {
  const { content } = usePageContent<typeof schema>("calendar");
  const { data: semester } = useSuspenseQuery(semesterQuery());
  const editing = useEditing();
  const entry = page("calendar");
  const names = usePageNames();

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <PageHero
        id="calendar-title"
        crumbs={[{ label: m.nav_education(), href: "/education" }, { label: names.crumb(entry) }]}
        title={<Editable target={at("title")} value={content.title} />}
        lede={(content.lede || editing) && <Editable target={at("lede")} value={content.lede} />}
        drawing={PAGE_DRAWINGS.calendar}
      >
        {/*------ Term ------*/}
        {semester && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Badge variant="highlight-soft">
              <CalendarDaysIcon aria-hidden />
              {semester.name} · {m.calendar_term_code({ code: year(semester.code) })}
            </Badge>
            {semester.sourceHref && <SourceLink href={semester.sourceHref} />}
          </div>
        )}
      </PageHero>

      {semester ? (
        <TermCalendar
          semester={semester}
          rulesTitle={<Editable target={at("rulesTitle")} value={content.rulesTitle} />}
        />
      ) : (
        // Only on a server whose calendar was never loaded (`seed pages calendar`).
        <section className="border-t bg-background-alt">
          <p className="mx-auto max-w-site px-gutter py-12 text-muted-foreground md:py-section">{m.calendar_none()}</p>
        </section>
      )}
    </EditablePage>
  );
}

/*===== Term Calendar =====*/

function TermCalendar({ semester, rulesTitle }: { semester: CurrentSemester; rulesTitle: ReactNode }) {
  const years = semester.entryYears;
  const firstYear = years[0] ?? 0;
  const searched = Route.useSearch().cohort;
  const cohort = years.includes(searched ?? Number.NaN) ? searched : undefined;
  const navigate = Route.useNavigate();

  // Today in Tehran, once per page view, as on the home page.
  const state = useMemo(() => semesterState({ events: semester.events, today: todayInTehran() }), [semester]);
  const months = semesterMonths(semesterSpan(semester.events));
  const weekRow = weekdays();
  // Registration and add and drop fall on different days per entry year: once a year is picked, the others' dates drop
  // out, and a date for several years (1403 and 1404) stays for each of them.
  const mine = useMemo(
    () => state.events.filter((event) => isForCohort({ event, cohort: cohort ?? "all" })),
    [state, cohort],
  );
  const dates = useMemo(() => datesByDay(mine), [mine]);
  const today = dayNumber(fromJalali(state.today));

  // A filter, not a new page: no history entry and no jump to the top.
  const changeCohort = useCallback(
    (next: string) =>
      void navigate({
        search: (prev) => ({ ...prev, cohort: Number(next) }),
        replace: true,
        resetScroll: false,
      }),
    [navigate],
  );
  // Back to the prompt and its chips, wherever the reader is in the calendar.
  const clearCohort = useCallback(
    () =>
      void navigate({
        search: (prev) => ({ ...prev, cohort: undefined }),
        replace: true,
        resetScroll: false,
      }),
    [navigate],
  );

  // A reader deep in the calendar no longer sees its heading; the bar keeps their year in sight.
  const headingRef = useRef<HTMLDivElement>(null);
  const showBar = useScrolledPast({ ref: headingRef, enabled: cohort !== undefined });

  return (
    <>
      {/*===== Calendar =====*/}
      <section aria-labelledby="calendar-term-title" className="border-t bg-background-alt">
        <div className="mx-auto max-w-site px-gutter py-12 md:py-section">
          {/*------ Entry Year ------*/}
          {/* Unpicked, the chips; picked, the year as the section's heading, so the calendar says whose it is. */}
          <div ref={headingRef} className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
            {cohort ? (
              <>
                <h2 id="calendar-term-title" className="text-h2">
                  <CalendarFor cohort={cohort} first={firstYear} />
                </h2>
                <Button variant="secondary" size="sm" onClick={clearCohort}>
                  <PencilIcon aria-hidden />
                  {m.calendar_change_year()}
                </Button>
              </>
            ) : (
              <>
                <h2 id="calendar-term-title" className="sr-only">
                  {semester.name}
                </h2>
                <span aria-hidden className="text-body font-bold text-heading">
                  {m.calendar_cohort_caption()}
                </span>
                <FilterChips
                  label={m.calendar_cohort_label()}
                  value={cohort === undefined ? undefined : String(cohort)}
                  onValueChange={changeCohort}
                  chips={cohortChips(years)}
                />
              </>
            )}
          </div>
          <hr className="my-8 border-border" />

          {/*------ Year Bar ------*/}
          {/* Sticks under the header while the calendar is on screen, once its heading has scrolled away. It hangs from a
              zero-height holder, so showing it never moves the calendar. */}
          {cohort && (
            <div className="sticky top-2 z-20 h-0 lg:top-21">
              <div
                inert={!showBar}
                className={cn(
                  "absolute inset-x-0 top-0 flex justify-center transition duration-200 motion-reduce:transition-none",
                  !showBar && "pointer-events-none -translate-y-2 opacity-0",
                )}
              >
                <p className="flex items-center gap-3 rounded-full border border-highlight bg-highlight-surface py-1 ps-4 pe-1 text-body font-bold text-heading shadow-md">
                  <span>
                    <CalendarFor cohort={cohort} first={firstYear} />
                  </span>
                  <Button variant="ghost" size="sm" onClick={clearCohort}>
                    <PencilIcon aria-hidden />
                    {m.calendar_change_year()}
                  </Button>
                </p>
              </div>
            </div>
          )}

          <div className="relative">
            {/* Unpicked, the calendar stays in view but out of reach (`inert`): grey, faint and blurred under the prompt. */}
            <div
              inert={!cohort}
              className={cn(
                "grid gap-10 transition duration-300 motion-reduce:transition-none lg:grid-cols-12",
                !cohort && "opacity-45 blur-xs grayscale select-none",
              )}
            >
              <div className="lg:col-span-8">
                {/*------ Legend ------*/}
                <ul className="mb-6 flex flex-wrap gap-x-4.5 gap-y-1.5 text-body-sm font-semibold text-foreground">
                  {KINDS.map(({ kind, label }) => (
                    <li key={kind} className="inline-flex items-center gap-2">
                      <KindSwatch kind={kind} />
                      {label()}
                    </li>
                  ))}
                  <li className="inline-flex items-center gap-2">
                    <TodaySwatch />
                    {m.home_term_today()}
                  </li>
                </ul>

                {/*------ Months ------*/}
                <div className="grid gap-x-6 gap-y-7 sm:grid-cols-2">
                  {months.map((month) => (
                    <MonthGrid key={month.key} month={month} weekdays={weekRow} dates={dates} today={today} />
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4">
                <MyDates events={mine} cohort={cohort} firstYear={firstYear} />
              </div>
            </div>

            {/*------ Prompt ------*/}
            {/* It rides down the calendar with the reader, so it's in view wherever they are in it, and holds the same
                year chips as the row above, so the reader picks right where they're asked to. */}
            {!cohort && (
              <div className="absolute inset-0 flex justify-center px-4 pt-16">
                <div className="sticky top-1/3 flex h-fit flex-col items-center gap-4 rounded-md border bg-card px-6 py-5 text-center shadow-md">
                  <p className="flex items-center gap-3 text-h4">
                    <MousePointerClickIcon aria-hidden className="size-5 shrink-0 text-brand-text" />
                    {m.calendar_pick_year()}
                  </p>
                  <FilterChips
                    label={m.calendar_cohort_label()}
                    value={undefined}
                    onValueChange={changeCohort}
                    chips={cohortChips(years)}
                    className="justify-center"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/*===== Rules =====*/}
      {semester.rules.length > 0 && (
        <section aria-labelledby="calendar-rules-title" className="border-t bg-background">
          <div className="mx-auto max-w-site px-gutter py-12 md:py-section">
            <RuledHeading
              id="calendar-rules-title"
              title={rulesTitle}
              action={semester.sourceHref && <SourceLink href={semester.sourceHref} />}
            />
            <ol className="mt-6 max-w-4xl">
              {semester.rules.map((rule, index) => (
                <li
                  // A rule has no id of its own, and the list is never reordered here.
                  key={index}
                  className="flex gap-3 border-b py-3.5 text-justify text-body leading-loose hyphens-auto"
                >
                  <span aria-hidden className="w-6 shrink-0 font-extrabold text-highlight-text">
                    {formatNumber(index + 1)}
                  </span>
                  {rule}
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
    </>
  );
}
