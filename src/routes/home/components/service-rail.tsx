import { ArrowLeftIcon, ChevronDownIcon, MenuIcon } from "lucide-react";
import { useId, useState } from "react";

import { Collapsible, CollapsibleContent } from "#/components/primitive/collapsible/collapsible";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { textLinkArrowClasses } from "#/components/shared/text-link/text-link.styles";
import { NAV_SECTIONS } from "#/lib/university/navigation";
import { STUDENT_SERVICES, TOP_SERVICES } from "#/lib/university/services";
import { cn } from "#/lib/utils";
import { m } from "#/paraglide/messages";

/*===== Constants =====*/

// Five daily systems on the rail; the sixth cell opens the rest.
const RAIL_SERVICES = TOP_SERVICES.slice(0, 5);
const MORE_SERVICES = STUDENT_SERVICES.filter((service) => !RAIL_SERVICES.includes(service));
const ALL_SERVICES_HREF = NAV_SECTIONS.find((section) => section.id === "systems")?.href ?? "";

/*===== Styles =====*/

// Seams are borders on every cell, pulled 1px out so the outer ones fall outside the rounded clip: borders snap to
// whole pixels, where 1px gaps between fractional columns blur or double.
const seamClasses = "-ms-px -mt-px border-s border-t";
// Cells sit inside a clipped rail, so their focus ring is drawn inside.
const cellFocusClasses = "focus-visible:-outline-offset-4";

/*===== Service Rail =====*/

/**
 * The daily systems as one frosted-glass rail along the foot of the hero, so the photo runs on under it instead of
 * stopping at a white slab. On phones it is a compact 3 × 2 grid of icons over each system's short name, so the whole
 * rail fits on the first screen; from `md` each cell carries the full name and what the system is for. Its last cell
 * opens the other student systems:
 * on wide screens it rises over the photo above the rail, which stays put; on phones it opens under the rail and the page
 * below glides down.
 */
export function ServiceRail() {
  const panelId = useId();
  const [open, setOpen] = useState(false);

  return (
    <Collapsible
      open={open}
      render={<nav aria-labelledby="home-services" />}
      className="relative z-10 flex flex-col md:flex-col-reverse"
    >
      <h2 id="home-services" className="sr-only">
        {m.home_services_title()}
      </h2>

      {/*===== Rail =====*/}
      {/* The rail's own border shows where the cells' outer seams fall under the clip. */}
      <ul className="grid grid-cols-3 overflow-hidden rounded-md border border-band-line bg-band-deep/45 shadow-glass backdrop-blur-xl backdrop-saturate-150 lg:grid-cols-6">
        {RAIL_SERVICES.map((service) => (
          <li key={service.id} className={`${seamClasses} border-band-line`}>
            <SiteLink
              href={service.href}
              className={`flex h-full flex-col items-center gap-1 px-2 py-3 text-center text-on-band transition-colors duration-200 hover:bg-band-hover motion-reduce:transition-none md:px-3 md:py-5 ${cellFocusClasses}`}
            >
              <service.icon
                aria-hidden
                className="mb-0.5 box-content size-5 rounded-sm bg-band-decor p-2 text-highlight md:mb-1.5 md:size-6 md:p-2.5"
              />
              {/* One name per screen size; `hidden` keeps the other out of the accessibility tree */}
              <span className="text-caption font-bold md:hidden">{service.short()}</span>
              <span className="hidden text-title md:block">{service.title()}</span>
              <span className="hidden text-caption text-on-band-muted md:line-clamp-2">{service.description()}</span>
            </SiteLink>
          </li>
        ))}
        <li className={`${seamClasses} border-band-line`}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            onClick={() => setOpen((isOpen) => !isOpen)}
            className={`group/all flex size-full flex-col items-center justify-center gap-0.5 bg-highlight/15 px-2 py-3 text-center text-highlight transition-colors duration-200 hover:bg-highlight/25 aria-expanded:bg-highlight/25 motion-reduce:transition-none md:gap-1 md:px-3 md:py-5 ${cellFocusClasses}`}
          >
            <MenuIcon aria-hidden className="mb-0.5 size-5 text-highlight md:mb-1.5 md:size-6" />
            <span className="text-caption font-bold md:text-title">
              {open ? m.home_services_close() : m.home_services_all({ count: STUDENT_SERVICES.length })}
            </span>
            {/* Points to where the list opens: down on phones, up on wide screens; it turns when open. */}
            <ChevronDownIcon
              aria-hidden
              className="size-4 text-highlight transition-transform duration-300 group-aria-expanded/all:rotate-180 motion-reduce:transition-none md:size-4.5 md:rotate-180 md:group-aria-expanded/all:rotate-0"
            />
          </button>
        </li>
      </ul>

      {/*===== More Systems =====*/}
      {/* On wide screens the panel floats above the rail instead of taking room in the hero, so opening it never moves
          the rail, and the list is pinned to the panel's bottom, so it rises out of the rail instead of dropping from
          the top. The panel clips while it grows, so it reaches 12px past the list on each side, with matching
          padding, to leave room for the list's shadow. The list is the rail's glass, tinted denser: up there it
          floats over the bright building, not the dark foot. */}
      <CollapsibleContent
        id={panelId}
        fade={false}
        className="-mx-3 md:absolute md:inset-x-0 md:bottom-full md:flex md:flex-col md:justify-end"
      >
        <div className="px-3 pt-4 pb-5 md:pt-1 md:pb-4">
          <ul className="grid grid-cols-1 overflow-hidden rounded-md border border-band-line bg-band-deep/75 shadow-glass backdrop-blur-xl backdrop-saturate-150 sm:grid-cols-2 lg:grid-cols-4">
            {MORE_SERVICES.map((service) => (
              <li key={service.id} className={`${seamClasses} border-band-line`}>
                <SiteLink
                  href={service.href}
                  className={`flex h-full items-start gap-3 px-5 py-4 text-on-band transition-colors duration-200 hover:bg-band-hover motion-reduce:transition-none ${cellFocusClasses}`}
                >
                  <service.icon aria-hidden className="mt-0.5 size-5.5 shrink-0 text-highlight" />
                  <span>
                    <span className="block text-title">{service.title()}</span>
                    <span className="block text-caption text-on-band-muted">{service.description()}</span>
                  </span>
                </SiteLink>
              </li>
            ))}
            <li className={`${seamClasses} border-band-line sm:col-span-2`}>
              <SiteLink
                href={ALL_SERVICES_HREF}
                className={`flex h-full items-center justify-between gap-3 bg-highlight/15 px-5 py-4 text-title text-highlight transition-colors duration-200 hover:bg-highlight/25 motion-reduce:transition-none ${cellFocusClasses}`}
              >
                {m.home_services_guide()}
                <ArrowLeftIcon aria-hidden className={cn(textLinkArrowClasses, "size-4.5 text-highlight")} />
              </SiteLink>
            </li>
          </ul>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
