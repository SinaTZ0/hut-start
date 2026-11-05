import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon, EyeOffIcon, Trash2Icon } from "lucide-react";

import { Badge } from "#/components/primitive/badge/badge";
import { Button } from "#/components/primitive/button/button";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { formatDate, isoToDate } from "#/lib/locale";
import { pageMeta } from "#/lib/seo";
import { KIND_LABELS } from "#/lib/university/feed";
import { client, orpc } from "#/orpc/client";
import type { HeroMenu, HeroSlide } from "#/orpc/hero-slide/contract";
import { m } from "#/paraglide/messages";
import { AddSlideDialog } from "./components/add-slide-dialog";
import { SlidePhoto } from "./components/slide-photo";
import { useHeroChange } from "./hooks/use-hero-change";

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/hero")({
  loader: ({ context }) => context.queryClient.ensureQueryData(orpc.heroSlide.list.queryOptions()),
  head: (args) => pageMeta({ args, title: m.hero_admin_title(), index: false }),
  component: HeroPage,
});

/*===== Page =====*/

/**
 * The hero's carousel (the editor plan's "The Hero's Carousel"): the chosen slides in order, to move or remove, and a way
 * to add one. The old site's slides follow, as they follow in the carousel, filling the places the choices leave.
 */
function HeroPage() {
  const { data: menu } = useSuspenseQuery(orpc.heroSlide.list.queryOptions());
  const full = menu.slides.length >= menu.max;

  return (
    <div className="mx-auto grid max-w-site gap-6 px-gutter py-8">
      <Link to="/admin/articles" className={buttonVariants({ variant: "ghost", size: "sm", className: "w-fit" })}>
        <ArrowRightIcon data-icon="inline-start" className="ltr:rotate-180" />
        {m.article_admin_title()}
      </Link>

      <div className="flex items-start justify-between gap-6">
        <div className="grid max-w-160 gap-1.5">
          <h1 className="text-h2 text-heading">{m.hero_admin_title()}</h1>
          <p className="text-muted-foreground">{m.hero_admin_lead()}</p>
        </div>
        <div className="grid shrink-0 justify-items-end gap-1.5">
          <AddSlideDialog disabled={full} />
          <span className="text-caption text-muted-foreground tabular-nums">
            {full ? m.hero_admin_full() : m.hero_admin_count({ count: menu.slides.length, max: menu.max })}
          </span>
        </div>
      </div>

      {menu.slides.length === 0 ? (
        <NoSlides />
      ) : (
        <ol className="grid gap-2.5">
          {menu.slides.map((slide, index) => (
            <SlideRow key={slide.id} slide={slide} first={index === 0} last={index === menu.slides.length - 1} />
          ))}
        </ol>
      )}

      {menu.posters.length > 0 && (
        <section aria-labelledby="hero-posters" className="grid gap-2.5">
          <div className="grid gap-0.5">
            <h2 id="hero-posters" className="text-h4 text-heading">
              {m.hero_admin_posters()}
            </h2>
            <p className="text-body-sm text-muted-foreground">{m.hero_admin_posters_note()}</p>
          </div>
          <ol className="grid gap-2.5">
            {menu.posters.map((poster) => (
              <PosterRow key={poster.id} poster={poster} />
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

/*===== Rows =====*/

const DAY_FORMAT = { day: "numeric", month: "long", year: "numeric" } as const;

/** «خبر · ۱۵ مهر ۱۴۰۵» */
function kicker({ kind, publishedOn }: { kind: HeroSlide["kind"]; publishedOn: string | null }): string {
  const label = KIND_LABELS[kind].one();
  return publishedOn ? `${label} · ${formatDate(isoToDate(publishedOn), DAY_FORMAT)}` : label;
}

const rowClasses = "flex items-center gap-4 rounded-lg border bg-card p-2.5 pe-4";

function SlideRow({ slide, first, last }: { slide: HeroSlide; first: boolean; last: boolean }) {
  const change = useHeroChange();
  const move = (direction: "up" | "down") =>
    change.mutate({ send: () => client.heroSlide.move({ id: slide.id, direction }) });

  return (
    <li className={rowClasses}>
      <SlidePhoto src={slide.photoUrl} className="w-40" />
      <div className="grid min-w-0 flex-1 gap-1">
        <span className="text-caption text-muted-foreground">{kicker(slide)}</span>
        <a
          href={slide.url}
          target="_blank"
          rel="noreferrer"
          dir="auto"
          className="truncate font-bold text-heading hover:underline"
        >
          {slide.title}
        </a>
        {!slide.shown && (
          <Badge variant="warning" className="w-fit">
            <EyeOffIcon data-icon="inline-start" />
            {m.hero_admin_not_shown()}
          </Badge>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          variant="edit-outline"
          size="icon-sm"
          aria-label={m.hero_admin_move_up()}
          disabled={first || change.isPending}
          onClick={() => move("up")}
        >
          <ArrowUpIcon />
        </Button>
        <Button
          variant="edit-outline"
          size="icon-sm"
          aria-label={m.hero_admin_move_down()}
          disabled={last || change.isPending}
          onClick={() => move("down")}
        >
          <ArrowDownIcon />
        </Button>
        <Button
          variant="edit-quiet"
          size="sm"
          disabled={change.isPending}
          onClick={() =>
            change.mutate({ send: () => client.heroSlide.remove({ id: slide.id }), done: m.hero_admin_removed() })
          }
        >
          <Trash2Icon data-icon="inline-start" />
          {m.hero_admin_remove()}
        </Button>
      </div>
    </li>
  );
}

/** One of the old site's slides: added by itself, in the old slider's order, with nothing to change. */
function PosterRow({ poster }: { poster: HeroMenu["posters"][number] }) {
  return (
    <li className={`${rowClasses} border-dashed bg-transparent`}>
      <SlidePhoto src={poster.imageUrl ?? ""} className="w-40" />
      <div className="grid min-w-0 flex-1 gap-1">
        <a
          href={poster.url}
          target="_blank"
          rel="noreferrer"
          dir="auto"
          className="truncate font-bold text-heading hover:underline"
        >
          {poster.title}
        </a>
        {!poster.shown && (
          <Badge variant="default" className="w-fit">
            <EyeOffIcon data-icon="inline-start" />
            {m.hero_admin_poster_no_room()}
          </Badge>
        )}
      </div>
    </li>
  );
}

function NoSlides() {
  return (
    <div className="grid justify-items-center gap-1 rounded-lg border border-dashed border-edit-edge p-12 text-center">
      <h2 className="text-h4 text-heading">{m.hero_admin_empty_title()}</h2>
      <p className="text-muted-foreground">{m.hero_admin_empty_body()}</p>
    </div>
  );
}
