import type { ComponentProps } from "react";

import { Badge } from "#/components/primitive/badge/badge";
import type { FormState } from "#/orpc/form/status";
import { m } from "#/paraglide/messages";

/*===== Form State =====*/

const STATES: Record<FormState, { label: () => string; variant: ComponentProps<typeof Badge>["variant"] }> = {
  draft: { label: m.form_state_draft, variant: "default" },
  waiting: { label: m.form_state_waiting, variant: "info" },
  open: { label: m.form_state_open, variant: "success" },
  closed: { label: m.form_state_closed, variant: "outline" },
};

/** Where a built form stands, from its dates, in words and a tone. */
export function FormStateBadge({ state }: { state: FormState }) {
  const { label, variant } = STATES[state];
  return <Badge variant={variant}>{label()}</Badge>;
}
