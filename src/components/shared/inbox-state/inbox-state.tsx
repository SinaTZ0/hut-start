import type { ComponentProps } from "react";

import { Badge } from "#/components/primitive/badge/badge";
import type { InboxState } from "#/orpc/inbox/constants";
import { m } from "#/paraglide/messages";

/*===== Inbox State =====*/
// Shared by the admin's inbox and its message page.

export const INBOX_STATE_LABELS: Record<InboxState, () => string> = {
  open: m.inbox_state_open,
  answered: m.inbox_state_answered,
  closed: m.inbox_state_closed,
};

const VARIANTS: Record<InboxState, ComponentProps<typeof Badge>["variant"]> = {
  open: "info",
  answered: "success",
  closed: "outline",
};

/** Where a message stands, in words and a tone. */
export function InboxStateBadge({ state }: { state: InboxState }) {
  return <Badge variant={VARIANTS[state]}>{INBOX_STATE_LABELS[state]()}</Badge>;
}
