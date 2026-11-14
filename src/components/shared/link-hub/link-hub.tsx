import type { LucideIcon } from "lucide-react";
import { SearchXIcon } from "lucide-react";
import type { ReactNode } from "react";

import { FilterChips } from "#/components/shared/filter-chips/filter-chips";
import { ItemGroup } from "#/components/primitive/item/item";
import { LinkRow } from "#/components/shared/link-row/link-row";
import { type Crumb, PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { SearchField } from "#/components/shared/search-field/search-field";
import { useSearchText } from "#/hooks/use-search-text";
import { matchesSearch, searchWords } from "#/lib/persian-text";
import { cn } from "#/lib/utils";
import { m } from "#/paraglide/messages";

/*===== Types =====*/

export type HubItem = {
  id: string;
  href: string;
  title: string;
  description: string | null;
  icon: LucideIcon;
  internalOnly?: boolean;
  /** Extra search terms, not shown. */
  keywords?: string[];
  /** What shows in the title's and the description's places while the page is edited, and what changes the link. */
  edit?: { title: ReactNode; description: ReactNode; link?: ReactNode };
};

export type HubGroup = {
  id: string;
  title: string;
  summary: string;
  items: HubItem[];
  /** What shows in the title's and the summary's places while the page is edited. */
  edit?: { title: ReactNode; summary: ReactNode };
};

/** The chip that shows every group. */
export const ALL_GROUPS = "all";

/*===== Link Hub =====*/

/**
 * A page of links grouped by what a person goes there to do (the systems, the payment gateways): a search field and a
 * chip per group over numbered sections, each an index of ruled rows. The page owns `group` and `query` (they live in its URL) and is told
 * of changes. Searching reads the texts, so it still works while the page is edited.
 */
export function LinkHub({
  id,
  crumbs,
  title,
  lede,
  drawing,
  searchLabel,
  searchPlaceholder,
  groups,
  group,
  query,
  onGroupChange,
  onQueryChange,
}: {
  id: string;
  crumbs: Crumb[];
  title: ReactNode;
  lede: ReactNode;
  drawing: string;
  searchLabel: string;
  searchPlaceholder: string;
  groups: HubGroup[];
  /** A group's id, or `ALL_GROUPS`. */
  group: string;
  query: string;
  onGroupChange: (group: string) => void;
  onQueryChange: (query: string) => void;
}) {
  const [text, setText] = useSearchText({ value: query, onCommit: onQueryChange });
  const words = searchWords(query);
  const current = groups.some((candidate) => candidate.id === group) ? group : ALL_GROUPS;

  const shown = groups
    .filter((candidate) => current === ALL_GROUPS || candidate.id === current)
    .map((candidate) => ({
      ...candidate,
      items: candidate.items.filter((item) =>
        matchesSearch(words, [item.title, item.description, ...(item.keywords ?? [])]),
      ),
    }))
    .filter((candidate) => candidate.items.length > 0);
  const total = groups.reduce((sum, candidate) => sum + candidate.items.length, 0);

  return (
    <>
      <PageHero id={id} crumbs={crumbs} title={title} lede={lede} drawing={drawing}>
        <SearchField label={searchLabel} placeholder={searchPlaceholder} value={text} onValueChange={setText} />
        <FilterChips
          label={m.hub_filter_label()}
          value={current}
          onValueChange={onGroupChange}
          chips={[
            { value: ALL_GROUPS, label: m.common_all(), count: total },
            ...groups.map((candidate) => ({
              value: candidate.id,
              label: candidate.title,
              count: candidate.items.length,
            })),
          ]}
        />
      </PageHero>

      {/*===== Groups =====*/}
      <div aria-live="polite">
        {shown.length === 0 && (
          <div className="mx-auto max-w-site px-gutter pb-section">
            <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-strong bg-card px-6 py-16 text-center text-muted-foreground">
              <SearchXIcon aria-hidden className="size-8 text-brand-text" />
              <p>{m.hub_empty({ query })}</p>
            </div>
          </div>
        )}
        {shown.map((candidate, index) => (
          <section
            key={candidate.id}
            aria-labelledby={`${id}-${candidate.id}`}
            className={cn("border-t", index % 2 === 0 ? "bg-background-alt" : "bg-background")}
          >
            <div className="mx-auto max-w-site px-gutter py-12 md:py-14">
              <RuledHeading
                id={`${id}-${candidate.id}`}
                number={groups.findIndex((each) => each.id === candidate.id) + 1}
                title={candidate.edit?.title ?? candidate.title}
              />
              <p className="mt-2 text-body-sm text-muted-foreground">{candidate.edit?.summary ?? candidate.summary}</p>
              <ItemGroup variant="strips" className="mt-6">
                {candidate.items.map((item) => (
                  <LinkRow
                    key={item.id}
                    href={item.href}
                    title={item.edit?.title ?? item.title}
                    description={item.edit ? item.edit.description : item.description}
                    icon={item.icon}
                    internalOnly={item.internalOnly}
                    linkControl={item.edit?.link}
                  />
                ))}
              </ItemGroup>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
