import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  BadgeCheckIcon,
  FileTextIcon,
  GraduationCapIcon,
  LandmarkIcon,
  LinkIcon,
  type LucideIcon,
  MailIcon,
  ScaleIcon,
  UsersRoundIcon,
} from "lucide-react";
import { z } from "zod";

import { ItemGroup } from "#/components/primitive/item/item";
import { ArchivePosts } from "#/components/shared/archive-posts/archive-posts";
import { Editable, EditableInPopup } from "#/components/shared/editable/editable";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { LinkRow } from "#/components/shared/link-row/link-row";
import { PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { type ALUMNI_LINK_ICONS, schema } from "#/content/alumni";
import { contentAt } from "#/lib/content/path";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { pageText, usePageNames } from "#/lib/page-names";
import { page } from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { PAGE_DRAWINGS } from "#/lib/university/drawings";
import { archiveHref } from "#/lib/university/feed";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== Queries =====*/
// «دانش‌آموخت» finds every form of the word in the archive: دانش‌آموخته, دانش‌آموختگان, دانش‌آموختگی.
const ALUMNI_SEARCH = "دانش‌آموخت";
const postsQuery = () => orpc.homeFeed.list.queryOptions({ input: { q: ALUMNI_SEARCH } });

const EDIT_RELOADS = [pageContentQuery("alumni").queryKey];

const at = contentAt({ page: "alumni", schema });

/*===== Route =====*/
// The page's text is its stored document (`src/content/alumni.ts`); its `<title>` and description are the registry's,
// so editing the heading here leaves search alone. The news is the home feed's.

export const Route = createFileRoute("/_site-layout/alumni")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pageContentQuery("alumni")),
      context.queryClient.ensureQueryData(postsQuery()),
    ]),
  head: (args) => pageMeta({ args, ...pageText({ args, id: "alumni" }) }),
  component: AlumniPage,
});

/*===== Icons =====*/
const LINK_ICONS: Record<(typeof ALUMNI_LINK_ICONS)[number], LucideIcon> = {
  office: LandmarkIcon,
  verify: BadgeCheckIcon,
  regulations: ScaleIcon,
  forms: FileTextIcon,
  network: UsersRoundIcon,
  study: GraduationCapIcon,
  email: MailIcon,
};

/*===== Page =====*/

/** The university's graduates: their documents and the office that issues them, ways to stay in touch, then news. */
function AlumniPage() {
  const { content } = usePageContent<typeof schema>("alumni");
  const { data: posts } = useSuspenseQuery(postsQuery());
  const editing = useEditing();
  const entry = page("alumni");
  const names = usePageNames();

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <PageHero
        id="alumni-title"
        crumbs={[{ label: m.nav_education(), href: "/education" }, { label: names.crumb(entry) }]}
        title={<Editable target={at("title")} value={content.title} />}
        lede={(content.lede || editing) && <Editable target={at("lede")} value={content.lede} />}
        drawing={PAGE_DRAWINGS.documents}
      />

      {content.sections.map((section, index) => {
        const sectionAt = `sections[id=${section.id}]` as const;
        return (
          <section key={section.id} aria-labelledby={`alumni-${section.id}-title`} className="border-t bg-background">
            <div className="mx-auto max-w-site px-gutter py-12 md:py-section">
              <RuledHeading
                id={`alumni-${section.id}-title`}
                number={index + 1}
                title={<Editable target={at(`${sectionAt}.title`)} value={section.title} />}
              />
              <ItemGroup variant="strips" className="mt-8">
                {section.links.map((link) => {
                  const linkAt = `${sectionAt}.links[id=${link.id}]` as const;
                  return (
                    <LinkRow
                      key={link.id}
                      href={link.href}
                      title={<Editable target={at(`${linkAt}.title`)} value={link.title} />}
                      description={
                        (link.description || editing) && (
                          <Editable target={at(`${linkAt}.description`)} value={link.description} />
                        )
                      }
                      icon={LINK_ICONS[link.icon]}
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
        );
      })}

      {/*===== News =====*/}
      {posts.items.length > 0 && (
        <section aria-labelledby="alumni-news-title" className="border-t bg-background-alt">
          <div className="mx-auto max-w-site px-gutter py-12 md:py-section">
            <RuledHeading
              id="alumni-news-title"
              number={content.sections.length + 1}
              title={<Editable target={at("newsTitle")} value={content.newsTitle} />}
            />
            <div className="mt-8">
              <ArchivePosts
                items={posts.items}
                moreHref={archiveHref({ q: ALUMNI_SEARCH })}
                moreLabel={m.publications_posts_more({ count: posts.total })}
              />
            </div>
          </div>
        </section>
      )}
    </EditablePage>
  );
}
