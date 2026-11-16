import type { ComponentProps } from "react";

import { cn } from "#/lib/utils";

import {
  messageAvatarClasses,
  messageClasses,
  messageContentClasses,
  messageFooterClasses,
  messageGroupClasses,
  messageHeaderClasses,
} from "./message.styles";

/*===== Message =====*/

/** Consecutive messages from the same side, spaced closer than separate turns. */
function MessageGroup({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="message-group" {...props} className={cn(messageGroupClasses, className)} />;
}

/** One turn in a chat. `align="end"` for the person's own messages. */
function Message({ className, align = "start", ...props }: ComponentProps<"div"> & { align?: "start" | "end" }) {
  return <div data-slot="message" data-align={align} {...props} className={cn(messageClasses, className)} />;
}

function MessageAvatar({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="message-avatar" {...props} className={cn(messageAvatarClasses, className)} />;
}

/** The turn's column: bubbles, text and steps, stacked. */
function MessageContent({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="message-content" {...props} className={cn(messageContentClasses, className)} />;
}

function MessageHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="message-header" {...props} className={cn(messageHeaderClasses, className)} />;
}

function MessageFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="message-footer" {...props} className={cn(messageFooterClasses, className)} />;
}

export { MessageGroup, Message, MessageAvatar, MessageContent, MessageFooter, MessageHeader };
