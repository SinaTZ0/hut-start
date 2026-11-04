import { GraduationCapIcon, HouseIcon, type LucideIcon, MailIcon, PhoneIcon } from "lucide-react";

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
import type { DepartmentMember } from "#/orpc/department/contract";
import { m } from "#/paraglide/messages";
import { memberName } from "../content";
import { formatPhone } from "#/lib/university/phone";

/*===== Member Card =====*/

/**
 * A faculty member as a compact row: photo, rank, name and office, then a round button for each way to reach them.
 * Stays a row on phones, where a stacked 4:5 photo would fill the screen.
 */
export function MemberCard({ member, isHead }: { member: DepartmentMember; isHead: boolean }) {
  const editing = useEditing();
  const name = memberName(member);
  // While editing, these buttons open their editors instead of calling, writing or leaving the page.
  const contacts: { href: string; label: string; icon: LucideIcon }[] = [
    ...(member.phone && !editing
      ? [{ href: `tel:${member.phone}`, label: m.department_member_phone({ name }), icon: PhoneIcon }]
      : []),
    ...(member.email && !editing
      ? [{ href: `mailto:${member.email}`, label: m.department_member_email({ name }), icon: MailIcon }]
      : []),
    ...(member.homepageUrl && !editing
      ? [{ href: member.homepageUrl, label: m.department_member_homepage({ name }), icon: HouseIcon }]
      : []),
    ...(member.scholarUrl && !editing
      ? [{ href: member.scholarUrl, label: m.department_member_scholar({ name }), icon: GraduationCapIcon }]
      : []),
  ];

  return (
    <Card size="sm" orientation="horizontal" className="h-full flex-row">
      <CardMedia className="w-24 shrink-0">
        {member.photo && <MediaImage media={member.photo} variant="thumb" alt="" className="size-full object-top" />}
        <EditablePhoto target="member.photo" id={member.id} hasPhoto={!!member.photo} />
      </CardMedia>
      <CardBody>
        <CardHeader>
          <CardKicker>
            {(member.rank || editing) && (
              <span>
                <EditableChoice target="member.rank" id={member.id} value={member.rank} />
              </span>
            )}
            {isHead && <span>{m.department_head()}</span>}
          </CardKicker>
          <CardTitle>
            <h3>
              <EditablePersonName
                target="member.name"
                honorificTarget="member.honorific"
                id={member.id}
                person={member}
              />
            </h3>
          </CardTitle>
          {(member.office || editing) && (
            <CardDescription>
              <Editable target="member.office" id={member.id} value={member.office} />
            </CardDescription>
          )}
        </CardHeader>
        {(contacts.length > 0 || editing) && (
          <CardFooter className="justify-start">
            {editing && (
              <>
                <EditableInPopup
                  target="member.phone"
                  id={member.id}
                  value={member.phone && formatPhone(member.phone)}
                  icon={PhoneIcon}
                />
                <EditableInPopup target="member.email" id={member.id} value={member.email} icon={MailIcon} />
                <EditableInPopup
                  target="member.homepageUrl"
                  id={member.id}
                  value={member.homepageUrl}
                  icon={HouseIcon}
                />
                <EditableInPopup
                  target="member.scholarUrl"
                  id={member.id}
                  value={member.scholarUrl}
                  icon={GraduationCapIcon}
                />
              </>
            )}
            {contacts.map((contact) => (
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
