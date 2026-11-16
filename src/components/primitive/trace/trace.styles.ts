import { defineStyles, joinStyles } from "../styles";

/*===== Trace Styles =====*/

// A trace row can be a bare line or a line wrapped in a link or button; the wrapper gets the row's shape and focus.
const twTraceStyles = defineStyles({
  layout: "flex w-full min-w-0 flex-col gap-2",
  layoutWrapped:
    "*:has-[>[data-slot=trace-line]]:flex *:has-[>[data-slot=trace-line]]:w-fit *:has-[>[data-slot=trace-line]]:max-w-full *:has-[>[data-slot=trace-line]]:min-w-0",
  geometryWrapped: "*:has-[>[data-slot=trace-line]]:rounded-xs",
  typographyWrapped: "*:has-[>[data-slot=trace-line]]:text-start",
  focusWrapped:
    "*:has-[>[data-slot=trace-line]]:outline-none *:has-[>[data-slot=trace-line]]:focus-visible:outline-2 *:has-[>[data-slot=trace-line]]:focus-visible:outline-offset-2 *:has-[>[data-slot=trace-line]]:focus-visible:outline-ring *:has-[>[data-slot=trace-line]]:focus-visible:outline-solid",
});

/*===== Line Styles =====*/

// `status`: `running` shimmers the title, `error` turns the line red, `pending` dims a step that hasn't started.
const twLineStyles = defineStyles({
  layout: "flex w-fit max-w-full min-w-0 items-center gap-2",
  typography: "text-body-sm",
  appearance: "text-muted-foreground",
  interaction: "transition-colors duration-150 in-[a,button]:cursor-pointer",
  hover: "in-[a:hover,button:hover]:text-foreground",
  state:
    "data-[status=error]:text-destructive data-[status=error]:in-[a:hover,button:hover]:text-destructive data-[status=pending]:opacity-60 data-[status=running]:*:data-[slot=trace-title]:shimmer",
  motion: "motion-reduce:transition-none",
});

/*===== Icon, Title and Description Styles =====*/

const twIconStyles = defineStyles({
  layout: "flex shrink-0 items-center justify-center",
  // An icon after the title (the expand chevron) sits closer to it than the line's gap.
  geometry: "size-4 [[data-slot=trace-title]~&]:-ms-1",
  icon: "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
});

const twTitleStyles = defineStyles({
  layout: "min-w-0 truncate",
  motion: "motion-reduce:shimmer-none",
});

const twDescriptionStyles = defineStyles({
  layout: "shrink-0",
  typography: "tabular-nums",
  appearance: "text-muted-foreground/70",
});

/*===== Collapsible Styles =====*/

const twCollapsibleStyles = defineStyles({
  layout: "flex w-full min-w-0 flex-col",
});

const twCollapsibleTriggerStyles = defineStyles({
  layout: "group/trace-collapsible-trigger flex w-fit max-w-full min-w-0 items-center gap-1",
  geometry: "rounded-xs",
  typography: "text-start",
  appearance: "text-muted-foreground has-data-[status=error]:text-destructive",
  interaction: "cursor-pointer transition-colors duration-150 outline-none",
  hover: "hover:text-foreground",
  focus:
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
  motion: "motion-reduce:transition-none",
});

const twChevronStyles = defineStyles({
  interaction: "transition-transform duration-150",
  // Logical: the chevron points along the reading direction when closed, down when open. The open state is repeated
  // under `rtl:`, which would otherwise win over it and keep the chevron pointing left.
  state:
    "group-aria-expanded/trace-collapsible-trigger:rotate-90 rtl:rotate-180 rtl:group-aria-expanded/trace-collapsible-trigger:rotate-90",
  motion: "motion-reduce:transition-none",
});

// Base UI measures the panel into `--collapsible-panel-height`; the starting/ending styles animate it open and shut.
const twCollapsibleContentStyles = defineStyles({
  layout: "min-w-0 overflow-hidden",
  geometry: "h-(--collapsible-panel-height)",
  interaction: "transition-[height] duration-200",
  state: "data-ending-style:h-0 data-starting-style:h-0",
  motion: "motion-reduce:transition-none",
});

// Indented under the line's icon, with a rule that lines up with the icon's centre.
const twCollapsibleContentInnerStyles = defineStyles({
  layout: "min-w-0",
  geometry: "ms-[calc(--spacing(2)-1px)] mt-3 mb-1 border-s ps-4 pe-1",
  typography: "text-body-sm wrap-break-word",
  appearance: "text-muted-foreground",
});

/*===== Class Composition =====*/

const traceClasses = joinStyles(twTraceStyles);
const traceLineClasses = joinStyles(twLineStyles);
const traceIconClasses = joinStyles(twIconStyles);
const traceTitleClasses = joinStyles(twTitleStyles);
const traceDescriptionClasses = joinStyles(twDescriptionStyles);
const traceCollapsibleClasses = joinStyles(twCollapsibleStyles);
const traceCollapsibleTriggerClasses = joinStyles(twCollapsibleTriggerStyles);
const traceChevronClasses = joinStyles(twChevronStyles);
const traceCollapsibleContentClasses = joinStyles(twCollapsibleContentStyles);
const traceCollapsibleContentInnerClasses = joinStyles(twCollapsibleContentInnerStyles);

export {
  traceClasses,
  traceLineClasses,
  traceIconClasses,
  traceTitleClasses,
  traceDescriptionClasses,
  traceCollapsibleClasses,
  traceCollapsibleTriggerClasses,
  traceChevronClasses,
  traceCollapsibleContentClasses,
  traceCollapsibleContentInnerClasses,
};
