import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { LinkIcon } from "lucide-react";
import { z } from "zod";

import { ItemGroup } from "#/components/primitive/item/item";
import { Editable, EditableInPopup } from "#/components/shared/editable/editable";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { LinkRow } from "#/components/shared/link-row/link-row";
import { NoticeList } from "#/components/shared/notice-list/notice-list";
import { PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { RuledLinks } from "#/components/shared/ruled-links/ruled-links";
import { TextLink } from "#/components/shared/text-link/text-link";
import { schema } from "#/content/campus-life";
import { contentAt } from "#/lib/content/path";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { pageText, usePageNames } from "#/lib/page-names";
import { page } from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { NAV_DRAWINGS } from "#/lib/university/drawings";
import { newestItems } from "#/lib/university/feed";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== Queries =====*/
// The student notices are the home feed's, already cached when the visitor comes from the home page.
const homeFeedQuery = () => orpc.homeFeed.get.queryOptions();

const EDIT_RELOADS = [pageContentQuery("campus-life").queryKey];

const at = contentAt({ page: "campus-life", schema });

/*===== Route =====*/
// The page's text and links are its stored document (`src/content/campus-life.ts`); its `<title>` and description are the
// registry's, so editing the heading here leaves search alone.

export const Route = createFileRoute("/_site-layout/campus-life")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pageContentQuery("campus-life")),
      context.queryClient.ensureQueryData(homeFeedQuery()),
    ]),
  head: (args) => pageMeta({ args, ...pageText({ args, id: "campus-life" }) }),
  component: CampusLifePage,
});

/*===== Constants =====*/
const NOTICE_COUNT = 6;
const NOTICES_HREF = "/news?category=student";

/*===== Page =====*/

/** Student life: welfare first, then culture and support, beside the latest student notices. */
function CampusLifePage() {
  const { content } = usePageContent<typeof schema>("campus-life");
  const { data: feed } = useSuspenseQuery(homeFeedQuery());
  const editing = useEditing();
  const entry = page("campus-life");
  const names = usePageNames();
  const notices = newestItems({ lists: [feed.notices.student], count: NOTICE_COUNT });
  const titleId = "section-campus-life-title";

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <PageHero
        id={titleId}
        crumbs={[{ label: names.crumb(entry) }]}
        title={<Editable target={at("title")} value={content.title} />}
        lede={(content.lede || editing) && <Editable target={at("lede")} value={content.lede} />}
        drawing={NAV_DRAWINGS["campus-life"]}
      />

      {/*===== Lead =====*/}
      <section aria-labelledby={`${titleId}-lead`} className="mx-auto max-w-site px-gutter pb-section">
        <RuledHeading
          id={`${titleId}-lead`}
          number={1}
          title={<Editable target={at("lead.title")} value={content.lead.title} />}
        />
        <div className="mt-8">
          <ItemGroup variant="strips" className="lg:grid-cols-3">
            {content.lead.links.map((link, index) => {
              const linkAt = `lead.links[id=${link.id}]` as const;
              return (
                <LinkRow
                  key={link.id}
                  href={link.href}
                  title={<Editable target={at(`${linkAt}.title`)} value={link.title} />}
                  number={index + 1}
                  linkControl={
                    editing ? (
                      <EditableInPopup target={at(`${linkAt}.href`)} value={link.href} icon={LinkIcon} />
                    ) : undefined
                  }
                />
              );
            })}
          </ItemGroup>
        </div>
      </section>

      {/*===== Links and Notices =====*/}
      <section aria-label={m.nav_campus_life_summary()} className="border-t bg-background-alt">
        <div className="mx-auto grid max-w-site gap-14 px-gutter py-section lg:grid-cols-12 lg:gap-12">
          <div className="grid content-start gap-12 lg:col-span-7">
            {content.groups.map((group, index) => {
              const groupAt = `groups[id=${group.id}]` as const;
              return (
                <div key={group.id}>
                  <RuledHeading
                    id={`${titleId}-group-${index}`}
                    number={index + 2}
                    title={<Editable target={at(`${groupAt}.title`)} value={group.title} />}
                  />
                  <RuledLinks
                    links={group.links.map((link) => {
                      const linkAt = `${groupAt}.links[id=${link.id}]` as const;
                      return {
                        id: link.id,
                        href: link.href,
                        title: <Editable target={at(`${linkAt}.title`)} value={link.title} />,
                        control: editing ? (
                          <EditableInPopup target={at(`${linkAt}.href`)} value={link.href} icon={LinkIcon} />
                        ) : undefined,
                      };
                    })}
                  />
                </div>
              );
            })}
          </div>

          <div className="grid content-start gap-10 lg:col-span-5">
            <div>
              <RuledHeading
                id={`${titleId}-notices`}
                number={content.groups.length + 2}
                title={<Editable target={at("noticesTitle")} value={content.noticesTitle} />}
              />
              <div className="mt-6">
                {notices.length > 0 ? (
                  <NoticeList items={notices} />
                ) : (
                  <p className="text-muted-foreground">{m.section_notices_empty()}</p>
                )}
              </div>
              <TextLink href={NOTICES_HREF} className="mt-5">
                {m.home_notices_more_all()}
              </TextLink>
            </div>
          </div>
        </div>
      </section>
    </EditablePage>
  );
}
