import { PhoneIcon } from "lucide-react";
import type { ReactNode } from "react";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import { Card, CardContent, CardFooter, CardHeader, CardKicker } from "#/components/primitive/card/card";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "#/components/primitive/item/item";
import { MediaImage } from "#/components/shared/media-image/media-image";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { formatDate } from "#/lib/locale";
import { paragraphs } from "#/lib/content/text";
import { cn } from "#/lib/utils";
import { m } from "#/paraglide/messages";
import { useEditing } from "#/components/shared/editable/edit-mode";
import {
  Editable,
  EditableChoice,
  EditableEmail,
  EditablePersonName,
  EditablePhone,
  EditablePhoto,
  EditableReference,
} from "#/components/shared/editable/editable";
import { personName } from "#/lib/university/people";
import { at, type DepartmentContent, isoToDate, type Member, memberPath } from "../content";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";

/*===== About =====*/

/** The department in its own words, its history as a timeline, and who to reach: the head and the office. */
export function About({
  content,
  people,
}: {
  content: DepartmentContent;
  people: { faculty: Member[]; staff: Member[]; head: Member | null };
}) {
  const editing = useEditing();
  const tracks = content.fields.items.flatMap((field) => field.tracks);
  // Oldest first, whatever order they were written in.
  const milestones = content.milestones.toSorted((a, b) => a.on.localeCompare(b.on));

  return (
    <section
      id="department-about"
      aria-labelledby="department-about-title"
      className="mx-auto max-w-site scroll-mt-6 px-gutter py-section"
    >
      <RuledHeading
        id="department-about-title"
        number={1}
        title={<Editable target={at("about.title")} value={content.about.title} />}
      />

      <div className="mt-12 grid gap-12 lg:grid-cols-12">
        {/*===== Story =====*/}
        <div className="lg:col-span-7">
          {(content.quote || editing) && (
            <blockquote className="border-s-2 border-highlight ps-6 text-h3 text-heading">
              <Editable target={at("quote")} value={content.quote} />
            </blockquote>
          )}
          <div className="mt-10 flex flex-col gap-6 text-body-lg text-muted-foreground">
            {/* One block while editing: paragraphs have no ids, only the blank lines between them. */}
            {editing ? (
              <Editable target={at("about.intro")} value={content.about.intro} />
            ) : (
              paragraphs(content.about.intro).map((paragraph) => <p key={paragraph}>{paragraph}</p>)
            )}
          </div>

          {/*------ Timeline ------*/}
          {/* Each step draws the line to the next, so the line spans the dots however many there are. With no
              history to tell, "today" alone would be a lone dot repeating the hero's figures, so it's left out. */}
          {milestones.length > 0 && (
            <ol aria-label={m.department_timeline_label()} className="mt-12 grid auto-cols-fr grid-flow-col">
              {milestones.map((milestone) => (
                <Milestone
                  key={milestone.id}
                  when={<time dateTime={milestone.on}>{formatDate(isoToDate(milestone.on), { year: "numeric" })}</time>}
                  label={<Editable target={at(`milestones[id=${milestone.id}].label`)} value={milestone.label} />}
                />
              ))}
              <Milestone
                current
                when={m.department_timeline_today()}
                label={
                  tracks.length > 0
                    ? m.department_timeline_now({
                        bsc: tracks.filter((track) => track.degree === "bsc").length,
                        msc: tracks.filter((track) => track.degree === "msc").length,
                      })
                    : m.department_timeline_now_faculty({ count: people.faculty.length })
                }
              />
            </ol>
          )}
        </div>

        {/*===== Contacts =====*/}
        <aside className="flex flex-col gap-5 lg:col-span-5 lg:ps-8">
          {people.head && <HeadCard faculty={people.faculty} head={people.head} />}
          {people.staff.map((member) => (
            <Item key={member.id} variant="outline">
              <ItemMedia variant="icon">
                <PhoneIcon />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>
                  <EditablePersonName
                    target={at(`${memberPath(member)}.name`)}
                    honorificTarget={at(`${memberPath(member)}.honorific`)}
                    person={member}
                  />
                </ItemTitle>
                <ItemDescription>
                  <Editable
                    target={at(`${memberPath(member)}.jobTitle`)}
                    value={member.jobTitle}
                    className="inline-block"
                  />
                  {(member.phone || editing) && (
                    <>
                      {" · "}
                      <EditablePhone
                        target={at(`${memberPath(member)}.phone`)}
                        value={member.phone}
                        className="underline-offset-4 hover:underline"
                      />
                    </>
                  )}
                </ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </aside>
      </div>
    </section>
  );
}

/*===== Milestone =====*/

function Milestone({ when, label, current = false }: { when: ReactNode; label: ReactNode; current?: boolean }) {
  return (
    <li className="relative flex flex-col items-center px-2 text-center after:absolute after:start-1/2 after:top-2 after:h-px after:w-full after:bg-border-strong last:after:hidden">
      <span
        aria-hidden
        className={cn(
          "relative size-4 rounded-full border-2 border-highlight",
          current ? "bg-highlight ring-4 ring-highlight/25" : "bg-background",
        )}
      />
      <strong className="mt-3 text-h4 text-heading">{when}</strong>
      <span className="mt-1 text-body-sm text-muted-foreground">{label}</span>
    </li>
  );
}

/*===== Head of Department =====*/

function HeadCard({ faculty, head }: { faculty: Member[]; head: Member }) {
  const editing = useEditing();
  const path = memberPath(head);

  return (
    <Card size="lg">
      <CardHeader>
        <CardKicker>
          <EditableReference
            target={at("headId")}
            value={head.id}
            options={faculty.map((member) => ({ value: member.id, label: personName(member) }))}
          >
            {m.department_head()}
          </EditableReference>
        </CardKicker>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-5">
          {head.photo && (
            <div className="relative shrink-0">
              <MediaImage media={head.photo} variant="md" alt="" className="aspect-portrait w-22 rounded-sm" />
              <EditablePhoto target={at(`${path}.photo`)} hasPhoto />
            </div>
          )}
          <div>
            <h3 className="text-h3">
              <EditablePersonName target={at(`${path}.name`)} honorificTarget={at(`${path}.honorific`)} person={head} />
            </h3>
            {(head.rank || editing) && (
              <p className="mt-1 text-muted-foreground">
                <EditableChoice target={at(`${path}.rank`)} value={head.rank} />
              </p>
            )}
          </div>
        </div>
      </CardContent>

      {/* Some departments publish none of these for their head; an empty list would leave a lone rule. */}
      {(head.phone || head.email || head.office || editing) && (
        <CardContent>
          <dl className="border-t text-body-sm *:flex *:items-center *:justify-between *:gap-4 *:py-3 *:not-first:border-t">
            {(head.phone || editing) && (
              <div>
                <dt className="text-muted-foreground">{m.department_phone()}</dt>
                <dd>
                  <EditablePhone
                    target={at(`${path}.phone`)}
                    value={head.phone}
                    className="font-semibold underline-offset-4 hover:underline"
                  />
                </dd>
              </div>
            )}
            {(head.email || editing) && (
              <div>
                <dt className="text-muted-foreground">{m.department_email()}</dt>
                <dd className="min-w-0">
                  {/* Not cut short while editing, where the end of the address has to be seen and reached. */}
                  <EditableEmail
                    target={at(`${path}.email`)}
                    value={head.email}
                    className={cn("block font-semibold underline-offset-4 hover:underline", !editing && "truncate")}
                  />
                </dd>
              </div>
            )}
            {(head.office || editing) && (
              <div>
                <dt className="text-muted-foreground">{m.department_office()}</dt>
                <dd className="font-semibold">
                  <Editable target={at(`${path}.office`)} value={head.office} />
                </dd>
              </div>
            )}
          </dl>
        </CardContent>
      )}

      {(head.homepageUrl || head.scholarUrl) && (
        <CardFooter className="justify-start">
          {head.homepageUrl && (
            <SiteLink href={head.homepageUrl} className={buttonVariants({ size: "sm" })}>
              {m.department_homepage()}
            </SiteLink>
          )}
          {head.scholarUrl && (
            <SiteLink href={head.scholarUrl} className={buttonVariants({ variant: "outline", size: "sm" })}>
              {m.department_publications()}
            </SiteLink>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
