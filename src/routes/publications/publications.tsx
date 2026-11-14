import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BookOpenTextIcon, NewspaperIcon } from "lucide-react";
import { z } from "zod";

import { ItemGroup } from "#/components/primitive/item/item";
import { ArchivePosts } from "#/components/shared/archive-posts/archive-posts";
import { Editable } from "#/components/shared/editable/editable";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { LinkRow } from "#/components/shared/link-row/link-row";
import { PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { TextLink } from "#/components/shared/text-link/text-link";
import { schema } from "#/content/publications";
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
/** The word that finds every post about a publication. */
const PUBLICATIONS_SEARCH = "نشریه";
const postsQuery = () => orpc.homeFeed.list.queryOptions({ input: { q: PUBLICATIONS_SEARCH } });

const EDIT_RELOADS = [pageContentQuery("publications").queryKey];

const at = contentAt({ page: "publications", schema });

/*===== Route =====*/
// The page's text is its stored document (`src/content/publications.ts`); its `<title>` and description are the
// registry's, so editing the heading here leaves search alone. The posts are the home feed's.

export const Route = createFileRoute("/_site-layout/publications")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pageContentQuery("publications")),
      context.queryClient.ensureQueryData(postsQuery()),
    ]),
  head: (args) => pageMeta({ args, ...pageText({ args, id: "publications" }) }),
  component: PublicationsPage,
});

/*===== Constants =====*/
const ASSOCIATIONS_HREF = "https://student.hut.ac.ir/انجمن-های-علمی-صنعتی";

/*===== Page =====*/

/**
 * The student associations' magazines and the university's journal, each with its latest issue and a link to its
 * posts in the archive, then the newest posts about any of them.
 */
function PublicationsPage() {
  const { content } = usePageContent<typeof schema>("publications");
  const { data: posts } = useSuspenseQuery(postsQuery());
  const editing = useEditing();
  const entry = page("publications");
  const names = usePageNames();

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <PageHero
        id="publications-title"
        crumbs={[{ label: m.nav_campus_life(), href: "/campus-life" }, { label: names.crumb(entry) }]}
        title={<Editable target={at("title")} value={content.title} />}
        lede={(content.lede || editing) && <Editable target={at("lede")} value={content.lede} />}
        drawing={PAGE_DRAWINGS.archive}
      />

      {/*===== Student Publications =====*/}
      <section aria-labelledby="publications-student-title" className="border-t bg-background">
        <div className="mx-auto max-w-site px-gutter py-12 md:py-section">
          <RuledHeading
            id="publications-student-title"
            number={1}
            title={<Editable target={at("magazinesTitle")} value={content.magazinesTitle} />}
            action={<TextLink href={ASSOCIATIONS_HREF}>{m.nav_campus_life_associations()}</TextLink>}
          />
          <ItemGroup variant="strips" className="mt-8">
            {content.magazines.map((magazine) => (
              <PublicationRow
                key={magazine.id}
                publication={magazine}
                address={`magazines[id=${magazine.id}]`}
                icon="magazine"
                editing={editing}
              />
            ))}
          </ItemGroup>
        </div>
      </section>

      {/*===== Journal =====*/}
      <section aria-labelledby="publications-journal-title" className="border-t bg-background">
        <div className="mx-auto max-w-site px-gutter py-12 md:py-section">
          <RuledHeading
            id="publications-journal-title"
            number={2}
            title={<Editable target={at("journalTitle")} value={content.journalTitle} />}
          />
          <ItemGroup variant="strips" className="mt-8 md:max-w-1/2 md:grid-cols-1">
            <PublicationRow publication={content.journal} address="journal" icon="journal" editing={editing} />
          </ItemGroup>
        </div>
      </section>

      {/*===== Posts =====*/}
      {posts.items.length > 0 && (
        <section aria-labelledby="publications-posts-title" className="border-t bg-background-alt">
          <div className="mx-auto max-w-site px-gutter py-12 md:py-section">
            <RuledHeading
              id="publications-posts-title"
              number={3}
              title={<Editable target={at("postsTitle")} value={content.postsTitle} />}
            />
            <div className="mt-8">
              <ArchivePosts
                items={posts.items}
                moreHref={archiveHref({ q: PUBLICATIONS_SEARCH })}
                moreLabel={m.publications_posts_more({ count: posts.total })}
              />
            </div>
          </div>
        </section>
      )}
    </EditablePage>
  );
}

/*===== Publication =====*/

type Publication = { name: string; publisher: string | null; issue: string | null; search: string };

/**
 * A publication as a row: its name, who publishes it, and its latest issue, linking to its posts in the archive. While
 * editing, the publisher and the issue both show, empty or not, so either can be filled in.
 */
function PublicationRow({
  publication,
  address,
  icon,
  editing,
}: {
  publication: Publication;
  address: "journal" | `magazines[id=${string}]`;
  icon: "magazine" | "journal";
  editing: boolean;
}) {
  const parts = [
    (publication.publisher || editing) && (
      <Editable
        key="publisher"
        target={at(`${address}.publisher`)}
        value={publication.publisher}
        className="inline-block"
      />
    ),
    (publication.issue || editing) && (
      <Editable key="issue" target={at(`${address}.issue`)} value={publication.issue} className="inline-block" />
    ),
  ].filter(Boolean);
  return (
    <LinkRow
      href={archiveHref({ q: publication.search })}
      title={<Editable target={at(`${address}.name`)} value={publication.name} />}
      description={parts.length > 0 && <>{parts.flatMap((part, index) => (index === 0 ? [part] : [" · ", part]))}</>}
      icon={icon === "journal" ? BookOpenTextIcon : NewspaperIcon}
    />
  );
}
