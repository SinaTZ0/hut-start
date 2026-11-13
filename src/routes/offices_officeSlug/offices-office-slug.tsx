import { ORPCError } from "@orpc/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { ClockIcon, MailIcon, MapPinIcon, PhoneIcon, PrinterIcon } from "lucide-react";
import type { ReactNode } from "react";
import { z } from "zod";

import { ItemGroup } from "#/components/primitive/item/item";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import {
  AddListItem,
  Editable,
  EditableEmail,
  EditableListItem,
  EditablePhone,
} from "#/components/shared/editable/editable";
import { FileRow } from "#/components/shared/file-row/file-row";
import { NoticeList } from "#/components/shared/notice-list/notice-list";
import { PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { TextLink } from "#/components/shared/text-link/text-link";
import { formatDate, formatNumber } from "#/lib/locale";
import { type Page, page, pageAt } from "#/lib/pages";
import { absoluteUrl, jsonLd, pageMeta } from "#/lib/seo";
import { officeDrawing } from "#/lib/university/drawings";
import { NEWS_CATEGORIES } from "#/lib/university/feed";
import { formatPhone } from "#/lib/university/phone";
import { cn } from "#/lib/utils";
import { orpc } from "#/orpc/client";
import type { FeedCategory } from "#/orpc/home-feed/constants";
import type { Office } from "#/orpc/office/contract";
import { m } from "#/paraglide/messages";
import { localizeHref } from "#/paraglide/runtime";
import { CardList } from "./components/card-list";
import { FaqList } from "./components/faq-list";
import { PeopleRoster, PersonCard } from "./components/person-card";
import { ScheduleTables } from "./components/schedule-tables";
import { OfficeTools } from "./components/tools";

/*===== Query =====*/
const officeQuery = (slug: string) => orpc.office.get.queryOptions({ input: { slug } });

/** The office's registry entry: its name and menu section live there (`src/lib/pages.ts`), not in its data. */
const officeEntry = (slug: string): Page | undefined => pageAt(`/offices/${slug}`);

/** What an edit here changes: this page, and the contact page's list of offices. */
const EDIT_RELOADS = [orpc.office.get.key(), orpc.office.list.key()];

/*===== Route =====*/
export const Route = createFileRoute("/_site-layout/offices/$officeSlug")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: async ({ context, params }) => {
    // An office the registry doesn't list isn't a page of the site, whatever the database holds.
    if (!officeEntry(params.officeSlug)) throw notFound();
    try {
      return await context.queryClient.ensureQueryData(officeQuery(params.officeSlug));
    } catch (error) {
      if (error instanceof ORPCError && error.code === "NOT_FOUND") throw notFound();
      throw error;
    }
  },
  head: (args) => {
    const office = args.loaderData;
    const entry = office && officeEntry(office.slug);
    if (!office || !entry) return pageMeta({ args, title: m.office_not_found_title(), index: false });
    const name = entry.title();
    return {
      ...pageMeta({ args, title: name, description: office.lede }),
      scripts: [
        jsonLd({
          "@context": "https://schema.org",
          "@type": "GovernmentOffice",
          name,
          description: office.lede,
          url: absoluteUrl({ matches: args.matches, path: localizeHref(`/offices/${office.slug}`) }),
          parentOrganization: { "@type": "CollegeOrUniversity", name: m.site_name() },
        }),
      ],
    };
  },
  component: OfficePage,
  pendingComponent: OfficePending,
  notFoundComponent: OfficeNotFound,
});

/*===== Page =====*/

/**
 * A university office as a ruled sheet: who it is and how to reach it, then numbered sections for what it has (its
 * tools, what it does, its card lists, its notices, its hours, its questions and answers, its files, its people, and
 * for the president's office the former presidents).
 * Sections without content are left out, and the numbers follow what is shown.
 */
function OfficePage() {
  const { officeSlug } = Route.useParams();
  const { data: office } = useSuspenseQuery(officeQuery(officeSlug));
  const editing = useEditing();
  const entry = officeEntry(officeSlug);
  // The loader already refused a slug the registry doesn't list; this only narrows the type.
  if (!entry) throw notFound();
  const menuSection = entry.section && page(entry.section);
  const name = entry.title();

  const head = office.members.find((member) => member.role === "head");
  const staff = office.members.filter((member) => member.role === "staff");
  const former = office.members.filter((member) => member.role === "former");
  const hasAbout = office.intro.length > 0 || office.duties.length > 0;

  /*------ Sections ------*/
  // Built in order, then numbered, so the numbers never skip.
  const sections: { id: string; title: ReactNode; band?: boolean; body: ReactNode; action?: ReactNode }[] = [];
  if (office.links.length > 0) {
    sections.push({
      id: "tools",
      title: m.office_tools_title(),
      body: <OfficeTools links={office.links} />,
    });
  }
  // An office with no intro yet gets the section while editing, or one could never be written. Its head stays with the
  // staff, so the rest of the page doesn't move.
  if (hasAbout || editing) {
    sections.push({
      id: "about",
      title: m.office_about_title(),
      body: <About office={office} head={hasAbout ? head : undefined} />,
    });
  }
  for (const list of office.lists) {
    sections.push({
      id: `list-${list.id}`,
      title: <Editable target="officeList.title" id={list.id} value={list.title} />,
      body: <CardList list={list} />,
    });
  }
  if (office.notices.length > 0) {
    const category = office.feedCategory as FeedCategory | null;
    sections.push({
      id: "notices",
      title: m.office_notices_title(),
      band: true,
      action: category && <TextLink href={NEWS_CATEGORIES[category].moreHref}>{m.home_notices_more_all()}</TextLink>,
      body: (
        <div className={cn("grid gap-10", office.notes.length > 0 && "lg:grid-cols-12")}>
          <div className="lg:col-span-7">
            <NoticeList items={office.notices} />
          </div>
          {office.notes.length > 0 && <Notes officeId={office.id} notes={office.notes} />}
        </div>
      ),
    });
  } else if (office.notes.length > 0) {
    sections.push({
      id: "notes",
      title: m.office_notes_title(),
      band: true,
      body: <Notes officeId={office.id} notes={office.notes} />,
    });
  }
  if (office.schedules.length > 0) {
    sections.push({
      id: "hours",
      title: m.office_hours_title(),
      body: <ScheduleTables schedules={office.schedules} />,
    });
  }
  if (office.faq.length > 0) {
    sections.push({
      id: "faq",
      title: m.office_faq_title(),
      band: true,
      body: <FaqList officeId={office.id} faq={office.faq} />,
    });
  }
  for (const section of office.sections) {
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
  // The head is shown beside the intro when there is one; otherwise with the staff.
  const people = [...(head && !hasAbout ? [head] : []), ...staff];
  if (people.length > 0) {
    sections.push({
      id: "people",
      title: people[0]?.role === "head" ? m.office_people_with_head_title() : m.office_people_title(),
      body: <PeopleRoster members={people} />,
    });
  }
  if (former.length > 0) {
    sections.push({
      id: "former",
      title: m.office_former_title(),
      body: <PeopleRoster members={former} ordered />,
    });
  }

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <PageHero
        id="office-title"
        crumbs={[...(menuSection ? [{ label: menuSection.title(), href: menuSection.path }] : []), { label: name }]}
        title={name}
        lede={office.lede}
        drawing={officeDrawing(office.slug)}
      >
        <ContactLines office={office} />
      </PageHero>

      {sections.map((section, index) => (
        <section
          key={section.id}
          id={`office-${section.id}`}
          aria-labelledby={`office-${section.id}-title`}
          className={cn("scroll-mt-24 border-t", section.band ? "bg-background-alt" : "bg-background")}
        >
          <div className="mx-auto max-w-site px-gutter py-12 md:py-section">
            <RuledHeading
              id={`office-${section.id}-title`}
              number={index + 1}
              title={section.title}
              action={section.action}
            />
            <div className="mt-8">{section.body}</div>
          </div>
        </section>
      ))}

      <p className="mx-auto flex max-w-site flex-wrap items-center gap-2 border-t px-gutter py-8 text-body-sm text-muted-foreground">
        <ClockIcon aria-hidden className="size-4" />
        {m.department_updated()}
        <time dateTime={office.updatedAt.toISOString()} className="font-semibold text-foreground">
          {formatDate(office.updatedAt, { dateStyle: "long" })}
        </time>
      </p>
    </EditablePage>
  );
}

/*===== Contact =====*/

/** How to reach the office, as icon lines under its title: phone, fax, email, where it is and when. */
function ContactLines({ office }: { office: Office }) {
  const editing = useEditing();
  // While editing, a line with nothing yet stays, or it could never be filled.
  const lines = [
    (office.phone || editing) && {
      icon: PhoneIcon,
      label: m.department_phone(),
      value: <EditablePhone target="office.phone" id={office.id} value={office.phone} className="hover:underline" />,
    },
    (office.fax || editing) && {
      icon: PrinterIcon,
      label: m.office_fax(),
      value: (
        <span dir="ltr">
          <Editable
            target="office.fax"
            id={office.id}
            value={office.fax && formatPhone(office.fax)}
            className="inline-block"
          />
        </span>
      ),
    },
    (office.email || editing) && {
      icon: MailIcon,
      label: m.office_email_label(),
      value: <EditableEmail target="office.email" id={office.id} value={office.email} className="hover:underline" />,
    },
    (office.place || editing) && {
      icon: MapPinIcon,
      label: m.office_place(),
      value: <Editable target="office.place" id={office.id} value={office.place} />,
    },
    (office.hours || editing) && {
      icon: ClockIcon,
      label: m.office_hours(),
      value: <Editable target="office.hours" id={office.id} value={office.hours} />,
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
function About({ office, head }: { office: Office; head?: Office["members"][number] }) {
  const editing = useEditing();

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="grid content-start gap-6 lg:col-span-7">
        {/* One block while editing: paragraphs have no ids, only the blank lines between them. */}
        {editing ? (
          <div className="text-body-lg">
            <Editable target="office.intro" id={office.id} value={office.intro.join("\n\n")} />
          </div>
        ) : (
          office.intro.map((paragraph) => (
            <p key={paragraph.slice(0, 40)} className="text-body-lg">
              {paragraph}
            </p>
          ))
        )}
        {(office.duties.length > 0 || editing) && (
          <div>
            <h3 className="text-h4">{m.office_duties_title()}</h3>
            <ol className="mt-3">
              {office.duties.map((duty, index) => (
                // By place: that's how an edit names it, and two duties could read the same.
                // oxlint-disable-next-line react/no-array-index-key
                <li key={index} className="flex gap-4 border-b py-3">
                  <span aria-hidden className="w-6 shrink-0 text-body-sm font-bold text-highlight-text">
                    {formatNumber(index + 1)}
                  </span>
                  <span className="min-w-0 grow">
                    <EditableListItem target="office.duties" id={office.id} index={index} value={duty} />
                  </span>
                </li>
              ))}
            </ol>
            <AddListItem target="office.duties" id={office.id} count={office.duties.length} className="mt-3" />
          </div>
        )}
      </div>
      {head && (
        <div className="lg:col-span-5">
          <PersonCard member={head} kicker={head.jobTitle ?? m.office_head()} />
        </div>
      )}
    </div>
  );
}

/*===== Notes =====*/

/** Rules a visitor must not miss, as gold-edged callouts. */
function Notes({ officeId, notes }: { officeId: string; notes: string[] }) {
  const editing = useEditing();

  return (
    <ul className="grid content-start gap-3 lg:col-span-5">
      {notes.map((note, index) => (
        // By place: that's how an edit names it.
        // oxlint-disable-next-line react/no-array-index-key
        <li key={index} className="rounded-md border border-s-4 border-s-highlight bg-card p-4 text-body-sm">
          <EditableListItem target="office.notes" id={officeId} index={index} value={note} />
        </li>
      ))}
      {editing && (
        <li>
          <AddListItem target="office.notes" id={officeId} count={notes.length} />
        </li>
      )}
    </ul>
  );
}

/*===== States =====*/

function OfficePending() {
  return (
    <div className="grid min-h-art-page place-items-center">
      <Spinner className="size-8" />
    </div>
  );
}

function OfficeNotFound() {
  return (
    <div className="mx-auto flex max-w-site flex-col items-center gap-4 px-gutter py-section text-center">
      <h1 className="text-h1">{m.office_not_found_title()}</h1>
      <p className="max-w-xl text-muted-foreground">{m.office_not_found_details()}</p>
      <TextLink href="/about">{m.office_not_found_back()}</TextLink>
    </div>
  );
}
