import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  BookUserIcon,
  HeartHandshakeIcon,
  LinkIcon,
  type LucideIcon,
  MailIcon,
  MapPinIcon,
  MessageSquareTextIcon,
  PhoneIcon,
  PrinterIcon,
  ScaleIcon,
  StampIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { z } from "zod";

import { ItemGroup } from "#/components/primitive/item/item";
import { Editable, EditableInPopup } from "#/components/shared/editable/editable";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { LinkRow } from "#/components/shared/link-row/link-row";
import { PageHero } from "#/components/shared/page-hero/page-hero";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { type CONTACT_WRITE_ICONS, schema } from "#/content/contact";
import { contentAt } from "#/lib/content/path";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { pageText, usePageNames } from "#/lib/page-names";
import { page, pageHref, pagesIn } from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { PAGE_DRAWINGS } from "#/lib/university/drawings";
import { CONTACT } from "#/lib/university/navigation";
import { formatPhone } from "#/lib/university/phone";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== Queries =====*/
/** The offices' documents, which hold their numbers. */
const storedOfficesQuery = () => orpc.page.list.queryOptions({ input: { group: "office" } });

/**
 * What this page reads from an office's document. Each office's page declares its own schema, so one without these
 * keys is listed without numbers rather than breaking the page.
 */
const storedContact = z.object({
  contact: z.object({ phone: z.string().nullable(), email: z.string().nullable() }),
});

const EDIT_RELOADS = [pageContentQuery("contact").queryKey];

const at = contentAt({ page: "contact", schema });

/*===== Route =====*/
// The page's text and where-to-write rows are its stored document (`src/content/contact.ts`); its `<title>` and
// description are the registry's. The university's address and numbers are the footer's too, so they stay messages.

export const Route = createFileRoute("/_site-layout/contact")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pageContentQuery("contact")),
      context.queryClient.ensureQueryData(storedOfficesQuery()),
    ]),
  head: (args) => pageMeta({ args, ...pageText({ args, id: "contact" }) }),
  component: ContactPage,
});

/*===== Icons =====*/
const WRITE_ICONS: Record<(typeof CONTACT_WRITE_ICONS)[number], LucideIcon> = {
  feedback: MessageSquareTextIcon,
  counseling: HeartHandshakeIcon,
  phonebook: BookUserIcon,
  ministry: ScaleIcon,
};

/*===== Page =====*/

/**
 * How to reach the university: its address and numbers in the head, then where to write by subject, then every
 * office with its own phone and email, under the menu section it belongs to.
 */
function ContactPage() {
  const { content } = usePageContent<typeof schema>("contact");
  const editing = useEditing();
  const self = page("contact");
  const names = usePageNames();
  const { data: stored } = useSuspenseQuery(storedOfficesQuery());
  // Names and menu sections are the registry's (`src/lib/pages.ts`), numbers the documents'; by address, as before.
  const listed = pagesIn("office")
    .map((entry) => {
      const document = stored.find((one) => one.pageId === entry.id);
      const contact = document && storedContact.safeParse(document.content).data?.contact;
      return {
        slug: entry.path.slice("/offices/".length),
        name: names.name(entry),
        section: entry.section,
        phone: contact?.phone ?? null,
        email: contact?.email ?? null,
      };
    })
    .toSorted((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  // In the menu's order.
  const sections = pagesIn("section")
    .map((section) => ({ section, offices: listed.filter((office) => office.section === section.id) }))
    .filter((group) => group.offices.length > 0);

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <PageHero
        id="contact-title"
        crumbs={[{ label: names.name(page("about")), href: pageHref("about") }, { label: names.crumb(self) }]}
        title={<Editable target={at("title")} value={content.title} />}
        lede={(content.lede || editing) && <Editable target={at("lede")} value={content.lede} />}
        drawing={PAGE_DRAWINGS.directory}
      >
        <ContactLines />
      </PageHero>

      {/*===== Write To =====*/}
      <section aria-labelledby="contact-write-title" className="border-t bg-background">
        <div className="mx-auto max-w-site px-gutter py-12 md:py-section">
          <RuledHeading
            id="contact-write-title"
            number={1}
            title={<Editable target={at("writeTitle")} value={content.writeTitle} />}
          />
          <ItemGroup variant="strips" className="mt-8">
            {content.write.map((item) => {
              const itemAt = `write[id=${item.id}]` as const;
              return (
                <LinkRow
                  key={item.id}
                  href={item.href}
                  title={<Editable target={at(`${itemAt}.title`)} value={item.title} />}
                  description={
                    (item.description || editing) && (
                      <Editable target={at(`${itemAt}.description`)} value={item.description} />
                    )
                  }
                  icon={WRITE_ICONS[item.icon]}
                  linkControl={
                    editing ? (
                      <EditableInPopup target={at(`${itemAt}.href`)} value={item.href} icon={LinkIcon} />
                    ) : undefined
                  }
                />
              );
            })}
          </ItemGroup>
        </div>
      </section>

      {/*===== Offices =====*/}
      <section aria-labelledby="contact-offices-title" className="border-t bg-background-alt">
        <div className="mx-auto max-w-site px-gutter py-12 md:py-section">
          <RuledHeading
            id="contact-offices-title"
            number={2}
            title={<Editable target={at("officesTitle")} value={content.officesTitle} />}
          />
          <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-2">
            {sections.map((group) => (
              <div key={group.section.id}>
                <h3 className="text-h4">{names.name(group.section)}</h3>
                <ul className="mt-3">
                  {group.offices.map((office) => (
                    <OfficeRow key={office.slug} office={office} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
    </EditablePage>
  );
}

/*===== Contact =====*/

/** The university's own address and numbers, as the office pages show theirs. */
function ContactLines() {
  const lines: { icon: LucideIcon; label: string; value: ReactNode }[] = [
    {
      icon: PhoneIcon,
      label: m.department_phone(),
      value: (
        <a href={CONTACT.phoneHref} dir="ltr" className="hover:underline">
          {m.site_phone()}
        </a>
      ),
    },
    { icon: PrinterIcon, label: m.office_fax(), value: <span dir="ltr">{m.site_fax()}</span> },
    {
      icon: MailIcon,
      label: m.office_email_label(),
      value: (
        <a href={`mailto:${CONTACT.email}`} dir="ltr" className="hover:underline">
          {CONTACT.email}
        </a>
      ),
    },
    { icon: StampIcon, label: m.contact_postal_code(), value: <span dir="ltr">{m.site_postal_code()}</span> },
    {
      icon: MapPinIcon,
      label: m.office_place(),
      value: (
        <>
          {m.site_address()}{" "}
          <SiteLink href={CONTACT.mapHref} className="text-body-sm font-normal text-brand-text hover:underline">
            {m.contact_map()}
          </SiteLink>
        </>
      ),
    },
  ];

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

/** An office's name, linking to its page, with its phone and email beside it. */
function OfficeRow({ office }: { office: { slug: string; name: string; phone: string | null; email: string | null } }) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b py-4">
      <SiteLink href={`/offices/${office.slug}`} className="text-body font-semibold text-heading hover:underline">
        {office.name}
      </SiteLink>
      <span className="flex flex-wrap gap-x-5 gap-y-1 text-body-sm text-muted-foreground">
        {office.phone && (
          <a href={`tel:${office.phone}`} dir="ltr" className="hover:text-foreground hover:underline">
            {formatPhone(office.phone)}
          </a>
        )}
        {office.email && (
          <a href={`mailto:${office.email}`} dir="ltr" className="hover:text-foreground hover:underline">
            {office.email}
          </a>
        )}
      </span>
    </li>
  );
}
