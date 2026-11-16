import { defineStyles, joinStyles } from "../styles";

/*===== Group =====*/

const twGroupStyles = defineStyles({
  layout: "flex h-full w-full aria-[orientation=vertical]:flex-col",
});

/*===== Handle =====*/
// `aria-orientation` is the separator's own: horizontal when it divides panels stacked in a column.

const twHandleStyles = defineStyles({
  layout: "relative flex items-center justify-center",
  geometry: "w-px aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full",
  appearance: "bg-border ring-offset-background",
  // A wider strip to grab than the line that shows.
  interaction:
    "after:absolute after:inset-y-0 after:start-1/2 after:w-1 after:-translate-x-1/2 aria-[orientation=horizontal]:after:start-0 aria-[orientation=horizontal]:after:h-1 aria-[orientation=horizontal]:after:w-full aria-[orientation=horizontal]:after:translate-x-0 aria-[orientation=horizontal]:after:-translate-y-1/2 rtl:after:translate-x-1/2 rtl:aria-[orientation=horizontal]:after:-translate-x-0",
  focus: "focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden",
  state: "[&[aria-orientation=horizontal]>div]:rotate-90",
});

const twGripStyles = defineStyles({
  layout: "z-10 flex shrink-0",
  geometry: "h-6 w-1 rounded-none",
  appearance: "bg-border",
});

export const resizableGroupClasses = joinStyles(twGroupStyles);
export const resizableHandleClasses = joinStyles(twHandleStyles);
export const resizableGripClasses = joinStyles(twGripStyles);
