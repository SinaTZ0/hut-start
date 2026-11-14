import type { CSSProperties } from "react";

import { TextLink } from "#/components/shared/text-link/text-link";
import { m } from "#/paraglide/messages";
import type { Drawings } from "#/lib/university/drawings";
import { RuledHeading, sectionNumber } from "#/components/shared/ruled-heading/ruled-heading";
import { useEditing } from "#/components/shared/editable/edit-mode";
import { Editable, EditablePersonName, EditablePhone } from "#/components/shared/editable/editable";
import { at, type LabsContent, labsAt, type Member, memberPath, SLUG } from "../content";

const LABS_HREF = `/departments/${SLUG}/labs`;

/*===== Labs =====*/

/**
 * The labs and workshops, numbered, on a pine band under the department's lab drawing, with who to call to book one.
 */
export function Labs({
  title,
  labs,
  contact,
  drawings,
}: {
  title: string;
  /** The labs page's. */
  labs: LabsContent["labs"]["items"];
  /** The office's first staff member, who runs the labs' bookings. */
  contact: Member | undefined;
  drawings: Drawings | null;
}) {
  const editing = useEditing();

  return (
    <section
      id="department-labs"
      aria-labelledby="department-labs-title"
      className="relative isolate scroll-mt-6 overflow-hidden bg-band text-on-band"
    >
      {drawings && (
        <div
          aria-hidden
          style={{ "--art": `url("${drawings.lab}")` } as CSSProperties}
          className="pointer-events-none absolute inset-0 -z-10 art-band ltr:-scale-x-100"
        />
      )}

      <div className="mx-auto max-w-site px-gutter py-section">
        <RuledHeading
          id="department-labs-title"
          number={4}
          title={<Editable target={at("labs.title")} value={title} />}
          tone="band"
        />

        <div className="mt-12 grid gap-12 lg:grid-cols-12">
          <ol className="grid gap-x-10 sm:grid-cols-2 lg:col-span-8">
            {labs.map((lab, index) => (
              <li key={lab.id} className="flex items-baseline gap-4 border-b border-band-line py-4">
                <span aria-hidden className="w-6 shrink-0 text-body-sm text-on-band-muted">
                  {sectionNumber(index + 1)}
                </span>
                <span className="min-w-0 grow text-h4">
                  <Editable target={labsAt(`labs.items[id=${lab.id}].name`)} value={lab.name} />
                </span>
              </li>
            ))}
          </ol>

          {contact ? (
            <div className="self-start rounded-lg border border-band-line bg-band-hover p-7 lg:col-span-4">
              <p className="text-body-sm text-on-band-muted">{m.department_labs_contact()}</p>
              <p className="mt-2 text-h4 text-on-band">
                <EditablePersonName
                  target={at(`${memberPath(contact)}.name`)}
                  honorificTarget={at(`${memberPath(contact)}.honorific`)}
                  person={contact}
                />
              </p>
              {(contact.jobTitle || editing) && (
                <p className="mt-1 text-on-band-soft">
                  <Editable target={at(`${memberPath(contact)}.jobTitle`)} value={contact.jobTitle} />
                </p>
              )}
              {(contact.phone || editing) && (
                <EditablePhone
                  target={at(`${memberPath(contact)}.phone`)}
                  value={contact.phone}
                  className="mt-6 block text-end text-stat-sm text-highlight underline-offset-8 hover:underline"
                />
              )}
              {
                <TextLink href={LABS_HREF} tone="highlight" className="mt-6">
                  {m.department_labs_page()}
                </TextLink>
              }
            </div>
          ) : (
            // With no one to call, the card would hold only the link, so the link stands alone.
            <TextLink href={LABS_HREF} tone="highlight" className="self-start lg:col-span-4 lg:mt-4">
              {m.department_labs_page()}
            </TextLink>
          )}
        </div>
      </div>
    </section>
  );
}
