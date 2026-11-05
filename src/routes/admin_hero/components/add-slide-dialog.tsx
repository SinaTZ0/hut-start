import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CheckIcon, PlusIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "#/components/primitive/button/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/primitive/dialog/dialog";
import { SearchField } from "#/components/shared/search-field/search-field";
import { formatDate, isoToDate } from "#/lib/locale";
import { KIND_LABELS } from "#/lib/university/feed";
import { cn } from "#/lib/utils";
import { client, orpc } from "#/orpc/client";
import type { HeroCandidate } from "#/orpc/hero-slide/contract";
import { m } from "#/paraglide/messages";
import { useHeroChange } from "../hooks/use-hero-change";
import { SlidePhoto } from "./slide-photo";

/*===== Add Slide Dialog =====*/

/** Adds a slide: find a live article, open it, click the photo the slide should show. */
export function AddSlideDialog({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="edit" disabled={disabled} />}>
        <PlusIcon data-icon="inline-start" />
        {m.hero_admin_add()}
      </DialogTrigger>
      <DialogContent size="wide">
        <DialogHeader>
          <DialogTitle>{m.hero_admin_add()}</DialogTitle>
          <DialogDescription>{m.hero_admin_dialog_description()}</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so each opening starts a fresh search. */}
        {open && <Picker onAdded={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

/*===== Picker =====*/

/** What's typed, once typing has paused: one search per pause rather than per key. */
function useSettled(value: string, delayMs = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}

const DAY_FORMAT = { day: "numeric", month: "long", year: "numeric" } as const;

function Picker({ onAdded }: { onAdded: () => void }) {
  const [query, setQuery] = useState("");
  const q = useSettled(query.trim());
  // In the browser only: the dialog opens after the page has loaded, and the newest articles show before any typing.
  const search = useQuery({
    ...orpc.heroSlide.search.queryOptions({ input: { q } }),
    placeholderData: keepPreviousData,
  });
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <>
      <SearchField
        label={m.hero_admin_search_label()}
        placeholder={m.hero_admin_search_placeholder()}
        value={query}
        onValueChange={setQuery}
        className="max-w-none"
      />

      <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2" aria-busy={search.isFetching}>
        {search.data?.length === 0 && (
          <p className="py-8 text-center text-muted-foreground">{m.hero_admin_search_empty()}</p>
        )}
        <ul className="grid gap-2">
          {search.data?.map((candidate) => (
            <Candidate
              key={candidate.articleId}
              candidate={candidate}
              open={openId === candidate.articleId}
              onToggle={() => setOpenId(openId === candidate.articleId ? null : candidate.articleId)}
              onAdded={onAdded}
            />
          ))}
        </ul>
      </div>
    </>
  );
}

/*===== Candidate =====*/

/** One article: its title, and once opened its photos, each of which makes the slide. */
function Candidate({
  candidate,
  open,
  onToggle,
  onAdded,
}: {
  candidate: HeroCandidate;
  open: boolean;
  onToggle: () => void;
  onAdded: () => void;
}) {
  const add = useHeroChange({ onDone: onAdded });
  const { articleId, title, kind, publishedOn, photos, chosen } = candidate;
  const kicker = publishedOn
    ? `${KIND_LABELS[kind].one()} · ${formatDate(isoToDate(publishedOn), DAY_FORMAT)}`
    : KIND_LABELS[kind].one();

  return (
    <li className={cn("rounded-lg border", open && "border-edit-edge bg-edit-surface")}>
      <button
        type="button"
        aria-expanded={open}
        disabled={chosen}
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center gap-3 p-2 text-start disabled:cursor-default disabled:opacity-60"
      >
        <SlidePhoto src={photos[0]?.url ?? ""} className="w-24" />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="text-caption text-muted-foreground">{kicker}</span>
          <span dir="auto" className="line-clamp-2 font-bold text-heading">
            {title}
          </span>
        </span>
        {chosen && (
          <span className="inline-flex shrink-0 items-center gap-1 text-caption text-muted-foreground">
            <CheckIcon aria-hidden className="size-3.5" />
            {m.hero_admin_chosen()}
          </span>
        )}
      </button>

      {open && (
        <div className="grid gap-2 px-2 pb-3">
          <span className="text-caption font-bold text-heading">{m.hero_admin_pick_photo()}</span>
          <div className="grid grid-cols-3 gap-2">
            {photos.map((photo, index) => (
              <button
                key={photo.value}
                type="button"
                aria-label={m.hero_admin_photo_label({ index: index + 1 })}
                disabled={add.isPending}
                onClick={() =>
                  add.mutate({
                    send: () => client.heroSlide.add({ articleId, photo: photo.value }),
                    done: m.hero_admin_added(),
                  })
                }
                className="cursor-pointer rounded-sm outline-offset-2 hover:outline-2 hover:outline-edit-edge focus-visible:outline-2 focus-visible:outline-edit-edge disabled:cursor-wait"
              >
                <SlidePhoto src={photo.url} className="w-full" />
              </button>
            ))}
          </div>
        </div>
      )}
    </li>
  );
}
