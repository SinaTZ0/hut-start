import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ClockIcon, MailIcon, MapPinIcon, PhoneIcon, PrinterIcon } from "lucide-react";
import type { ReactNode } from "react";
import { z } from "zod";

import { ItemGroup } from "#/components/primitive/item/item";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import {
  AddListItem,
  Editable,
  EditableEmail,
  EditableListItem,
  EditablePhone,
} from "#/components/shared/editable/editable";
import { FileRow } from "#/components/shared/file-row/file-row";
import { PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import type { schema } from "#/content/office-recruitment";
import { paragraphs } from "#/lib/content/text";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { formatDate, formatNumber } from "#/lib/locale";
import { page, pageText } from "#/lib/pages";
import { absoluteUrl, jsonLd, pageMeta } from "#/lib/seo";
import { officeDrawing } from "#/lib/university/drawings";
import { formatPhone } from "#/lib/university/phone";
import { cn } from "#/lib/utils";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { localizeHref } from "#/paraglide/runtime";
import { PeopleRoster, PersonCard } from "./components/person";
import { at, PAGE_ID, type Person, type PersonPath, type RecruitmentContent } from "./content";

/*===== Queries =====*/

/** Its files are the forms library's sections the document names. */
const filesQuery = (keys: string[]) => orpc.library.sections.queryOptions({ input: { keys } });

/** What an edit here changes: this page, and the contact page's list of offices. */
const EDIT_RELOADS = [pageContentQuery(PAGE_ID).queryKey, orpc.page.list.key()];

/*===== Route =====*/
// The page's text is its stored document (`src/content/office-recruitment.ts`); its `<title>`, description and JSON-LD
// are the registry's, so editing the heading here leaves search alone.

export const Route = createFileRoute("/_site-layout/offices/recruitment")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: async ({ context }) => {
    const { content } = await context.queryClient.ensureQueryData(pageContentQuery(PAGE_ID));
    await context.queryClient.ensureQueryData(filesQuery((content as RecruitmentContent).files));
  },
  head: (args) => {
    const { title, description } = pageText(PAGE_ID);
    return {
      ...pageMeta({ args, title, description }),
      scripts: [
        jsonLd({
          "@context": "https://schema.org",
          "@type": "GovernmentOffice",
          name: title,
          description,
          url: absoluteUrl({ matches: args.matches, path: localizeHref(page(PAGE_ID).path) }),
          parentOrganization: { "@type": "CollegeOrUniversity", name: m.site_name() },
        }),
      ],
    };
  },
  component: RecruitmentPage,
});

/*===== Page =====*/

type Section = { id: string; title: ReactNode; band?: boolean; body: ReactNode };

/**
 * The faculty recruitment board as a ruled sheet: who it is and how to reach it, then numbered sections for what it is
 * and does (with its secretary beside that), how an application goes, its files and its staff. A section with nothing
 * in it is left out, and the numbers follow what is shown.
 */
function RecruitmentPage() {
  const { content, updatedAt } = usePageContent<typeof schema>(PAGE_ID);
  const { data: files } = useSuspenseQuery(filesQuery(content.files));
  const editing = useEditing();
  const entry = page(PAGE_ID);
  const menuSection = entry.section && page(entry.section);
  const { about, duties, head, notes, people } = content;
  const hasAbout = !!about.intro || duties.items.length > 0;

  /*------ Sections ------*/
  // Built in order, then numbered, so the numbers never skip.
  const sections: Section[] = [];
  // With no intro yet the section stays while editing, or one could never be written. The head then stays with the
  // staff, so the rest of the page doesn't move.
  if (hasAbout || editing) {
    sections.push({
      id: "about",
      title: <Editable target={at("about.title")} value={about.title} />,
      body: <About intro={about.intro} duties={duties} head={hasAbout ? head : null} />,
    });
  }
  // The board has no notices to stand beside, so the notes are a section of their own. While editing they stay even
  // when there are none, or one could never be added.
  if (notes.items.length > 0 || editing) {
    sections.push({
      id: "notes",
      title: <Editable target={at("notes.title")} value={notes.title} />,
      band: true,
      body: <Notes notes={notes.items} />,
    });
  }
  for (const section of files) {
    sections.push({
      id: section.key,
      title: section.title,
      body: (
        <div className="grid gap-x-10 gap-y-10 lg:grid-cols-2">
          {section.groups.map((group) => (
            <div key={group.id}>
              <h3 className="flex items-baseline gap-2 text-h4">
                {group.title}
                <span className="text-caption font-normal text-muted-foreground">
                  {m.forms_file_count({ count: group.documents.length })}
                </span>
              </h3>
              <ItemGroup variant="ruled" className="mt-3">
                {group.documents.map((document) => (
                  <FileRow key={document.id} title={document.title} url={document.url} format={document.format} />
                ))}
              </ItemGroup>
            </div>
          ))}
        </div>
      ),
    });
  }
  // The head is beside the intro when there is one; otherwise first among the staff.
  const roster: { person: Person; path: PersonPath }[] = [
    ...(head && !hasAbout ? [{ person: head, path: "head" as const }] : []),
    ...people.staff.map((person) => ({ person, path: `people.staff[id=${person.id}]` as const })),
  ];
  if (roster.length > 0) {
    sections.push({
      id: "people",
      title: <Editable target={at("people.title")} value={people.title} />,
      body: <PeopleRoster people={roster} />,
    });
  }

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <PageHero
        id="office-title"
        crumbs={[
          ...(menuSection ? [{ label: menuSection.title(), href: menuSection.path }] : []),
          { label: (entry.short ?? entry.title)() },
        ]}
        title={<Editable target={at("title")} value={content.title} />}
        lede={(content.lede || editing) && <Editable target={at("lede")} value={content.lede} />}
        drawing={officeDrawing("recruitment")}
      >
        <ContactLines contact={content.contact} />
      </PageHero>

      {sections.map((section, index) => (
        <section
          key={section.id}
          id={`office-${section.id}`}
          aria-labelledby={`office-${section.id}-title`}
          className={cn("scroll-mt-24 border-t", section.band ? "bg-background-alt" : "bg-background")}
        >
          <div className="mx-auto max-w-site px-gutter py-12 md:py-section">
            <RuledHeading id={`office-${section.id}-title`} number={index + 1} title={section.title} />
            <div className="mt-8">{section.body}</div>
          </div>
        </section>
      ))}

      {updatedAt && (
        <p className="mx-auto flex max-w-site flex-wrap items-center gap-2 border-t px-gutter py-8 text-body-sm text-muted-foreground">
          <ClockIcon aria-hidden className="size-4" />
          {m.department_updated()}
          <time dateTime={updatedAt.toISOString()} className="font-semibold text-foreground">
            {formatDate(updatedAt, { dateStyle: "long" })}
          </time>
        </p>
      )}
    </EditablePage>
  );
}

/*===== Contact =====*/

/** How to reach the office, as icon lines under its title: phone, fax, email, where it is and when. */
function ContactLines({ contact }: { contact: RecruitmentContent["contact"] }) {
  const editing = useEditing();
  // While editing, a line with nothing yet stays, or it could never be filled.
  const lines = [
    (contact.phone || editing) && {
      icon: PhoneIcon,
      label: m.department_phone(),
      value: <EditablePhone target={at("contact.phone")} value={contact.phone} className="hover:underline" />,
    },
    (contact.fax || editing) && {
      icon: PrinterIcon,
      label: m.office_fax(),
      value: (
        <span dir="ltr">
          <Editable
            target={at("contact.fax")}
            value={contact.fax && formatPhone(contact.fax)}
            className="inline-block"
          />
        </span>
      ),
    },
    (contact.email || editing) && {
      icon: MailIcon,
      label: m.office_email_label(),
      value: <EditableEmail target={at("contact.email")} value={contact.email} className="hover:underline" />,
    },
    (contact.place || editing) && {
      icon: MapPinIcon,
      label: m.office_place(),
      value: <Editable target={at("contact.place")} value={contact.place} />,
    },
    (contact.hours || editing) && {
      icon: ClockIcon,
      label: m.office_hours(),
      value: <Editable target={at("contact.hours")} value={contact.hours} />,
    },
  ].filter(Boolean) as { icon: typeof PhoneIcon; label: string; value: ReactNode }[];

  if (lines.length === 0) return null;
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {lines.map((line) => (
        <div key={line.label} className="flex items-start gap-3">
          <line.icon aria-hidden className="mt-1 size-4.5 shrink-0 text-brand-text" />
          <div>
            <dt className="text-caption text-muted-foreground">{line.label}</dt>
            <dd className="text-body font-semibold text-heading">{line.value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

/*===== About =====*/

/** The intro and the numbered duties, with the head's card beside them. */
function About({
  intro,
  duties,
  head,
}: {
  intro: string | null;
  duties: RecruitmentContent["duties"];
  head: Person | null;
}) {
  const editing = useEditing();

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="grid content-start gap-6 lg:col-span-7">
        {/* One block while editing: paragraphs have no ids, only the blank lines between them. */}
        {editing ? (
          <div className="text-body-lg">
            <Editable target={at("about.intro")} value={intro} />
          </div>
        ) : (
          paragraphs(intro ?? "").map((paragraph) => (
            <p key={paragraph.slice(0, 40)} className="text-body-lg">
              {paragraph}
            </p>
          ))
        )}
        {(duties.items.length > 0 || editing) && (
          <div>
            <h3 className="text-h4">
              <Editable target={at("duties.title")} value={duties.title} />
            </h3>
            <ol className="mt-3">
              {duties.items.map((duty, index) => (
                // By place: that's how an edit names it, and two duties could read the same.
                // oxlint-disable-next-line react/no-array-index-key
                <li key={index} className="flex gap-4 border-b py-3">
                  <span aria-hidden className="w-6 shrink-0 text-body-sm font-bold text-highlight-text">
                    {formatNumber(index + 1)}
                  </span>
                  <span className="min-w-0 grow">
                    <EditableListItem target={at("duties.items")} index={index} value={duty} />
                  </span>
                </li>
              ))}
            </ol>
            <AddListItem target={at("duties.items")} count={duties.items.length} className="mt-3" />
          </div>
        )}
      </div>
      {head && (
        <div className="lg:col-span-5">
          <PersonCard person={head} path="head" kicker={head.jobTitle ?? m.office_head()} />
        </div>
      )}
    </div>
  );
}

/*===== Notes =====*/

/** What an applicant must know, as gold-edged callouts. */
function Notes({ notes }: { notes: string[] }) {
  const editing = useEditing();

  return (
    <ul className="grid content-start gap-3 lg:col-span-5">
      {notes.map((note, index) => (
        // By place: that's how an edit names it.
        // oxlint-disable-next-line react/no-array-index-key
        <li key={index} className="rounded-md border border-s-4 border-s-highlight bg-card p-4 text-body-sm">
          <EditableListItem target={at("notes.items")} index={index} value={note} />
        </li>
      ))}
      {editing && (
        <li>
          <AddListItem target={at("notes.items")} count={notes.length} />
        </li>
      )}
    </ul>
  );
}
