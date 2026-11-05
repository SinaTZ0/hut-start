import { cn } from "#/lib/utils";

/*===== Slide Photo =====*/

/**
 * A photo in the hero's own 2:1 frame, whole, so the admin sees what the card will. Mirrored photos are hotlinked from
 * the old site; no referrer, so its server never sees where they're shown.
 */
export function SlidePhoto({ src, className }: { src: string; className?: string }) {
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      className={cn("aspect-2/1 shrink-0 rounded-sm bg-muted object-contain", className)}
    />
  );
}
