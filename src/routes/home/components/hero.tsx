import { ArrowLeftIcon, CalendarIcon, ExternalLinkIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { Editable } from "#/components/shared/editable/editable";
import { useEditing } from "#/components/shared/editable/edit-mode";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { textLinkArrowClasses } from "#/components/shared/text-link/text-link.styles";
import { formatDate, formatDateRange, formatRelativeDays } from "#/lib/locale";
import { HOME_DRAWINGS } from "#/lib/university/drawings";
import { NAV_SECTIONS } from "#/lib/university/navigation";
import { SERVICES } from "#/lib/university/services";
import { cn } from "#/lib/utils";
import type { FeedItem } from "#/orpc/home-feed/contract";
import { m } from "#/paraglide/messages";
import { at, useHomeContent } from "../content";
import { fromJalali, type EventWithStatus } from "#/lib/university/semester";
import { HeroCarousel } from "./hero-carousel";

/*===== Constants =====*/

const ABOUT_HREF = NAV_SECTIONS.find((section) => section.id === "about")?.href ?? "";
const NEW_STUDENTS_HREF = SERVICES.find((service) => service.id === "new-students")?.href ?? "";

/** The systems rail's pine glass, for a card at the photo's foot: the milestone and the calendar link, from `md` */
const glassCardClasses =
  "md:rounded-md md:border md:border-band-line md:bg-band-deep/45 md:px-5 md:shadow-glass md:backdrop-blur-xl md:backdrop-saturate-150";
/** The same glass on phones, where the milestone and its link share one card */
const phoneGlassCardClasses =
  "max-md:rounded-md max-md:border max-md:border-band-line max-md:bg-band-deep/45 max-md:px-4 max-md:py-2.5 max-md:shadow-glass max-md:backdrop-blur-xl max-md:backdrop-saturate-150";

/*===== Helpers =====*/

/** The site's name with «صنعتی» (Technology) picked out in gold, wherever the language puts it. */
function NameWithAccent() {
  const name = m.site_name();
  const accent = m.home_hero_accent();
  const start = name.indexOf(accent);
  if (start === -1) return name;

  return (
    <>
      {name.slice(0, start)}
      <span className="text-highlight">{accent}</span>
      {name.slice(start + accent.length)}
    </>
  );
}

/** «۵ مهر» or «۲۸ آذر تا ۱۱ دی», then how far away it is or that it's under way. */
function eventTiming(event: EventWithStatus): string {
  const start = fromJalali(event.start);
  const dates = event.end
    ? formatDateRange({ start, end: fromJalali(event.end) })
    : formatDate(start, { day: "numeric", month: "long" });
  const when = event.status === "current" ? m.home_under_way() : formatRelativeDays(event.daysUntil);
  return `${dates} · ${when}`;
}

/**
 * The two calls to action, side by side. On phones (`compact`) they are the default height and share the width, so the
 * pair takes one row of the foot rather than two full-width bars; where both labels don't fit (English on the
 * narrowest phones) the second wraps to a row of its own, and each still fills its row.
 */
function HeroActions({ compact = false }: { compact?: boolean }) {
  const size = compact ? "default" : "lg";
  return (
    <div className={cn("flex flex-wrap", compact ? "gap-2.5 *:flex-auto" : "gap-3")}>
      <SiteLink href={ABOUT_HREF} className={cn(buttonVariants({ variant: "highlight", size }), compact && "px-3")}>
        {m.home_hero_about()}
        <ArrowLeftIcon data-icon="inline-end" className="ltr:-scale-x-100" />
      </SiteLink>
      <SiteLink
        href={NEW_STUDENTS_HREF}
        className={cn(buttonVariants({ variant: "glass-clear", size }), compact && "px-3")}
      >
        {m.service_new_students()}
        <ExternalLinkIcon data-icon="inline-end" className="size-4" />
      </SiteLink>
    </div>
  );
}

/*===== Hero =====*/

/**
 * The first screen: the campus photograph edge to edge under a scrim, turning into a notebook drawing of the same view
 * over the peaks (`hero-sketch`, wide screens only), with a glider over them (`hero-glider`) and an astronomy sheet in
 * the sky (`hero-astronomy`). The drawings keep to the photo's right side in both languages: behind the name in
 * Persian, across from it in English. The campus drawing takes the photo's crop; the glider and the sky are measured
 * from the name, so they keep their place against it. The name sits at the top; the next academic milestone and the
 * systems rail stand along its foot (the place too, on phones), under the carousel of chosen articles (`HeroCarousel`)
 * when there's anything to show. The year's slogan heads the name. The two actions follow the name on wide screens.
 *
 * Phones get a shorter photo, wide enough to show the whole building, and one compact foot on the pine it fades into:
 * the actions as one row, the carousel, the milestone as one card, and the systems as a 3 × 2 grid, so the name, the
 * campus and the daily systems all fit on the first screen above the tab bar.
 */
export function Hero({
  next,
  term,
  slides,
  children,
}: {
  next?: EventWithStatus;
  /** The current semester's name, for the notice when no milestone is ahead; none before a calendar is loaded. */
  term: string | undefined;
  /** The carousel's, in order; empty for none. */
  slides: FeedItem[];
  children: ReactNode;
}) {
  const content = useHomeContent();
  const editing = useEditing();
  return (
    // The hero slides up under the header (`--header-height`), so the photo starts at the top of the screen.
    <section
      aria-labelledby="home-hero"
      className="relative isolate -mt-header overflow-hidden bg-band-deep pt-header text-on-band"
    >
      <img
        src="/images/home/campus-hero.jpg"
        alt={m.home_hero_image_alt()}
        fetchPriority="high"
        className="absolute inset-x-0 top-0 -z-20 h-hero-photo w-full hero-photo-fade object-cover object-hero md:h-hero"
      />
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-hero-photo bg-hero-scrim md:h-hero" />
      {/* Over the scrim, which is there to quiet the photo, not the drawings */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 hidden h-hero hero-sketch md:block"
        style={{ "--art": `url("${HOME_DRAWINGS.campus}")` } as CSSProperties}
      />
      <div
        aria-hidden
        className="absolute hero-glider -z-10 hidden md:block"
        style={{ "--art": `url("${HOME_DRAWINGS.glider}")` } as CSSProperties}
      />
      {/* The halo is on a wrapper: a filter on the masked element itself is masked away */}
      <div aria-hidden className="absolute inset-0 -z-10 hidden art-halo md:block">
        <div
          className="absolute hero-astronomy"
          style={{ "--art": `url("${HOME_DRAWINGS.astronomy}")` } as CSSProperties}
        />
      </div>

      <div className="flex min-h-hero-body flex-col px-edge pt-5 pb-4 md:pt-section md:pb-6">
        {/*===== Name and Actions =====*/}
        <div className="max-w-215">
          {/* The year's slogan, named at each Nowruz: an admin changes it on the page. A gold dash, like a section's
              kicker. */}
          {(content.hero.slogan || editing) && (
            <p className="mb-1.5 flex items-center gap-2.5 text-kicker text-highlight text-shadow-photo before:block before:h-1 before:w-4.5 before:rounded-xs before:bg-highlight">
              <Editable target={at("hero.slogan")} value={content.hero.slogan} />
            </p>
          )}
          <h1 id="home-hero" className="mb-2 text-display text-balance text-on-band text-shadow-photo">
            <NameWithAccent />
          </h1>
          {/* On wide screens one line as wide as the name, its subtitle, rather than a short, ragged pair; on phones,
              where it can't fit, a sentence per line, so a wrap never strands a word. */}
          <p className="text-start text-lede text-balance text-on-band text-shadow-photo">
            <span className="block md:inline">
              <Editable target={at("hero.ledeFirst")} value={content.hero.ledeFirst} />
            </span>{" "}
            {(content.hero.ledeSecond || editing) && (
              <span className="block md:inline">
                <Editable target={at("hero.ledeSecond")} value={content.hero.ledeSecond} />
              </span>
            )}
          </p>
          {/* Rendered twice, once per place; `hidden` keeps the other copy out of the page and the accessibility tree. */}
          <div className="mt-6 hidden md:block">
            <HeroActions />
          </div>
        </div>

        {/*===== Foot of the Photo =====*/}
        {/* On phones the top margin keeps the building in view between the name and the foot, which grows upward. */}
        <div className="mt-auto pt-16 md:pt-0">
          <div className="mb-3 md:hidden">
            <HeroActions compact />
          </div>

          {/* On wide screens the carousel stands over the milestone row's end, taking no height of its own, so the systems
              rail stays on the first screen; on phones it's a row of the foot. */}
          {slides.length > 0 && (
            <div className="md:relative md:h-0">
              <div className="md:absolute md:end-0 md:bottom-3">
                <HeroCarousel slides={slides} />
              </div>
            </div>
          )}

          {/*------ Next Milestone ------*/}
          {/* On phones one glass card: the label row closes with the link to the calendar, and the milestone runs under
              it at full width (the inner card's box is `contents` there, so its children join the row). On wide
              screens the milestone and the link are two cards of the rail's glass, at either end, with the campus
              between them. */}
          <div
            className={cn(
              "mt-3 flex flex-wrap items-center gap-x-3 md:mt-6 md:flex-nowrap md:items-stretch md:gap-x-4",
              phoneGlassCardClasses,
            )}
          >
            <div className={cn("contents", glassCardClasses, "md:flex md:min-w-0 md:items-center md:gap-x-4 md:py-3")}>
              <CalendarIcon aria-hidden className="size-4.5 shrink-0 text-highlight md:size-5" />
              <span className="text-caption font-bold text-highlight">{m.home_hero_notice()}</span>
              <p className="order-1 min-w-0 basis-full text-start md:order-none md:basis-auto">
                {next ? (
                  <>
                    <strong className="font-extrabold">{next.label}</strong>
                    {next.cohort && <span className="text-body-sm text-on-band-muted"> ({next.cohort})</span>}
                    {/* One unit, so a narrow card wraps it whole onto the next line rather than splitting the dates; a
                        space rather than a margin parts it from the title, so it starts flush when it wraps. */}{" "}
                    <span className="inline-block text-body-sm text-on-band-muted md:ms-2">{eventTiming(next)}</span>
                  </>
                ) : (
                  <strong className="font-extrabold">
                    {term ? m.home_hero_calendar_fallback({ term }) : m.home_hero_calendar_none()}
                  </strong>
                )}
              </p>
            </div>
            <a
              href="#home-calendar"
              className={cn(
                "ms-auto inline-flex min-h-10 shrink-0 items-center gap-1.5 text-body-sm font-semibold underline-offset-4 hover:underline md:gap-2",
                glassCardClasses,
                "md:transition-colors md:duration-200 md:hover:bg-band-deep/65 md:hover:no-underline md:motion-reduce:transition-none",
              )}
            >
              {m.home_hero_view_calendar()}
              <ArrowLeftIcon aria-hidden className={cn(textLinkArrowClasses, "size-4.5 text-highlight")} />
            </a>
          </div>

          <div className="mt-3 md:mt-6">{children}</div>
        </div>
      </div>
    </section>
  );
}
