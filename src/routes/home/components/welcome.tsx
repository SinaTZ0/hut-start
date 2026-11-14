import { ArrowLeftIcon, ExternalLinkIcon, LinkIcon } from "lucide-react";
import type { CSSProperties } from "react";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "#/components/primitive/item/item";
import { Editable, EditableInPopup } from "#/components/shared/editable/editable";
import { useEditing } from "#/components/shared/editable/edit-mode";
import { actionOf } from "#/components/shared/link-row/link-row";
import { SectionHead } from "#/components/shared/section-head/section-head";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { HOME_DRAWINGS } from "#/lib/university/drawings";
import { DEPARTMENTS_HREF } from "#/lib/university/navigation";
import { SERVICES } from "#/lib/university/services";
import { m } from "#/paraglide/messages";
import { at, useHomeContent } from "../content";
import { ICONS } from "../icons";

/*===== Constants =====*/

const NEW_STUDENTS = SERVICES.find((service) => service.id === "new-students");

/*===== Welcome =====*/

/** The closing split card: a welcome for new students on pine, over a drawing of a book, dividers and an iwan, and two
 * ways to reach the university beside it. */
export function Welcome() {
  const { welcome } = useHomeContent();
  const editing = useEditing();
  return (
    <section
      aria-labelledby="home-welcome"
      className="grid grid-cols-1 overflow-hidden rounded-lg border bg-muted lg:grid-cols-2"
    >
      {/*===== Welcome =====*/}
      <div className="relative isolate overflow-hidden bg-band px-5 py-8 text-on-band sm:p-10">
        <SectionHead
          tone="band"
          id="home-welcome"
          kicker={<Editable target={at("welcome.kicker")} value={welcome.kicker} />}
          title={<Editable target={at("welcome.title")} value={welcome.title} />}
          lede={(welcome.lede || editing) && <Editable target={at("welcome.lede")} value={welcome.lede} />}
          className="mb-0"
        />
        <div className="mt-10 flex flex-wrap gap-3">
          {NEW_STUDENTS && (
            <SiteLink href={NEW_STUDENTS.href} className={buttonVariants({ variant: "highlight", size: "lg" })}>
              {NEW_STUDENTS.title()}
              <ArrowLeftIcon data-icon="inline-end" className="ltr:-scale-x-100" />
            </SiteLink>
          )}
          <SiteLink href={DEPARTMENTS_HREF} className={buttonVariants({ variant: "outline-band", size: "lg" })}>
            {m.nav_education_departments()}
            <ExternalLinkIcon data-icon="inline-end" className="size-4" />
          </SiteLink>
        </div>
        {/* Small, in the far corner: the panel is short, and the drawing stays clear of the lede and the buttons. Its
            subject keeps to its start-bottom corner, so English mirrors it. */}
        <div
          aria-hidden
          style={{ "--art": `url("${HOME_DRAWINGS.welcome}")` } as CSSProperties}
          className="pointer-events-none absolute end-0 bottom-0 -z-10 aspect-720/666 w-28 mask-art text-art-band sm:w-36 lg:w-40 ltr:-scale-x-100"
        />
      </div>

      {/*===== Help =====*/}
      <ItemGroup variant="divided" className="grid auto-rows-fr">
        {welcome.help.map((help) => {
          const helpAt = `welcome.help[id=${help.id}]` as const;
          const Icon = ICONS[help.icon];
          return (
            <li key={help.id}>
              <Item size="lg" render={<SiteLink href={help.href} />}>
                <ItemMedia variant="icon">
                  <Icon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>
                    <Editable target={at(`${helpAt}.title`)} value={help.title} />
                  </ItemTitle>
                  {(help.description || editing) && (
                    <ItemDescription>
                      <Editable target={at(`${helpAt}.description`)} value={help.description} />
                    </ItemDescription>
                  )}
                </ItemContent>
                {/* From `md` up the arrow becomes a pill saying what pressing the row does, as in the site's link
                    lists; a phone keeps the bare arrow. */}
                {editing ? (
                  <EditableInPopup target={at(`${helpAt}.href`)} value={help.href} icon={LinkIcon} />
                ) : (
                  <ItemActions variant="pill">
                    <span data-slot="item-action-label">{actionOf(help.href)}</span>
                    <ArrowLeftIcon data-icon="forward" />
                  </ItemActions>
                )}
              </Item>
            </li>
          );
        })}
      </ItemGroup>
    </section>
  );
}
