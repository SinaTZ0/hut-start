import { composeStyles, defineStyles, joinStyles } from "../styles";

/*===== Popup Styles =====*/

const twPositionerStyles = defineStyles({
  layout: "isolate z-50",
});

// A card-like panel: hairline, `md` radius and `shadow-md`, like the header's search and the mega menus. It never
// grows wider than the space the positioner leaves (`--available-width`).
const twContentStyles = defineStyles({
  layout: "z-50 flex origin-(--transform-origin) flex-col gap-3",
  geometry: "w-72 max-w-(--available-width) rounded-md border p-4",
  typography: "text-body-sm",
  appearance: "border-border bg-popover text-popover-foreground shadow-md",
  focus: "outline-none",
  state:
    "duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-start-2 data-[side=inline-start]:slide-in-from-end-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
  motion: "motion-reduce:animate-none",
});

// `flush`: no padding or gap, for a popup whose rows and bars run to its edges (the studio's page picker).
const twContentVariant = defineStyles({
  default: { geometry: "" },
  flush: { geometry: "gap-0 p-0" },
});

/*===== Compound Part Styles =====*/

const twHeaderStyles = defineStyles({
  layout: "flex flex-col gap-1",
});

const twTitleStyles = defineStyles({
  typography: "text-title",
  appearance: "text-heading",
});

const twDescriptionStyles = defineStyles({
  typography: "text-body-sm",
  appearance: "text-muted-foreground",
});

/*===== Class Composition =====*/

const popoverPositionerClasses = joinStyles(twPositionerStyles);
const popoverContentClasses = joinStyles(twContentStyles);
const popoverContentVariantClasses = composeStyles(twContentVariant);
const popoverHeaderClasses = joinStyles(twHeaderStyles);
const popoverTitleClasses = joinStyles(twTitleStyles);
const popoverDescriptionClasses = joinStyles(twDescriptionStyles);

export {
  popoverPositionerClasses,
  popoverContentClasses,
  popoverContentVariantClasses,
  popoverHeaderClasses,
  popoverTitleClasses,
  popoverDescriptionClasses,
};
