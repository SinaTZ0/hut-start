import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { Editable } from "#/components/shared/editable/editable";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { TextLink } from "#/components/shared/text-link/text-link";
import { schema } from "#/content/sitemap";
import { contentAt } from "#/lib/content/path";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { pageText, usePageNames } from "#/lib/page-names";
import { page, pagesIn } from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { FOOTER_LINKS, type NavGroup, NAV_SECTIONS } from "#/lib/university/navigation";
import { SERVICES } from "#/lib/university/services";
import { m } from "#/paraglide/messages";

/*===== Route =====*/
// `/sitemap`; the slice isn't `sitemap/`, which is the search engines' `/sitemap.xml`. Its heading is its stored document
// (`src/content/sitemap.ts`); the lists are the menus' and the registry's.

const EDIT_RELOADS = [pageContentQuery("sitemap").queryKey];

const at = contentAt({ page: "sitemap", schema });

export const Route = createFileRoute("/_site-layout/sitemap")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pageContentQuery("sitemap")),
  head: (args) => pageMeta({ args, ...pageText({ args, id: "sitemap" }) }),
  component: SitemapPage,
});

/*===== Page =====*/

/**
 * Each department's labs page, by the department's path. The menus link only the departments; here each one's labs page
 * sits under it, so the page names everything the site serves.
 */
const LABS_UNDER = new Map(pagesIn("department-labs").map((entry) => [entry.path.replace(/\/labs$/, ""), entry]));

const LINK_CLASS = "text-muted-foreground underline-offset-4 hover:text-brand-text hover:underline";

/** Every page and system the menus link to, built from the same lists the header and footer read. */
function SitemapPage() {
  const { content } = usePageContent<typeof schema>("sitemap");
  const editing = useEditing();
  const entry = page("sitemap");
  const names = usePageNames();
  const systemsSection = NAV_SECTIONS.find((section) => section.id === "systems");
  const sections = NAV_SECTIONS.filter((section) => section.groups.length > 0);
  const extras: NavGroup[] = [
    {
      title: m.nav_systems,
      href: systemsSection?.href,
      links: SERVICES.map((s) => ({ label: s.title, href: s.href })),
    },
    // Under the last section, named the same.
    { title: () => content.moreTitle, links: FOOTER_LINKS.filter((link) => link.href !== "/sitemap") },
  ];

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <PageHero
        id="sitemap-title"
        crumbs={[{ label: names.crumb(entry) }]}
        title={<Editable target={at("title")} value={content.title} />}
        lede={(content.lede || editing) && <Editable target={at("lede")} value={content.lede} />}
      />
      {[
        ...sections.map((section) => ({
          id: section.id,
          title: names.name(section.page),
          href: section.href,
          groups: section.groups,
        })),
        {
          id: "more",
          title: <Editable target={at("moreTitle")} value={content.moreTitle} />,
          href: undefined,
          groups: extras,
        },
      ].map((section, index) => (
        <section key={section.id} aria-labelledby={`sitemap-${section.id}`} className="border-t">
          <div className="mx-auto max-w-site px-gutter py-12">
            <RuledHeading
              id={`sitemap-${section.id}`}
              number={index + 1}
              title={section.title}
              action={section.href && <TextLink href={section.href}>{m.sitemap_open_section()}</TextLink>}
            />
            <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {section.groups.map((group) => (
                <div key={group.title()}>
                  <h3 className="text-h4">
                    {group.href ? (
                      <SiteLink href={group.href} className="hover:underline">
                        {group.title()}
                      </SiteLink>
                    ) : (
                      group.title()
                    )}
                  </h3>
                  <ul className="mt-3 grid gap-2">
                    {group.links.map((link) => {
                      const labs = LABS_UNDER.get(link.href);
                      return (
                        <li key={link.href}>
                          <SiteLink href={link.href} className={`text-body ${LINK_CLASS}`}>
                            {names.link(link)}
                          </SiteLink>
                          {labs && (
                            <ul className="ms-4 mt-1 border-s ps-3">
                              <li>
                                <SiteLink href={labs.path} className={`text-body-sm ${LINK_CLASS}`}>
                                  {names.name(labs)}
                                </SiteLink>
                              </li>
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      ))}
    </EditablePage>
  );
}
