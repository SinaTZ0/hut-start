import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "#/lib/utils";

import { bubbleContentClasses, bubbleGroupClasses, bubbleReactionsVariants, bubbleVariants } from "./bubble.styles";

/*===== Bubble =====*/

function BubbleGroup({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="bubble-group" {...props} className={cn(bubbleGroupClasses, className)} />;
}

export type BubbleProps = ComponentProps<"div"> & VariantProps<typeof bubbleVariants> & { align?: "start" | "end" };

/** A chat bubble's frame. `variant` colours its `BubbleContent`; `align="end"` pushes it to the far side. */
function Bubble({ variant = "default", align = "start", className, ...props }: BubbleProps) {
  return (
    <div
      data-slot="bubble"
      data-variant={variant}
      data-align={align}
      {...props}
      className={cn(bubbleVariants({ variant }), className)}
    />
  );
}

/** The bubble's body. Render it as a button or a link (`render`) to make the whole bubble an action. */
function BubbleContent({ className, render, ...props }: useRender.ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">({ className: cn(bubbleContentClasses, className) }, props),
    render,
    state: { slot: "bubble-content" },
  });
}

/** A small badge pinned to the bubble's edge, such as reactions. */
function BubbleReactions({
  side = "bottom",
  align = "end",
  className,
  ...props
}: ComponentProps<"div"> & { align?: "start" | "end"; side?: "top" | "bottom" }) {
  return (
    <div
      data-slot="bubble-reactions"
      data-align={align}
      data-side={side}
      {...props}
      className={cn(bubbleReactionsVariants({ side, align }), className)}
    />
  );
}

export { BubbleGroup, Bubble, BubbleContent, BubbleReactions };
