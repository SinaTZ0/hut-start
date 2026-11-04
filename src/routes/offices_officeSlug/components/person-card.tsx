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
import { ItemGroup } from "#/components/primitive/item/item";
import { formatDigits, formatPhone } from "#/lib/university/phone";
import { cn } from "#/lib/utils";
import type { OfficeMember } from "#/orpc/office/contract";
import { m } from "#/paraglide/messages";
import { personName, RANK_LABELS } from "#/lib/university/people";

/*===== Editing =====*/

/**
 * The same lines in edit mode, each with its control. A line with nothing yet stays, or it could never be filled. The
 * rank shows only where the page shows it: under a former head, or as the role of someone with no job title.
 */
function editableLines(member: OfficeMember, kicker?: string) {
  const name = (
    <EditablePersonName
      target="officeMember.name"
      honorificTarget="officeMember.honorific"
      id={member.id}
      person={member}
    />
  );
  const jobTitle = <Editable target="officeMember.jobTitle" id={member.id} value={member.jobTitle} />;
  const rank = <EditableChoice target="officeMember.rank" id={member.id} value={member.rank} />;
  const degree = <Editable target="officeMember.degree" id={member.id} value={member.degree} />;
  if (member.role === "former" && member.term) {
    const term = formatDigits(member.term.replace("-", "–"));
    return {
      name,
      role: <Editable target="officeMember.term" id={member.id} value={term} />,
      detail: (
        <>
          {member.rank && <>{rank} · </>}
          {degree}
        </>
      ),
    };
  }
  return { name, role: kicker === undefined && !member.jobTitle && member.rank ? rank : jobTitle, detail: degree };
}

/** While editing, these buttons open their editors instead of calling, writing or leaving the page. */
function EditableContacts({ member }: { member: OfficeMember }) {
  return (
    <>
      <EditableInPopup
        target="officeMember.phone"
        id={member.id}
        value={member.phone && formatPhone(member.phone)}
        icon={PhoneIcon}
      />
      <EditableInPopup target="officeMember.email" id={member.id} value={member.email} icon={MailIcon} />
      <EditableInPopup target="officeMember.resumeUrl" id={member.id} value={member.resumeUrl} icon={FileUserIcon} />
    </>
  );
}

/*===== Person Lines =====*/

type Contact = { href: string; label: string; icon: LucideIcon };

/** What a card or a row says about someone: their name, role line, detail line and the ways to reach them. */
function personLines(member: OfficeMember, kicker?: string) {
  const name = personName(member);
  const contacts: Contact[] = [
    ...(member.phone ? [{ href: `tel:${member.phone}`, label: m.office_call({ name }), icon: PhoneIcon }] : []),
    ...(member.email ? [{ href: `mailto:${member.email}`, label: m.office_email({ name }), icon: MailIcon }] : []),
    ...(member.resumeUrl ? [{ href: member.resumeUrl, label: m.office_resume({ name }), icon: FileUserIcon }] : []),
  ];
  const rank = member.rank ? RANK_LABELS[member.rank]() : undefined;
  // A former head is placed by their years: the term heads the row, then rank and degree under the name.
  if (member.role === "former" && member.term) {
    const term = formatDigits(member.term.replace("-", "–"));
    const detail = [rank, member.degree].filter(Boolean).join(" · ");
    return { name, contacts, role: kicker ?? term, detail };
  }
  const role = kicker ?? member.jobTitle ?? rank;
  const detail = member.degree;
  return { name, contacts, role, detail };
}

/** A person's photo, or a figure when there is none; size the frame. */
function Photo({ member, className }: { member: OfficeMember; className?: string }) {
  return member.photo ? (
    <MediaImage media={member.photo} variant="thumb" alt="" className={cn("object-top", className)} />
  ) : (
    <span className={cn("grid place-items-center bg-muted text-muted-foreground", className)}>
      <UserIcon aria-hidden className="size-7" />
    </span>
  );
}

/*===== Person Card =====*/

/**
 * The office's head beside its intro, as a compact card: photo, role, name, degree, then a round button for each way
 * to reach them. `kicker` replaces the role line (the head's card says «مدیر»).
 */
export function PersonCard({ member, kicker }: { member: OfficeMember; kicker?: string }) {
  const editing = useEditing();
  const { name, contacts, role, detail } = personLines(member, kicker);
  const editable = editing ? editableLines(member, kicker) : null;

  return (
    <Card size="sm" orientation="horizontal" className="h-full flex-row">
      <CardMedia className="w-24 shrink-0">
        <Photo member={member} className="size-full" />
        <EditablePhoto target="officeMember.photo" id={member.id} hasPhoto={!!member.photo} />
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
            {editing && <EditableContacts member={member} />}
            {!editing && <ContactButtons contacts={contacts} variant="outline" />}
          </CardFooter>
        )}
      </CardBody>
    </Card>
  );
}

/*===== People Roster =====*/

/**
 * An office's staff, or the president's office's former presidents, as a roster: ruled rows in columns, each a small
 * portrait, the role over the name, the degree or term, and quiet buttons to call, write or read a résumé. A roster
 * reads down like the office's own staff list, where a grid of cards made every person a separate box.
 */
export function PeopleRoster({ members, ordered = false }: { members: OfficeMember[]; ordered?: boolean }) {
  return (
    <ItemGroup variant="index-wide" ordered={ordered}>
      {members.map((member) => (
        <li key={member.id}>
          <PersonRow member={member} />
        </li>
      ))}
    </ItemGroup>
  );
}

function PersonRow({ member }: { member: OfficeMember }) {
  const editing = useEditing();
  const { name, contacts, role, detail } = personLines(member);
  const editable = editing ? editableLines(member) : null;

  return (
    <div className="flex h-full items-start gap-4 py-5">
      <div className="relative shrink-0">
        <Photo member={member} className="block aspect-portrait w-16 overflow-hidden rounded-sm" />
        <EditablePhoto target="officeMember.photo" id={member.id} hasPhoto={!!member.photo} />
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
            {editing && <EditableContacts member={member} />}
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
