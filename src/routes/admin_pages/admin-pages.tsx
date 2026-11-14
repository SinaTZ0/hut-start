import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { TriangleAlertIcon } from "lucide-react";

import { Badge } from "#/components/primitive/badge/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/primitive/table/table";
import { pageMetaQuery } from "#/lib/page-names";
import {
  type Page,
  type PageGroup,
  type PageId,
  type PageOverrides,
  pageName,
  PAGES,
  resolvePageText,
} from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { PAGE_META_LIMITS } from "#/orpc/page-meta/constants";
import type { PageMetaOverride } from "#/orpc/page-meta/contract";
import { m } from "#/paraglide/messages";

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/pages")({
  loader: ({ context }) => context.queryClient.ensureQueryData(pageMetaQuery()),
  head: (args) => pageMeta({ args, title: m.page_meta_admin_title(), index: false }),
  component: PagesPage,
});

/*===== Groups =====*/

// In the registry's own order of groups; message functions, read when the page renders (docs/frontend/i18n.md).
const GROUPS: { group: PageGroup; label: () => string }[] = [
  { group: "home", label: m.page_meta_group_home },
  { group: "section", label: m.page_meta_group_section },
  { group: "department", label: m.page_meta_group_department },
  { group: "department-labs", label: m.page_meta_group_department_labs },
  { group: "office", label: m.page_meta_group_office },
  { group: "standalone", label: m.page_meta_group_standalone },
  { group: "app", label: m.page_meta_group_app },
];

/*===== What Each Row Shows =====*/

type Row = {
  entry: Page;
  name: string;
  title: string;
  description: string | undefined;
  changed: boolean;
  warnings: string[];
};

function hasChoice(own: PageMetaOverride | undefined): boolean {
  return Boolean(own && (own.name || own.searchTitle || own.description || own.image));
}

/**
 * Every page as a visitor in the admin's language sees it, with what stands out: a title or description search engines
 * cut off, no description at all, or a title another page has too (rule 1's why: side by side, these show).
 */
function describePages(overrides: PageOverrides): Row[] {
  const all = PAGES.map((entry) => {
    const { title, description } = resolvePageText({ id: entry.id as PageId, overrides });
    return { entry, name: pageName({ entry, overrides }), title, description };
  });
  const titleCount = new Map<string, number>();
  for (const { title } of all) titleCount.set(title, (titleCount.get(title) ?? 0) + 1);

  return all.map((row) => {
    // The home page's title is the site's name, not its registry text, so only its description is weighed.
    const home = row.entry.group === "home";
    const warnings = [
      !home && row.title.length > PAGE_META_LIMITS.searchTitle.shown && m.page_meta_warn_title_long(),
      !home && (titleCount.get(row.title) ?? 0) > 1 && m.page_meta_warn_duplicate(),
      !home && !row.description && m.page_meta_warn_no_description(),
      (row.description?.length ?? 0) > PAGE_META_LIMITS.description.shown && m.page_meta_warn_description_long(),
    ].filter((warning) => warning !== false);
    return { ...row, changed: hasChoice(overrides.get(row.entry.id)), warnings };
  });
}

/*===== Page =====*/

/** Every page the registry lists, by group, as menus and search show it now; each opens its own form. */
function PagesPage() {
  const { data } = useSuspenseQuery(pageMetaQuery());
  const overrides: PageOverrides = new Map(data.map((one) => [one.pageId, one]));
  const all = describePages(overrides);

  return (
    <div className="mx-auto grid max-w-site gap-8 px-gutter py-8">
      <div className="grid max-w-160 gap-1.5">
        <h1 className="text-h2 text-heading">{m.page_meta_admin_title()}</h1>
        <p className="text-muted-foreground">{m.page_meta_admin_lede()}</p>
      </div>

      {GROUPS.map(({ group, label }) => {
        const inGroup = all.filter((row) => row.entry.group === group);
        if (inGroup.length === 0) return null;
        return (
          <section key={group} aria-labelledby={`pages-${group}`} className="grid gap-2">
            <h2 id={`pages-${group}`} className="text-h4 text-heading">
              {label()}
            </h2>
            <PagesTable rows={inGroup} />
          </section>
        );
      })}
    </div>
  );
}

/*===== Table =====*/

function PagesTable({ rows }: { rows: Row[] }) {
  return (
    <Table className="table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead className="w-64">{m.page_meta_col_page()}</TableHead>
          <TableHead>{m.page_meta_col_search()}</TableHead>
          <TableHead className="w-48">{m.page_meta_col_state()}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.entry.id}>
            <TableCell className="align-top whitespace-normal">
              <Link
                to="/admin/pages/$pageId"
                params={{ pageId: row.entry.id }}
                className="font-bold text-heading hover:underline"
              >
                {row.name}
              </Link>
              <span dir="ltr" className="block w-fit max-w-full truncate text-caption text-muted-foreground">
                {row.entry.path}
              </span>
            </TableCell>
            <TableCell className="align-top whitespace-normal">
              {row.entry.group !== "home" && <span className="block truncate text-heading">{row.title}</span>}
              <span className="line-clamp-2 text-body-sm text-muted-foreground">{row.description}</span>
            </TableCell>
            <TableCell className="align-top whitespace-normal">
              <div className="flex flex-wrap gap-1">
                {row.changed && <Badge variant="info">{m.page_meta_state_changed()}</Badge>}
                {row.warnings.map((warning) => (
                  <Badge key={warning} variant="warning">
                    <TriangleAlertIcon data-icon="inline-start" />
                    {warning}
                  </Badge>
                ))}
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
