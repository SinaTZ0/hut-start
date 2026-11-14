import { useSuspenseQuery } from "@tanstack/react-query";

import { type Page, type PageId, type PageOverrides, pageName, resolvePageText } from "#/lib/pages";
import type { NavLink } from "#/lib/university/navigation";
import { orpc } from "#/orpc/client";
import type { PageMetaOverride } from "#/orpc/page-meta/contract";

/*===== Page Names, with the Admin's Choices =====*/
// The registry gives every page a name and its search text; the admin may choose others on the metadata page
// (docs/frontend/pages.md → What the Admin Chooses). The site's layout loads those choices once (`pageMetaQuery`),
// before any page renders, and these read them: `pageText` in a route's `head`, `usePageNames` in a component.

export const pageMetaQuery = () => orpc.pageMeta.list.queryOptions();

const SITE_LAYOUT = "/_site-layout";

function toOverrides(list: PageMetaOverride[]): PageOverrides {
  return new Map(list.map((one) => [one.pageId, one]));
}

/*===== In a Route's Head =====*/

type HeadArgsLike = { matches: ReadonlyArray<{ routeId: string; loaderData?: unknown }> };

/**
 * A page's `<title>`, search description and link preview, for `pageMeta({ args, ...pageText({ args, id }) })`. The
 * choices come from the site layout's loader; a page outside the layout gets the registry's.
 */
export function pageText({ args, id }: { args: HeadArgsLike; id: PageId }): ReturnType<typeof resolvePageText> {
  const loaded = args.matches.find((match) => match.routeId === SITE_LAYOUT)?.loaderData as
    PageMetaOverride[] | undefined;
  return resolvePageText({ id, overrides: toOverrides(loaded ?? []) });
}

/*===== In a Component =====*/

export type PageNames = {
  /** What the page is called. */
  name: (entry: Page) => string;
  /** Its breadcrumb: the short name where the registry has one («برق»), else the name. */
  crumb: (entry: Page) => string;
  /** A menu link's label: the page's name when the link names a whole page, else the link's own words. */
  link: (link: NavLink) => string;
};

/** Names pages as the admin chose. Suspends until the choices are loaded, which the site's layout does first. */
export function usePageNames(): PageNames {
  const { data: overrides } = useSuspenseQuery({ ...pageMetaQuery(), select: toOverrides });
  const name = (entry: Page) => pageName({ entry, overrides });
  return {
    name,
    crumb: (entry) => entry.short?.() ?? name(entry),
    link: (link) => (link.page ? name(link.page) : link.label()),
  };
}
