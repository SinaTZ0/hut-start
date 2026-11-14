import { type LucideIcon, MailIcon, PhoneIcon, UserIcon } from "lucide-react";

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
import { Editable, EditableInPopup, EditablePersonName, EditablePhoto } from "#/components/shared/editable/editable";
import { MediaImage } from "#/components/shared/media-image/media-image";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { personName } from "#/lib/university/people";
import { formatPhone } from "#/lib/university/phone";
import { m } from "#/paraglide/messages";
import { departmentAt, type LabMember } from "../content";

/*===== Lab Person =====*/

/**
 * A lab supervisor or expert as a compact row: photo, their part («سرپرست آزمایشگاه قدرت»), name, what they look after,
 * and a round button for each way to reach them.
 */
export function LabPerson({ member }: { member: LabMember }) {
  const editing = useEditing();
  const name = personName(member);
  const path = `members[id=${member.id}]` as const;
  const role = member.lab.role === "supervisor" ? m.labs_role_supervisor() : m.labs_role_expert();
  const contacts: { href: string; label: string; icon: LucideIcon }[] = [
    ...(member.phone ? [{ href: `tel:${member.phone}`, label: m.office_call({ name }), icon: PhoneIcon }] : []),
    ...(member.email ? [{ href: `mailto:${member.email}`, label: m.office_email({ name }), icon: MailIcon }] : []),
  ];

  return (
    <Card size="sm" orientation="horizontal" className="h-full flex-row">
      <CardMedia className="w-24 shrink-0">
        <EditablePhoto target={departmentAt(`${path}.photo`)} hasPhoto={!!member.photo} />
        {member.photo ? (
          <MediaImage media={member.photo} variant="thumb" alt="" className="size-full object-top" />
        ) : (
          <span className="grid size-full place-items-center text-muted-foreground">
            <UserIcon aria-hidden className="size-8" />
          </span>
        )}
      </CardMedia>
      <CardBody>
        <CardHeader>
          <CardKicker>
            <span>{role}</span>
          </CardKicker>
          <CardTitle>
            <h3>
              <EditablePersonName
                target={departmentAt(`${path}.name`)}
                honorificTarget={departmentAt(`${path}.honorific`)}
                person={member}
              />
            </h3>
          </CardTitle>
          {(member.lab.note || editing) && (
            <CardDescription>
              <Editable target={departmentAt(`${path}.lab.note`)} value={member.lab.note} />
            </CardDescription>
          )}
        </CardHeader>
        {(contacts.length > 0 || editing) && (
          <CardFooter className="justify-start">
            {editing && (
              <>
                <EditableInPopup
                  target={departmentAt(`${path}.phone`)}
                  value={member.phone && formatPhone(member.phone)}
                  icon={PhoneIcon}
                />
                <EditableInPopup target={departmentAt(`${path}.email`)} value={member.email} icon={MailIcon} />
              </>
            )}
            {!editing &&
              contacts.map((contact) => (
                <SiteLink
                  key={contact.href}
                  href={contact.href}
                  title={contact.label}
                  className={buttonVariants({ variant: "outline", size: "icon-sm" })}
                >
                  <contact.icon aria-hidden className="size-4" />
                  <span className="sr-only">{contact.label}</span>
                </SiteLink>
              ))}
          </CardFooter>
        )}
      </CardBody>
    </Card>
  );
}
