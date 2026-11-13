import { FileUserIcon, type LucideIcon, MailIcon, PhoneIcon, UserIcon } from "lucide-react";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import {
  Card,
  CardBody,
  CardDescription,
  CardFooter,
  CardHeader,
  CardKicker,
  CardMedia,
  CardTitle,
} from "#/components/primitive/card/card";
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
import { formatDigits, formatPhone } from "#/lib/university/phone";
import { cn } from "#/lib/utils";
import { m } from "#/paraglide/messages";
import { at, type FormerPath, type FormerPerson, type Person, type PersonPath } from "../content";

/*===== Editing =====*/

type Someone = Person | FormerPerson;

function isFormer(path: PersonPath): path is FormerPath {
  return path.startsWith("former.");
}

/** «1398-1400» as the page shows it: «۱۳۹۸–۱۴۰۰» in Persian. */
function formatTerm(term: string): string {
  return formatDigits(term.replace("-", "–"));
}

/**
 * The same lines in edit mode, each with its control. A line with nothing yet stays, or it could never be filled. The
 * rank shows only where the page shows it: under a former president, or as the role of someone with no job title.
 */
function editableLines({ person, path, kicker }: { person: Someone; path: PersonPath; kicker?: string }) {
  const name = (
    <EditablePersonName target={at(`${path}.name`)} honorificTarget={at(`${path}.honorific`)} person={person} />
  );
  const jobTitle = <Editable target={at(`${path}.jobTitle`)} value={person.jobTitle} />;
  const rank = <EditableChoice target={at(`${path}.rank`)} value={person.rank} />;
  const degree = <Editable target={at(`${path}.degree`)} value={person.degree} />;
  // A former president is placed by their years, so the years are always there to fill.
  if (isFormer(path) && "term" in person) {
    return {
      name,
      role: <Editable target={at(`${path}.term`)} value={person.term && formatTerm(person.term)} />,
      detail: (
        <>
          {person.rank && <>{rank} · </>}
          {degree}
        </>
      ),
    };
  }
  return { name, role: kicker === undefined && !person.jobTitle && person.rank ? rank : jobTitle, detail: degree };
}

/** While editing, these buttons open their editors instead of calling, writing or leaving the page. */
function EditableContacts({ person, path }: { person: Someone; path: PersonPath }) {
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

/** What a card or a row says about someone: their name, role line, detail line and the ways to reach them. */
function personLines(person: Someone, kicker?: string) {
  const name = personName(person);
  const contacts: Contact[] = [
    ...(person.phone ? [{ href: `tel:${person.phone}`, label: m.office_call({ name }), icon: PhoneIcon }] : []),
    ...(person.email ? [{ href: `mailto:${person.email}`, label: m.office_email({ name }), icon: MailIcon }] : []),
    ...(person.resumeUrl ? [{ href: person.resumeUrl, label: m.office_resume({ name }), icon: FileUserIcon }] : []),
  ];
  const rank = person.rank ? RANK_LABELS[person.rank]() : undefined;
  // A former president is placed by their years: the term heads the row, then rank and degree under the name.
  if ("term" in person && person.term) {
    const detail = [rank, person.degree].filter(Boolean).join(" · ");
    return { name, contacts, role: kicker ?? formatTerm(person.term), detail };
  }
  const role = kicker ?? person.jobTitle ?? rank;
  return { name, contacts, role, detail: person.degree };
}

/** A person's photo, or a figure when there is none; size the frame. */
function Photo({ person, className }: { person: Someone; className?: string }) {
  return person.photo ? (
    <MediaImage media={person.photo} variant="thumb" alt="" className={cn("object-top", className)} />
  ) : (
    <span className={cn("grid place-items-center bg-muted text-muted-foreground", className)}>
      <UserIcon aria-hidden className="size-7" />
    </span>
  );
}

/*===== Person Card =====*/

/**
 * The head beside the intro, as a compact card: photo, role, name, degree, then a round button for each way
 * to reach them. `kicker` replaces the role line.
 */
export function PersonCard({ person, path, kicker }: { person: Person; path: PersonPath; kicker?: string }) {
  const editing = useEditing();
  const { name, contacts, role, detail } = personLines(person, kicker);
  const editable = editing ? editableLines({ person, path, kicker }) : null;

  return (
    <Card size="sm" orientation="horizontal" className="h-full flex-row">
      <CardMedia className="w-24 shrink-0">
        <Photo person={person} className="size-full" />
        <EditablePhoto target={at(`${path}.photo`)} hasPhoto={!!person.photo} />
      </CardMedia>
      <CardBody>
        <CardHeader>
          {(editable || role) && (
            <CardKicker>
              <span>{editable ? editable.role : role}</span>
            </CardKicker>
          )}
          <CardTitle>
            <h3>{editable ? editable.name : name}</h3>
          </CardTitle>
          {(editable || detail) && <CardDescription>{editable ? editable.detail : detail}</CardDescription>}
        </CardHeader>
        {(editing || contacts.length > 0) && (
          <CardFooter className="justify-start">
            {editing && <EditableContacts person={person} path={path} />}
            {!editing && <ContactButtons contacts={contacts} variant="outline" />}
          </CardFooter>
        )}
      </CardBody>
    </Card>
  );
}

/*===== People Roster =====*/

/**
 * The staff (and the head, when there's no intro to stand beside), or the former presidents, as a roster: ruled rows in
 * columns, each a small portrait, the role or years over the name, the degree, and quiet buttons to call, write or read
 * a résumé. The former presidents' roster is numbered.
 */
export function PeopleRoster({
  people,
  ordered = false,
}: {
  people: { person: Someone; path: PersonPath }[];
  ordered?: boolean;
}) {
  return (
    <ItemGroup variant="index-wide" ordered={ordered}>
      {people.map(({ person, path }) => (
        <li key={person.id}>
          <PersonRow person={person} path={path} />
        </li>
      ))}
    </ItemGroup>
  );
}

function PersonRow({ person, path }: { person: Someone; path: PersonPath }) {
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
            {!editing && <ContactButtons contacts={contacts} variant="ghost" />}
          </div>
        )}
      </div>
    </div>
  );
}

/*===== Contacts =====*/

function ContactButtons({ contacts, variant }: { contacts: Contact[]; variant: "outline" | "ghost" }) {
  return contacts.map((contact) => (
    <SiteLink
      key={contact.href}
      href={contact.href}
      title={contact.label}
      className={buttonVariants({ variant, size: "icon-sm" })}
    >
      <contact.icon aria-hidden className="size-4" />
      <span className="sr-only">{contact.label}</span>
    </SiteLink>
  ));
}
