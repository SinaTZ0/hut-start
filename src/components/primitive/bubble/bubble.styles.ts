import { cva } from "class-variance-authority";

import { composeStyles, defineStyles, joinStyles } from "../styles";

/*===== Bubble Styles =====*/

const twGroupStyles = defineStyles({
  layout: "flex min-w-0 flex-col gap-2",
});

// The bubble is the frame; `BubbleContent` carries the colours, so a variant styles its content child.
const twBubbleStyles = defineStyles({
  layout:
    "group/bubble relative flex w-fit max-w-[80%] min-w-0 flex-col gap-1 group-data-[align=end]/message:self-end data-[align=end]:self-end data-[variant=ghost]:max-w-full",
});

// A content that is a button or a link (a suggestion, a quoted message) gets a hover tint one step off its fill.
const twBubbleVariant = defineStyles({
  default: {
    appearance: "*:data-[slot=bubble-content]:bg-primary *:data-[slot=bubble-content]:text-primary-foreground",
    hover: "[&>[data-slot=bubble-content]:is(button,a):hover]:bg-primary-hover",
  },
  secondary: {
    appearance: "*:data-[slot=bubble-content]:bg-secondary *:data-[slot=bubble-content]:text-secondary-foreground",
    hover: "[&>[data-slot=bubble-content]:is(button,a):hover]:bg-accent",
  },
  muted: {
    appearance: "*:data-[slot=bubble-content]:bg-muted",
    hover: "[&>[data-slot=bubble-content]:is(button,a):hover]:bg-accent",
  },
  tinted: {
    appearance:
      "*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)] *:data-[slot=bubble-content]:text-foreground dark:*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.3_calc(c*0.4)_h)]",
    hover:
      "[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.88_calc(c*0.5)_h)] dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.35_calc(c*0.5)_h)]",
  },
  outline: {
    appearance: "*:data-[slot=bubble-content]:border-border *:data-[slot=bubble-content]:bg-background",
    hover: "[&>[data-slot=bubble-content]:is(button,a):hover]:bg-accent",
  },
  ghost: {
    geometry: "*:data-[slot=bubble-content]:rounded-none *:data-[slot=bubble-content]:p-0",
    appearance: "*:data-[slot=bubble-content]:bg-transparent",
    hover: "[&>[data-slot=bubble-content]:is(button,a):hover]:bg-accent",
  },
  destructive: {
    appearance: "*:data-[slot=bubble-content]:bg-destructive-surface *:data-[slot=bubble-content]:text-destructive",
    hover: "[&>[data-slot=bubble-content]:is(button,a):hover]:border-destructive",
  },
});

/*===== Content Styles =====*/

const twContentStyles = defineStyles({
  layout: "w-fit max-w-full min-w-0 overflow-hidden group-data-[align=end]/bubble:self-end",
  geometry: "rounded-lg border-[1.5px] px-4 py-2.5",
  typography: "text-body wrap-break-word whitespace-pre-wrap [button]:text-start",
  appearance: "border-transparent",
  interaction: "[button,a]:transition-colors [button,a]:duration-150 [button,a]:outline-none",
  focus:
    "[button,a]:focus-visible:outline-2 [button,a]:focus-visible:outline-offset-2 [button,a]:focus-visible:outline-ring [button,a]:focus-visible:outline-solid",
  motion: "motion-reduce:transition-none",
});

/*===== Reactions Styles =====*/

// Ringed in the card colour, so the badge reads as cut out of the bubble it overlaps.
const twReactionsStyles = defineStyles({
  layout: "absolute z-10 flex w-fit shrink-0 items-center justify-center gap-1",
  geometry: "rounded-full px-2 py-0.5 ring-3 has-[button]:p-0",
  typography: "text-body-sm",
  appearance: "bg-muted ring-card",
});

const twReactionsSide = defineStyles({
  top: { geometry: "top-0 -translate-y-3/4" },
  bottom: { geometry: "bottom-0 translate-y-3/4" },
});

const twReactionsAlign = defineStyles({
  start: { geometry: "start-3" },
  end: { geometry: "end-3" },
});

/*===== Class Composition =====*/

const bubbleVariants = cva(joinStyles(twBubbleStyles), {
  variants: { variant: composeStyles(twBubbleVariant) },
  defaultVariants: { variant: "default" },
});

const bubbleReactionsVariants = cva(joinStyles(twReactionsStyles), {
  variants: { side: composeStyles(twReactionsSide), align: composeStyles(twReactionsAlign) },
  defaultVariants: { side: "bottom", align: "end" },
});

const bubbleGroupClasses = joinStyles(twGroupStyles);
const bubbleContentClasses = joinStyles(twContentStyles);

export { bubbleGroupClasses, bubbleVariants, bubbleReactionsVariants, bubbleContentClasses, twBubbleVariant };
