import { isCopyable } from "#/lib/new-page/target";
import { NO_OVERRIDES, type Page, PAGES, pageName, type SectionId } from "#/lib/pages";
import { m } from "#/paraglide/messages";

/*===== Page Groups =====*/
// The site's pages as its main menu sorts them, so the admin finds a page where the site puts it: Home with the pages
// under no section, then the four sections, each led by its own page. The preview's page picker puts the request's own
// pages before them; the new-request form lists them as they are.

/** `copyable`: the new-request form offers a copy of it (`isCopyable`). */
export type GroupPage = { id?: string; path: string; name: string; copyable?: boolean };
export type PageGroup = { id: string; label: string; pages: GroupPage[] };

const SECTIONS: { id: SectionId; label: () => string }[] = [
  { id: "about", label: m.nav_about },
  { id: "education", label: m.nav_education },
  { id: "research", label: m.nav_research },
  { id: "campus-life", label: m.nav_campus_life },
];

/** The section a page sits under: its own for a section's page, none for Home and the pages outside the menu. */
function sectionOf(entry: Page): SectionId | undefined {
  return entry.group === "section" ? (entry.id as SectionId) : entry.section;
}

/** A registry page as the lists show it, under the name the site gives it; Home as the crumbs call it. */
export function named(entry: Page): GroupPage {
  const name = entry.group === "home" ? m.nav_tab_home() : pageName({ entry, overrides: NO_OVERRIDES });
  return { id: entry.id, path: entry.path, name, copyable: isCopyable(entry) };
}

/** The site's pages: Home and the general pages, then each section's. */
export function siteGroups(): PageGroup[] {
  return [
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

/** `groups` with only the pages whose name or path holds `needle` (already lowercased), and no empty groups. */
export function filterGroups({ groups, needle }: { groups: PageGroup[]; needle: string }): PageGroup[] {
  if (!needle) return groups;
  return groups
    .map((group) => ({
      ...group,
      pages: group.pages.filter(
        (entry) => entry.name.toLowerCase().includes(needle) || entry.path.toLowerCase().includes(needle),
      ),
    }))
    .filter((group) => group.pages.length > 0);
}
