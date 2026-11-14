import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeftIcon, FlaskConicalIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { z } from "zod";

import { Badge } from "#/components/primitive/badge/badge";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { ItemGroup } from "#/components/primitive/item/item";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { AddListItem, Editable, EditableListItem } from "#/components/shared/editable/editable";
import { AddFile, EditableFile, RemoveFile } from "#/components/shared/editable/editable-file";
import { FileRow } from "#/components/shared/file-row/file-row";
import { LAB_FILE_FORMATS } from "#/orpc/department/constants";
import { PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading, sectionNumber } from "#/components/shared/ruled-heading/ruled-heading";
import { SiteLink } from "#/components/shared/site-link/site-link";
import type { schema as departmentSchema } from "#/content/department-materials";
import type { schema } from "#/content/department-materials-labs";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { paragraphs } from "#/lib/content/text";
import { page, pageText } from "#/lib/pages";
import { absoluteUrl, jsonLd, pageMeta } from "#/lib/seo";
import { departmentDrawings } from "#/lib/university/drawings";
import { DEPARTMENTS, DEPARTMENTS_HREF } from "#/lib/university/navigation";
import { cn } from "#/lib/utils";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { localizeHref } from "#/paraglide/runtime";
import { LabPerson } from "./components/lab-person";
import { at, DEPARTMENT_ID, type Lab, labPeople, PAGE_ID, SLUG } from "./content";

/*===== Queries =====*/

/** What an edit here changes: this page, the department's (its people are there), and the departments index. */
const EDIT_RELOADS = [
  pageContentQuery(PAGE_ID).queryKey,
  pageContentQuery(DEPARTMENT_ID).queryKey,
  orpc.page.list.key(),
];

/*===== Route =====*/
// The page's text is its stored document (`src/content/department-materials-labs.ts`); its `<title>`, description and JSON-LD
// are the registry's, so editing the heading here leaves search alone.

export const Route = createFileRoute("/_site-layout/departments/materials/labs")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pageContentQuery(PAGE_ID)),
      context.queryClient.ensureQueryData(pageContentQuery(DEPARTMENT_ID)),
    ]),
  head: (args) => {
    const { title, description } = pageText(PAGE_ID);
    return {
      ...pageMeta({ args, title, description }),
      scripts: [
        jsonLd({
          "@context": "https://schema.org",
          "@type": "Place",
          name: title,
          url: absoluteUrl({ matches: args.matches, path: localizeHref(page(PAGE_ID).path) }),
          containedInPlace: { "@type": "CollegeOrUniversity", name: m.site_name() },
        }),
      ],
    };
  },
  component: LabsPage,
});

/*===== Page =====*/

/**
 * The materials engineering labs as a ruled sheet: the introduction with the lab experts beside it, the labs with
 * what they're for and their equipment, the supervisors, the files, and the way to the other departments' labs.
 */
function LabsPage() {
  const { content } = usePageContent<typeof schema>(PAGE_ID);
  const { content: department } = usePageContent<typeof departmentSchema>(DEPARTMENT_ID);
  const { supervisors, experts } = labPeople(department);
  const drawings = departmentDrawings(SLUG);
  const editing = useEditing();
  const labs = content.labs.items;
  const files = content.files.items;
  const departmentPage = page(DEPARTMENT_ID);

  let number = 0;
  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <PageHero
        id="labs-title"
        crumbs={[
          { label: m.nav_education_departments(), href: DEPARTMENTS_HREF },
          { label: departmentPage.title(), href: departmentPage.path },
          { label: m.nav_research_labs() },
        ]}
        title={<Editable target={at("title")} value={content.title} />}
        lede={<Editable target={at("lede")} value={content.lede} />}
        drawing={drawings?.lab}
      >
        <div className="flex flex-wrap gap-3">
          <a href="#labs-list" className={buttonVariants({ variant: "highlight", size: "lg" })}>
            {m.labs_cta_list({ count: labs.length })}
            <ArrowLeftIcon data-icon="inline-end" className="ltr:-scale-x-100" />
          </a>
          {supervisors.length > 0 && (
            <a href="#labs-people" className={buttonVariants({ variant: "outline", size: "lg" })}>
              {m.labs_cta_people()}
            </a>
          )}
        </div>
      </PageHero>

      {/*===== Introduction =====*/}
      {/* Stays while editing, or an introduction could never be written. */}
      {(content.intro.text || editing) && (
        <section aria-labelledby="labs-intro" className="border-t">
          <div className="mx-auto max-w-site px-gutter py-section">
            <RuledHeading
              id="labs-intro"
              number={++number}
              title={<Editable target={at("intro.title")} value={content.intro.title} />}
            />
            <div className="mt-8 grid gap-10 lg:grid-cols-12">
              <div className="grid content-start gap-5 lg:col-span-7">
                {/* One block while editing: paragraphs have no ids, only the blank lines between them. */}
                {editing ? (
                  <div dir="auto" className="text-body-lg">
                    <Editable target={at("intro.text")} value={content.intro.text} />
                  </div>
                ) : (
                  paragraphs(content.intro.text ?? "").map((paragraph) => (
                    <p key={paragraph.slice(0, 40)} dir="auto" className="text-body-lg">
                      {paragraph}
                    </p>
                  ))
                )}
              </div>
              {experts.length > 0 && (
                <div className="grid content-start gap-4 lg:col-span-5">
                  <h3 className="text-kicker text-muted-foreground">
                    <Editable target={at("experts.title")} value={content.experts.title} />
                  </h3>
                  {experts.map((member) => (
                    <LabPerson key={member.id} member={member} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/*===== Labs =====*/}
      {labs.length > 0 && (
        <section id="labs-list" aria-labelledby="labs-list-title" className="scroll-mt-24 border-t bg-background-alt">
          <div className="mx-auto max-w-site px-gutter py-section">
            <RuledHeading
              id="labs-list-title"
              number={++number}
              title={<Editable target={at("labs.title")} value={content.labs.title} />}
            />
            <ol className="mt-8 border-t">
              {labs.map((lab, index) => (
                <li key={lab.id} className="border-b">
                  <LabEntry lab={lab} index={index} />
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/*===== Supervisors =====*/}
      {supervisors.length > 0 && (
        <section id="labs-people" aria-labelledby="labs-people-title" className="scroll-mt-24 border-t">
          <div className="mx-auto max-w-site px-gutter py-section">
            <RuledHeading
              id="labs-people-title"
              number={++number}
              title={<Editable target={at("supervisors.title")} value={content.supervisors.title} />}
            />
            <ul className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {supervisors.map((member) => (
                <li key={member.id}>
                  <LabPerson member={member} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/*===== Files and Other Labs =====*/}
      <section aria-labelledby="labs-files-title" className="border-t bg-background-alt">
        <div className="mx-auto max-w-site px-gutter py-section">
          {/* Stays while editing, or «add file» would go with the last file. */}
          {(files.length > 0 || editing) && (
            <>
              <RuledHeading
                id="labs-files-title"
                number={++number}
                title={<Editable target={at("files.title")} value={content.files.title} />}
              />
              <ItemGroup variant="ruled" className="mt-8">
                {files.map((file) => (
                  <FileRow
                    key={file.id}
                    title={<Editable target={at(`files.items[id=${file.id}].title`)} value={file.title} />}
                    url={file.file.url}
                    format={file.file.format}
                    controls={
                      editing && (
                        <>
                          <EditableFile target={at(`files.items[id=${file.id}].file`)} label={m.edit_file_change()} />
                          <RemoveFile
                            name={file.title}
                            remove={() => orpc.page.remove.call({ page: PAGE_ID, path: `files.items[id=${file.id}]` })}
                          />
                        </>
                      )
                    }
                  />
                ))}
              </ItemGroup>
              <div className="mt-3 empty:hidden">
                <AddFile
                  formats={LAB_FILE_FORMATS}
                  label={m.edit_file_add()}
                  titleLabel={m.edit_file_title()}
                  add={({ title, file }) =>
                    orpc.page.add.call({ page: PAGE_ID, path: "files.items", values: { title }, file })
                  }
                />
              </div>
            </>
          )}
          <OtherLabs hasFiles={files.length > 0} />
        </div>
      </section>
    </EditablePage>
  );
}

/*===== Lab Entry =====*/

/**
 * One lab as a line of the labs ledger: its number and name, what students do there, and its equipment as chips, in
 * columns from `lg` up so labs can be compared down the page; a lab without equipment gives its description the room. Lab text is Persian on `/en` too.
 */
function LabEntry({ lab, index }: { lab: Lab; index: number }) {
  const editing = useEditing();
  const path = `labs.items[id=${lab.id}]` as const;

  return (
    <div className="grid gap-3 py-6 lg:grid-cols-12 lg:gap-10 lg:py-8">
      <div className="flex items-baseline gap-4 lg:col-span-4">
        <span aria-hidden className="w-7 shrink-0 text-kicker font-bold text-highlight-text">
          {sectionNumber(index + 1)}
        </span>
        <h3 className="min-w-0 grow text-h4">
          <Editable target={at(`${path}.name`)} value={lab.name} />
        </h3>
      </div>
      {(lab.description || editing) && (
        <p
          dir="auto"
          className={cn(
            "max-w-prose ps-11 text-body-sm text-muted-foreground lg:ps-0",
            lab.equipment.length > 0 ? "lg:col-span-4" : "lg:col-span-8",
          )}
        >
          <Editable target={at(`${path}.description`)} value={lab.description} />
        </p>
      )}
      {(lab.equipment.length > 0 || editing) && (
        <ul
          aria-label={m.labs_equipment()}
          className={cn(
            "flex flex-wrap content-start gap-1.5 ps-11 lg:col-span-4 lg:ps-0",
            !lab.description && !editing && "lg:col-start-9",
          )}
          dir="auto"
        >
          {lab.equipment.map((item, place) => (
            // By place: that's how an edit names it, and two items could read the same.
            // oxlint-disable-next-line react/no-array-index-key
            <li key={place}>
              <Badge variant="outline" size="wrap">
                <EditableListItem target={at(`${path}.equipment`)} index={place} value={item} />
              </Badge>
            </li>
          ))}
          {editing && (
            <li>
              <AddListItem target={at(`${path}.equipment`)} count={lab.equipment.length} />
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

/*===== Other Labs =====*/

/** The way to the other departments' labs, each with its department's mark. */
function OtherLabs({ hasFiles }: { hasFiles: boolean }) {
  const others = DEPARTMENTS.filter((other) => other.id !== SLUG);
  return (
    <nav aria-labelledby="labs-others" className={hasFiles ? "mt-14 border-t pt-8" : undefined}>
      <h2 id="labs-others" className="text-kicker text-muted-foreground">
        {m.labs_others()}
      </h2>
      <ul className="mt-4 flex flex-wrap gap-2">
        {others.map((other) => {
          const mark = departmentDrawings(other.id)?.mark;
          return (
            <li key={other.id}>
              <SiteLink href={other.labHref} className={buttonVariants({ variant: "outline", size: "sm" })}>
                {mark ? (
                  <span
                    aria-hidden
                    data-icon="inline-start"
                    style={{ "--art": `url("${mark}")` } as CSSProperties}
                    className="block size-5 mask-art text-art-ink"
                  />
                ) : (
                  <FlaskConicalIcon data-icon="inline-start" />
                )}
                {other.name()}
              </SiteLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
