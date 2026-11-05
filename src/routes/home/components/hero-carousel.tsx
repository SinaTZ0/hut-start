import { useCallback, useSyncExternalStore } from "react";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  useCarousel,
  type CarouselApi,
} from "#/components/primitive/carousel/carousel";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { cn } from "#/lib/utils";
import type { FeedItem } from "#/orpc/home-feed/contract";
import { m } from "#/paraglide/messages";

/*===== Hero Carousel =====*/

/**
 * The articles the admin chose for the hero (`/admin/hero`), then the old site's occasion poster, as one card of the
 * rail's glass at the photo's end side, 320px wide, so the hero keeps its balance and its height. Each slide is a photo
 * shown whole and its title, linking to the article. Phones keep a row, the photo beside the title, and swipe. Dots, and
 * from `md` the arrows, sit in the card's foot. Nothing turns by itself: slides move only by hand (the editor plan's hero
 * table, settled by the hero carousel study).
 */
export function HeroCarousel({ slides }: { slides: FeedItem[] }) {
  const several = slides.length > 1;

  return (
    <Carousel variant="glass" opts={{ loop: true }} aria-label={m.home_hero_slides()} className="md:ms-auto md:w-80">
      <CarouselContent>
        {slides.map((slide, index) => (
          <CarouselItem key={slide.id}>
            <SiteLink
              href={slide.url}
              className="group/slide flex items-center gap-3 md:flex-col md:items-stretch md:gap-0"
            >
              {slide.imageUrl && (
                <WholePhoto
                  src={slide.imageUrl}
                  lazy={index > 0}
                  className="aspect-2/1 w-28 shrink-0 rounded-sm md:w-full"
                />
              )}
              {/* Mirrored titles are Persian on the English page too, so each reads in its own direction. */}
              <span
                dir="auto"
                className={cn(
                  "line-clamp-2 min-w-0 text-body-sm font-semibold text-balance underline-offset-4 group-hover/slide:underline md:px-2 md:pt-2.5",
                  !several && "md:pb-1.5",
                )}
              >
                {slide.title}
              </span>
            </SiteLink>
          </CarouselItem>
        ))}
      </CarouselContent>
      {several && <CarouselFoot count={slides.length} />}
    </Carousel>
  );
}

/*===== Whole Photo =====*/

/**
 * A photo shown whole in the slide's 2:1 frame, the media team's banners' own shape: their posters carry text to the
 * edges, so nothing is cropped. A 4:3 or 3:2 photo leaves bands, which a blurred, dimmed copy of itself fills. Mirrored
 * photos are hotlinked from the old site; no referrer, so its server never sees where they're shown.
 */
function WholePhoto({ src, lazy, className }: { src: string; lazy: boolean; className?: string }) {
  const loading = lazy ? "lazy" : undefined;
  return (
    <div className={cn("relative isolate overflow-hidden bg-band-deep", className)}>
      <img
        src={src}
        alt=""
        aria-hidden
        loading={loading}
        referrerPolicy="no-referrer"
        className="absolute inset-0 -z-10 size-full scale-125 object-cover opacity-55 blur-lg"
      />
      <img src={src} alt="" loading={loading} referrerPolicy="no-referrer" className="size-full object-contain" />
    </div>
  );
}

/*===== Foot =====*/

/** The slide in view, read from Embla as it moves; the first before hydration. */
function useSelectedSlide(api: CarouselApi | undefined): number {
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!api) return () => {};
      api.on("select", notify).on("reInit", notify);
      return () => {
        api.off("select", notify).off("reInit", notify);
      };
    },
    [api],
  );
  return useSyncExternalStore(
    subscribe,
    () => api?.selectedScrollSnap() ?? 0,
    () => 0,
  );
}

/**
 * One dot per slide, the current one a gold bar, then the arrows from `md`; phones swipe. Each dot is a 24px-tall target
 * around its small mark.
 */
function CarouselFoot({ count }: { count: number }) {
  const { api } = useCarousel();
  const selected = useSelectedSlide(api);

  return (
    <div className="flex items-center gap-2 pt-1 md:ps-1">
      <div className="flex items-center">
        {Array.from({ length: count }, (_, index) => (
          <button
            key={index}
            type="button"
            aria-label={m.home_hero_go_to_slide({ index: index + 1 })}
            aria-current={index === selected ? "true" : undefined}
            onClick={() => api?.scrollTo(index)}
            className="group/dot grid h-6 cursor-pointer place-items-center px-0.75"
          >
            <span
              className={cn(
                "block h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none",
                index === selected ? "w-5 bg-highlight" : "w-1.5 bg-band-control group-hover/dot:bg-on-band",
              )}
            />
          </button>
        ))}
      </div>
      <div className="ms-auto hidden gap-1.5 md:flex">
        <CarouselPrevious variant="tool-glass" size="icon-xs" className="static my-0" />
        <CarouselNext variant="tool-glass" size="icon-xs" className="static my-0" />
      </div>
    </div>
  );
}
