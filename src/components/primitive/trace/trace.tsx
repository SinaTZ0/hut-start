import { ChevronRightIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "#/components/primitive/collapsible/collapsible";
import { cn } from "#/lib/utils";

import {
  traceChevronClasses,
  traceClasses,
  traceCollapsibleClasses,
  traceCollapsibleContentClasses,
  traceCollapsibleContentInnerClasses,
  traceCollapsibleTriggerClasses,
  traceDescriptionClasses,
  traceIconClasses,
  traceLineClasses,
  traceTitleClasses,
} from "./trace.styles";

/*===== Trace =====*/

/** A column of steps an agent took: each a `TraceLine`, or a `TraceCollapsible` that opens to show detail. */
function Trace({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="trace" {...props} className={cn(traceClasses, className)} />;
}

/*===== Line =====*/

export type TraceLineProps = ComponentProps<"span"> & {
  status?: "running" | "error" | "pending";
};

/** One step: an icon and a title, optionally a description. */
function TraceLine({ className, status, ...props }: TraceLineProps) {
  return <span data-slot="trace-line" data-status={status} {...props} className={cn(traceLineClasses, className)} />;
}

/** The step's icon. Hidden from screen readers: the title says what happened. */
function TraceIcon({ className, ...props }: ComponentProps<"span">) {
  return <span data-slot="trace-icon" aria-hidden="true" {...props} className={cn(traceIconClasses, className)} />;
}

function TraceTitle({ className, ...props }: ComponentProps<"span">) {
  return <span data-slot="trace-title" {...props} className={cn(traceTitleClasses, className)} />;
}

function TraceDescription({ className, ...props }: ComponentProps<"span">) {
  return <span data-slot="trace-description" {...props} className={cn(traceDescriptionClasses, className)} />;
}

/*===== Collapsible =====*/

type CollapsibleProps = ComponentProps<typeof Collapsible>;

/** A step with detail. Controlled (`open` with `onOpenChange`) or not at all: `open` alone would never close. */
function TraceCollapsible({
  className,
  ...props
}: Omit<CollapsibleProps, "open"> &
  ({ open?: undefined } | { open: boolean; onOpenChange: NonNullable<CollapsibleProps["onOpenChange"]> })) {
  return (
    <Collapsible
      data-slot="trace-collapsible"
      {...props}
      className={
        typeof className === "function"
          ? (state) => cn(traceCollapsibleClasses, className(state))
          : cn(traceCollapsibleClasses, className)
      }
    />
  );
}

/** Wraps a `TraceLine` and adds the chevron that turns as it opens. */
function TraceCollapsibleTrigger({ className, children, ...props }: ComponentProps<typeof CollapsibleTrigger>) {
  return (
    <CollapsibleTrigger
      data-slot="trace-collapsible-trigger"
      {...props}
      className={
        typeof className === "function"
          ? (state) => cn(traceCollapsibleTriggerClasses, className(state))
          : cn(traceCollapsibleTriggerClasses, className)
      }
    >
      {children}
      <TraceIcon className={traceChevronClasses}>
        <ChevronRightIcon />
      </TraceIcon>
    </CollapsibleTrigger>
  );
}

/** The detail, indented under the line. `className` styles the inner column, not the animated panel. */
function TraceCollapsibleContent({
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof CollapsibleContent>, "className"> & { className?: string }) {
  return (
    <CollapsibleContent data-slot="trace-collapsible-content" {...props} className={traceCollapsibleContentClasses}>
      <div data-slot="trace-collapsible-content-inner" className={cn(traceCollapsibleContentInnerClasses, className)}>
        {children}
      </div>
    </CollapsibleContent>
  );
}

export {
  Trace,
  TraceLine,
  TraceIcon,
  TraceTitle,
  TraceDescription,
  TraceCollapsible,
  TraceCollapsibleTrigger,
  TraceCollapsibleContent,
};
