import { defineStyles, joinStyles } from "../styles";

/*===== Message Styles =====*/

const twGroupStyles = defineStyles({
  layout: "flex min-w-0 flex-col gap-2",
});

// `align="end"` (the person's turn) mirrors the row, so the avatar and bubble sit on the far side.
const twMessageStyles = defineStyles({
  layout: "group/message relative flex w-full min-w-0 gap-2 data-[align=end]:flex-row-reverse",
  typography: "text-body",
});

// A footer under the message lifts the avatar to line up with the bubble instead of the footer.
const twAvatarStyles = defineStyles({
  layout: "flex w-fit min-w-8 shrink-0 items-center justify-center self-end overflow-hidden",
  geometry: "rounded-full group-has-data-[slot=message-footer]/message:-translate-y-8",
  appearance: "bg-muted",
});

// Each slotted child of an end-aligned message hugs the far edge.
const twContentStyles = defineStyles({
  layout: "flex w-full min-w-0 flex-col gap-2.5 group-data-[align=end]/message:*:data-slot:self-end",
  typography: "wrap-break-word",
});

// Header and footer line up with the bubble's padding, or with the text when there is no bubble, or a `ghost` one.
const twHeaderStyles = defineStyles({
  layout: "flex max-w-full min-w-0 items-center",
  geometry: "group-has-[[data-slot=bubble]:not([data-variant=ghost])]/message:px-4",
  typography: "text-caption",
  appearance: "text-muted-foreground",
});

const twFooterStyles = defineStyles({
  ...twHeaderStyles,
  layout: "flex max-w-full min-w-0 items-center group-data-[align=end]/message:justify-end",
  // Icon buttons pad their icon: pulled back by that padding, the icon lines up with the text's edge.
  geometryButtons: "has-[button]:-mx-2",
});

/*===== Class Composition =====*/

const messageGroupClasses = joinStyles(twGroupStyles);
const messageClasses = joinStyles(twMessageStyles);
const messageAvatarClasses = joinStyles(twAvatarStyles);
const messageContentClasses = joinStyles(twContentStyles);
const messageHeaderClasses = joinStyles(twHeaderStyles);
const messageFooterClasses = joinStyles(twFooterStyles);

export {
  messageGroupClasses,
  messageClasses,
  messageAvatarClasses,
  messageContentClasses,
  messageHeaderClasses,
  messageFooterClasses,
};
