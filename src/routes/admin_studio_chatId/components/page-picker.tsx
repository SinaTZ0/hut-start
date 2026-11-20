import { CheckIcon, ChevronDownIcon, CornerDownLeftIcon, SearchIcon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { Input } from "#/components/primitive/input/input";
import { Popover, PopoverContent, PopoverTrigger } from "#/components/primitive/popover/popover";
import { formatNumber } from "#/lib/locale";
import { NO_OVERRIDES, type Page, PAGES, pageName, type SectionId } from "#/lib/pages";
import { cn } from "#/lib/utils";
import { m } from "#/paraglide/messages";

/*===== Groups =====*/
// The site's pages as its main menu sorts them, so the admin finds a page where the site puts it: the request's own
// pages, then Home with the pages under no section, then the four sections, each led by its own page.

type PickerPage = { path: string; name: string };
type PickerGroup = { id: string; label: string; pages: PickerPage[] };

const SECTIONS: { id: SectionId; label: () => string }[] = [
  { id: "about", label: m.nav_about },
  { id: "education", label: m.nav_education },
  { id: "research", label: m.nav_research },
  { id: "campus-life", label: m.nav_campus_life },
];

/** Groups open before the admin opens any: the request's own pages and Home's. */
const OPEN_FIRST = ["own", "general"];

/** The section a page sits under: its own for a section's page, none for Home and the pages outside the menu. */
function sectionOf(entry: Page): SectionId | undefined {
  return entry.group === "section" ? (entry.id as SectionId) : entry.section;
}

/** A registry page as the picker lists it, under the name the site gives it; Home as the crumbs call it. */
function named(entry: Page): PickerPage {
  const name = entry.group === "home" ? m.nav_tab_home() : pageName({ entry, overrides: NO_OVERRIDES });
  return { path: entry.path, name };
}

/** The request's pages (named from the registry, or as a new page), then the site's pages by section. */
function pickerGroups(own: string[]): PickerGroup[] {
  const ownPages = own.map((path) => {
    const entry = PAGES.find((candidate) => candidate.path === path);
    return entry ? named(entry) : { path, name: m.studio_picker_new_page() };
  });
  return [
    { id: "own", label: m.studio_picker_group_request(), pages: ownPages },
    {
      id: "general",
      label: m.studio_picker_group_general(),
      pages: PAGES.filter((entry) => sectionOf(entry) === undefined).map(named),
    },
    ...SECTIONS.map(({ id, label }) => ({
      id,
      label: label(),
      // The section's own page first, then its pages in the registry's order.
      pages: PAGES.filter((entry) => sectionOf(entry) === id)
        .toSorted((a, b) => Number(b.group === "section") - Number(a.group === "section"))
        .map(named),
    })),
  ].filter((group) => group.pages.length > 0);
}

/** `path` when it's a path on this site the frame can be sent to; `null` otherwise. */
function typedPath(query: string): string | null {
  const path = query.trim();
  return path.startsWith("/") && !path.startsWith("//") && !/\s/.test(path) ? path : null;
}

/** ↑ and ↓ move between the picker's rows; up from the first goes back to the search field. */
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const rows = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-picker-row]")];
  if (rows.length === 0) return;
  event.preventDefault();
  const at = rows.indexOf(document.activeElement as HTMLElement);
  const next = event.key === "ArrowDown" ? Math.min(at + 1, rows.length - 1) : at - 1;
  // Up from the first row goes back to the search field.
  if (next < 0) event.currentTarget.querySelector<HTMLElement>("input")?.focus();
  else rows[next]?.focus();
}

/*===== Page Picker =====*/

/**
 * The preview's address field: the page the frame is on, in the site's own (English) path, with the dev server's state
 * as a dot before it. It opens a list of the site's pages to send the frame to, read from the page registry
 * (`src/lib/pages.ts`): a search field (a page's name or path; a typed path is offered as it is), then the pages in
 * folding groups. Each row has the page's name at its start and its path at its end.
 *
 * The groups fold in place, so the ones below a group the admin opens move down rather than being hidden behind tabs
 * (docs/future-plan/cms/studio-rework.md → 2). A search opens every group with a match.
 *
 * ↑ and ↓ move between the rows, from the search field too; Enter in the search field picks the first match.
 */
export function PagePicker({
  current,
  own,
  status,
  onPick,
}: {
  /** The path the frame is on. */
  current: string;
  /** The request's own pages, first in the list. */
  own: string[];
  /** The dev server's state, shown as a dot before the path. */
  status: ReactNode;
  onPick: (path: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [opened, setOpened] = useState<string[]>(OPEN_FIRST);
  const groups = pickerGroups(own);
  const total = PAGES.length;

  /*------ Search ------*/
  const needle = query.trim().toLowerCase();
  const shown = groups
    .map((group) => ({
      ...group,
      pages: needle
        ? group.pages.filter(
            (entry) => entry.name.toLowerCase().includes(needle) || entry.path.toLowerCase().includes(needle),
          )
        : group.pages,
    }))
    .filter((group) => group.pages.length > 0);
  const typed = typedPath(query);
  const offerTyped = typed !== null && !shown.some((group) => group.pages.some((entry) => entry.path === typed));

  const pick = (path: string) => {
    setOpen(false);
    setQuery("");
    onPick(path);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/*------ Address ------*/}
      <PopoverTrigger
        render={
          // Left to right in both languages, like a browser's address bar: the dot, the path, then the menu's arrow.
          <Button
            dir="ltr"
            variant="outline"
            size="sm"
            className="max-w-md min-w-0 flex-1 justify-start"
            aria-label={m.studio_picker_trigger({ path: current })}
          />
        }
      >
        {status}
        <span className="min-w-0 flex-1 truncate text-start font-mono text-caption">{current}</span>
        <ChevronDownIcon data-icon="inline-end" />
      </PopoverTrigger>

      <PopoverContent align="start" variant="flush" className="w-120" onKeyDown={moveFocus}>
        {/*------ Search ------*/}
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <SearchIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <Input
            variant="compact"
            aria-label={m.studio_picker_search()}
            placeholder={m.studio_picker_search()}
            value={query}
            className="flex-1"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              const first = offerTyped ? typed : shown[0]?.pages[0]?.path;
              if (first) pick(first);
            }}
          />
        </div>

        {/*------ Pages ------*/}
        <div className="max-h-96 overflow-y-auto py-1">
          {offerTyped && (
            <PageRow path={typed} name={m.studio_picker_go()} current={false} onPick={pick}>
              <CornerDownLeftIcon aria-hidden className="size-4 text-muted-foreground" />
            </PageRow>
          )}
          {shown.length === 0 && !offerTyped && (
            <p className="px-4 py-6 text-center text-body-sm text-muted-foreground">{m.studio_picker_none()}</p>
          )}
          {shown.map((group) => {
            const expanded = needle !== "" || opened.includes(group.id);
            return (
              <div key={group.id} className="border-t first:border-t-0">
                <button
                  type="button"
                  data-picker-row
                  aria-expanded={expanded}
                  className="flex h-10 w-full items-center gap-2 px-3 text-start text-body-sm font-bold text-heading outline-none hover:bg-accent focus-visible:bg-accent"
                  onClick={() =>
                    setOpened((ids) =>
                      ids.includes(group.id) ? ids.filter((id) => id !== group.id) : [...ids, group.id],
                    )
                  }
                >
                  <ChevronDownIcon
                    aria-hidden
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
                      !expanded && "-rotate-90 rtl:rotate-90",
                    )}
                  />
                  <span className="min-w-0 flex-1 truncate">{group.label}</span>
                  <span className="shrink-0 rounded-full bg-muted px-2 text-caption font-normal text-muted-foreground tabular-nums">
                    {formatNumber(group.pages.length)}
                  </span>
                </button>
                {expanded && (
                  <ul className="pb-1.5">
                    {group.pages.map((entry) => (
                      <li key={entry.path}>
                        <PageRow path={entry.path} name={entry.name} current={entry.path === current} onPick={pick} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        {/*------ Foot ------*/}
        <p className="flex justify-between gap-3 border-t px-3 py-2 text-caption text-muted-foreground">
          <span>{m.studio_picker_count({ count: total })}</span>
          <span>{m.studio_picker_keys()}</span>
        </p>
      </PopoverContent>
    </Popover>
  );
}

/*===== Page Row =====*/

/**
 * A page in the list: its name at the row's start and its path at the end. The two are spread apart rather than the
 * path pushed by a margin: a margin on the left-to-right path resolves in its own direction and, in Persian, glues it
 * to the name (the mockup's first try did that).
 */
function PageRow({
  path,
  name,
  current,
  onPick,
  children,
}: {
  path: string;
  name: string;
  current: boolean;
  onPick: (path: string) => void;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      data-picker-row
      aria-current={current ? "page" : undefined}
      className="flex h-9 w-full items-center justify-between gap-4 ps-9 pe-3 text-start text-body-sm outline-none hover:bg-accent focus-visible:bg-accent aria-[current=page]:font-bold aria-[current=page]:text-heading"
      onClick={() => onPick(path)}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        {current && <CheckIcon aria-hidden className="size-4 shrink-0 text-brand-text" />}
        {children}
        <span className="truncate">{name}</span>
      </span>
      <span dir="ltr" className="max-w-1/2 min-w-0 shrink-0 truncate font-mono text-caption text-muted-foreground">
        {path}
      </span>
    </button>
  );
}
