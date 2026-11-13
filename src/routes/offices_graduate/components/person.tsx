import { FileUserIcon, type LucideIcon, MailIcon, PhoneIcon, UserIcon } from "lucide-react";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import { ItemGroup } from "#/components/primitive/item/item";
import { useEditing } from "#/components/shared/editable/edit-mode";
import {
  Editable,
  EditableChoice,
  EditableInPopup,
  EditablePersonName,
  EditablePhoto,
} from "#/components/shared/editable/editable";
import { MediaImage } from "#/components/shared/media-image/media-image";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { personName, RANK_LABELS } from "#/lib/university/people";
import { formatPhone } from "#/lib/university/phone";
import { cn } from "#/lib/utils";
import { m } from "#/paraglide/messages";
import { at, type Person, type PersonPath } from "../content";

/*===== Editing =====*/

/**
 * The same lines in edit mode, each with its control. A line with nothing yet stays, or it could never be filled. The
 * rank shows only where the page shows it: as the role of someone with no job title.
 */
function editableLines({ person, path }: { person: Person; path: PersonPath }) {
  const name = (
    <EditablePersonName target={at(`${path}.name`)} honorificTarget={at(`${path}.honorific`)} person={person} />
  );
  const jobTitle = <Editable target={at(`${path}.jobTitle`)} value={person.jobTitle} />;
  const rank = <EditableChoice target={at(`${path}.rank`)} value={person.rank} />;
  const degree = <Editable target={at(`${path}.degree`)} value={person.degree} />;
  return { name, role: !person.jobTitle && person.rank ? rank : jobTitle, detail: degree };
}

/** While editing, these buttons open their editors instead of calling, writing or leaving the page. */
function EditableContacts({ person, path }: { person: Person; path: PersonPath }) {
  return (
    <>
      <EditableInPopup
        target={at(`${path}.phone`)}
        value={person.phone && formatPhone(person.phone)}
        icon={PhoneIcon}
      />
      <EditableInPopup target={at(`${path}.email`)} value={person.email} icon={MailIcon} />
      <EditableInPopup target={at(`${path}.resumeUrl`)} value={person.resumeUrl} icon={FileUserIcon} />
    </>
  );
}

/*===== Person Lines =====*/

type Contact = { href: string; label: string; icon: LucideIcon };

/** What a row says about someone: their name, role line, detail line and the ways to reach them. */
function personLines(person: Person) {
  const name = personName(person);
  const contacts: Contact[] = [
    ...(person.phone ? [{ href: `tel:${person.phone}`, label: m.office_call({ name }), icon: PhoneIcon }] : []),
    ...(person.email ? [{ href: `mailto:${person.email}`, label: m.office_email({ name }), icon: MailIcon }] : []),
    ...(person.resumeUrl ? [{ href: person.resumeUrl, label: m.office_resume({ name }), icon: FileUserIcon }] : []),
  ];
  const role = person.jobTitle ?? (person.rank ? RANK_LABELS[person.rank]() : undefined);
  return { name, contacts, role, detail: person.degree };
}

/** A person's photo, or a figure when there is none; size the frame. */
function Photo({ person, className }: { person: Person; className?: string }) {
  return person.photo ? (
    <MediaImage media={person.photo} variant="thumb" alt="" className={cn("object-top", className)} />
  ) : (
    <span className={cn("grid place-items-center bg-muted text-muted-foreground", className)}>
      <UserIcon aria-hidden className="size-7" />
    </span>
  );
}

/*===== People Roster =====*/

/**
 * The office's staff as a roster: ruled rows in columns, each a small
 * portrait, the role over the name, the degree, and quiet buttons to call, write or read a résumé.
 */
export function PeopleRoster({ people }: { people: { person: Person; path: PersonPath }[] }) {
  return (
    <ItemGroup variant="index-wide">
      {people.map(({ person, path }) => (
        <li key={person.id}>
          <PersonRow person={person} path={path} />
        </li>
      ))}
    </ItemGroup>
  );
}

function PersonRow({ person, path }: { person: Person; path: PersonPath }) {
  const editing = useEditing();
  const { name, contacts, role, detail } = personLines(person);
  const editable = editing ? editableLines({ person, path }) : null;

  return (
    <div className="flex h-full items-start gap-4 py-5">
      <div className="relative shrink-0">
        <Photo person={person} className="block aspect-portrait w-16 overflow-hidden rounded-sm" />
        <EditablePhoto target={at(`${path}.photo`)} hasPhoto={!!person.photo} />
      </div>
      <div className="grid min-w-0 flex-1 gap-0.5">
        {(editable || role) && (
          <p className="text-caption font-bold text-brand-text">{editable ? editable.role : role}</p>
        )}
        <h3 className="text-title text-heading">{editable ? editable.name : name}</h3>
        {(editable || detail) && (
          <p className="text-caption text-muted-foreground">{editable ? editable.detail : detail}</p>
        )}
        {(editing || contacts.length > 0) && (
          <div className="-ms-2 mt-1 flex">
            {editing && <EditableContacts person={person} path={path} />}
            {!editing && <ContactButtons contacts={contacts} />}
          </div>
        )}
      </div>
    </div>
  );
}

/*===== Contacts =====*/

function ContactButtons({ contacts }: { contacts: Contact[] }) {
  return contacts.map((contact) => (
    <SiteLink
      key={contact.href}
      href={contact.href}
      title={contact.label}
      className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
    >
      <contact.icon aria-hidden className="size-4" />
      <span className="sr-only">{contact.label}</span>
    </SiteLink>
  ));
}
