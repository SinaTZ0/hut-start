import {
  MessageScroller as MessageScrollerPrimitive,
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerVisibility,
} from "@shadcn/react/message-scroller";
import { ArrowDownIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { Button, type ButtonProps } from "#/components/primitive/button/button";
import { cn } from "#/lib/utils";
import { m } from "#/paraglide/messages";

import {
  messageScrollerButtonClasses,
  messageScrollerClasses,
  messageScrollerContentClasses,
  messageScrollerItemClasses,
  messageScrollerViewportClasses,
} from "./message-scroller.styles";

/*===== Message Scroller =====*/

/**
 * Owns the transcript's scroll state: where it opens, following a streamed reply while the reader is at the end
 * (`autoScroll`), and placing a new turn (`scrollAnchor` items) near the top. Wrap the scroller and anything that
 * uses its hooks.
 */
function MessageScrollerProvider(props: ComponentProps<typeof MessageScrollerPrimitive.Provider>) {
  return <MessageScrollerPrimitive.Provider {...props} />;
}

function MessageScroller({ className, ...props }: ComponentProps<typeof MessageScrollerPrimitive.Root>) {
  return (
    <MessageScrollerPrimitive.Root
      data-slot="message-scroller"
      {...props}
      className={cn(messageScrollerClasses, className)}
    />
  );
}

/** The scroll region: focusable and labelled «Messages» by default, so keyboard users can scroll it. */
function MessageScrollerViewport({ className, ...props }: ComponentProps<typeof MessageScrollerPrimitive.Viewport>) {
  return (
    <MessageScrollerPrimitive.Viewport
      data-slot="message-scroller-viewport"
      aria-label={m.common_messages()}
      {...props}
      className={cn(messageScrollerViewportClasses, className)}
    />
  );
}

/**
 * The rows, as a `log` live region that announces added rows, not each streamed token. Pass `aria-busy` while a
 * reply streams to hold the announcement until it is complete.
 */
function MessageScrollerContent({ className, ...props }: ComponentProps<typeof MessageScrollerPrimitive.Content>) {
  return (
    <MessageScrollerPrimitive.Content
      data-slot="message-scroller-content"
      {...props}
      className={cn(messageScrollerContentClasses, className)}
    />
  );
}

/** One row. Set `scrollAnchor` on the rows that start a turn (the person's messages). */
function MessageScrollerItem({
  className,
  scrollAnchor = false,
  ...props
}: ComponentProps<typeof MessageScrollerPrimitive.Item>) {
  return (
    <MessageScrollerPrimitive.Item
      data-slot="message-scroller-item"
      scrollAnchor={scrollAnchor}
      {...props}
      className={cn(messageScrollerItemClasses, className)}
    />
  );
}

/** Jumps to the end (or start) and resumes following. Hidden, and out of the tab order, when already there. */
function MessageScrollerButton({
  direction = "end",
  className,
  children,
  render,
  variant = "secondary",
  size = "icon-sm",
  ...props
}: ComponentProps<typeof MessageScrollerPrimitive.Button> & Pick<ButtonProps, "variant" | "size">) {
  return (
    <MessageScrollerPrimitive.Button
      data-slot="message-scroller-button"
      data-direction={direction}
      data-variant={variant}
      data-size={size}
      direction={direction}
      render={render ?? <Button variant={variant} size={size} />}
      {...props}
      className={cn(messageScrollerButtonClasses, className)}
    >
      {children ?? (
        <>
          <ArrowDownIcon />
          <span className="sr-only">{direction === "end" ? m.common_scroll_to_end() : m.common_scroll_to_start()}</span>
        </>
      )}
    </MessageScrollerPrimitive.Button>
  );
}

export {
  MessageScrollerProvider,
  MessageScroller,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerButton,
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerVisibility,
};
