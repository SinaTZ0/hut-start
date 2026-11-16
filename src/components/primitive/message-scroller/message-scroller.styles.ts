import { defineStyles, joinStyles } from "../styles";

/*===== Scroller Styles =====*/

const twScrollerStyles = defineStyles({
  layout: "group/message-scroller relative flex size-full min-h-0 flex-col overflow-hidden",
});

// While the provider moves the view (`data-autoscrolling`) the scrollbar fades out, so it doesn't flicker; until the
// first position is applied (`data-pending-scroll`) the viewport stays hidden instead of showing the top, then jumping.
const twViewportStyles = defineStyles({
  layout: "size-full min-h-0 min-w-0 overflow-y-auto overscroll-contain contain-content",
  appearance: "scroll-fade-b scrollbar-thin scrollbar-gutter-stable",
  state:
    "data-autoscrolling:scrollbar-thumb-transparent data-autoscrolling:scrollbar-track-transparent data-pending-scroll:invisible",
  focus:
    "outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
});

const twContentStyles = defineStyles({
  layout: "flex h-max min-h-full flex-col gap-6",
  geometry: "p-4",
});

// `content-visibility: auto` lets the browser skip painting rows far off screen; the intrinsic size keeps the
// scrollbar steady while they are skipped.
const twItemStyles = defineStyles({
  layout: "min-w-0 shrink-0 [contain-intrinsic-size:auto_10rem] [content-visibility:auto]",
});

/*===== Button Styles =====*/

// Floats over the transcript's edge and slides in when there is somewhere to scroll (`data-active`).
const twButtonStyles = defineStyles({
  layout: "absolute inset-s-1/2 -translate-x-1/2 rtl:translate-x-1/2",
  geometry: "data-[direction=end]:bottom-4 data-[direction=start]:top-4",
  appearance: "border-border bg-background text-foreground shadow-sm",
  interaction: "transition-[translate,scale,opacity] duration-200",
  hover: "hover:bg-accent",
  state:
    "data-[active=false]:pointer-events-none data-[active=false]:scale-95 data-[active=false]:opacity-0 data-[active=false]:duration-400 data-[active=false]:ease-[cubic-bezier(0.7,0,0.84,0)] data-[active=true]:translate-y-0 data-[active=true]:scale-100 data-[active=true]:opacity-100 data-[active=true]:ease-[cubic-bezier(0.23,1,0.32,1)] data-[direction=end]:data-[active=false]:translate-y-full data-[direction=start]:data-[active=false]:-translate-y-full",
  icon: "data-[direction=start]:[&_svg]:rotate-180",
  motion: "motion-reduce:transition-none",
});

/*===== Class Composition =====*/

const messageScrollerClasses = joinStyles(twScrollerStyles);
const messageScrollerViewportClasses = joinStyles(twViewportStyles);
const messageScrollerContentClasses = joinStyles(twContentStyles);
const messageScrollerItemClasses = joinStyles(twItemStyles);
const messageScrollerButtonClasses = joinStyles(twButtonStyles);

export {
  messageScrollerClasses,
  messageScrollerViewportClasses,
  messageScrollerContentClasses,
  messageScrollerItemClasses,
  messageScrollerButtonClasses,
};
