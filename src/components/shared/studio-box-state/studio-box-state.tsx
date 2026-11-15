import type { ComponentProps } from "react";

import { Badge } from "#/components/primitive/badge/badge";
import { Spinner } from "#/components/primitive/spinner/spinner";
import type { BoxState } from "#/orpc/studio/constants";
import { m } from "#/paraglide/messages";

/*===== Studio Box State =====*/
// Shared by the studio's list of requests and the open request. The admin reads "workspace" where the code says box.

export const BOX_STATE_LABELS: Record<BoxState, () => string> = {
  making: m.studio_state_making,
  failed: m.studio_state_failed,
  starting: m.studio_state_starting,
  running: m.studio_state_running,
  stopped: m.studio_state_stopped,
  gone: m.studio_state_gone,
  unknown: m.studio_state_unknown,
};

const VARIANTS: Record<BoxState, ComponentProps<typeof Badge>["variant"]> = {
  making: "info",
  failed: "destructive",
  starting: "info",
  running: "success",
  stopped: "outline",
  gone: "outline",
  unknown: "warning",
};

/** Whether the box is on its way to running: the list is read again often until it gets there. */
export function isBoxChanging(state: BoxState): boolean {
  return state === "making" || state === "starting";
}

/** Where a request's workspace stands, in words and a tone; a spinner while it's on its way. */
export function StudioBoxStateBadge({ state }: { state: BoxState }) {
  return (
    <Badge variant={VARIANTS[state]}>
      {isBoxChanging(state) && <Spinner />}
      {BOX_STATE_LABELS[state]()}
    </Badge>
  );
}
