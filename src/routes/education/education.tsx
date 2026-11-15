import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { LinkIcon } from "lucide-react";
import { z } from "zod";

import { DepartmentGrid } from "#/components/shared/department-grid/department-grid";
import { Editable, EditableInPopup } from "#/components/shared/editable/editable";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { NoticeList } from "#/components/shared/notice-list/notice-list";
import { PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { RuledLinks } from "#/components/shared/ruled-links/ruled-links";
import { TextLink } from "#/components/shared/text-link/text-link";
import { schema } from "#/content/education";
import { contentAt } from "#/lib/content/path";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { pageText, usePageNames } from "#/lib/page-names";
import { page } from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { NAV_DRAWINGS } from "#/lib/university/drawings";
import { newestItems } from "#/lib/university/feed";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { UpcomingDates } from "./components/upcoming-dates";

/*===== Queries =====*/
// The education, graduate and open education notices are the home feed's, already cached when the visitor comes from
// the home page.
const homeFeedQuery = () => orpc.homeFeed.get.queryOptions();
const semesterQuery = () => orpc.calendar.current.queryOptions();

const EDIT_RELOADS = [pageContentQuery("education").queryKey];

const at = contentAt({ page: "education", schema });

/*===== Route =====*/
// The page's text and links are its stored document (`src/content/education.ts`); its `<title>` and description are the
// registry's, so editing the heading here leaves search alone.

export const Route = createFileRoute("/_site-layout/education")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pageContentQuery("education")),
      context.queryClient.ensureQueryData(homeFeedQuery()),
      context.queryClient.ensureQueryData(semesterQuery()),
    ]),
  head: (args) => pageMeta({ args, ...pageText({ args, id: "education" }) }),
  component: EducationPage,
});

/*===== Constants =====*/
const NOTICE_COUNT = 6;
const NOTICES_HREF = "/news?kind=notice";

/*===== Page =====*/

/**
 * Studying here: the departments first, then the education offices, beside the latest education notices and the
 * semester's next dates.
 */
function EducationPage() {
  const { content } = usePageContent<typeof schema>("education");
  const { data: feed } = useSuspenseQuery(homeFeedQuery());
  const { data: semester } = useSuspenseQuery(semesterQuery());
  const editing = useEditing();
  const entry = page("education");
  const names = usePageNames();
  const notices = newestItems({
    lists: [feed.notices.education, feed.notices.graduate, feed.notices.openEducation],
    count: NOTICE_COUNT,
  });
  const titleId = "section-education-title";

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <PageHero
        id={titleId}
        crumbs={[{ label: names.crumb(entry) }]}
        title={<Editable target={at("title")} value={content.title} />}
        lede={(content.lede || editing) && <Editable target={at("lede")} value={content.lede} />}
        drawing={NAV_DRAWINGS.education}
      />

      {/*===== Lead =====*/}
      <section aria-labelledby={`${titleId}-lead`} className="mx-auto max-w-site px-gutter pb-section">
        <RuledHeading
          id={`${titleId}-lead`}
          number={1}
          title={<Editable target={at("departmentsTitle")} value={content.departmentsTitle} />}
        />
        <div className="mt-8">
          <DepartmentGrid />
        </div>
      </section>

      {/*===== Links and Notices =====*/}
      <section aria-label={m.nav_education_summary()} className="border-t bg-background-alt">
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
            <UpcomingDates
              semester={semester}
              title={<Editable target={at("datesTitle")} value={content.datesTitle} />}
            />
          </div>
        </div>
      </section>
    </EditablePage>
  );
}
