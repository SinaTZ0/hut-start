/*===== Form State =====*/
// Whether a form takes answers follows from its dates alone, read when the page loads and again on submit. Nothing runs
// on a timer, so a forgotten form closes by itself (the plan's rule 4). Browser-safe: the admin's list shows it too.

export const FORM_STATES = ["draft", "waiting", "open", "closed"] as const;
export type FormState = (typeof FORM_STATES)[number];

/** A published form's dates. A form can't be published without both. */
export type FormSchedule = { opensAt: Date; closesAt: Date };

/**
 * Where a form stands at `now`: never published (`draft`), published but not open yet (`waiting`), taking answers
 * (`open`), or past its close date (`closed`). It opens at `opensAt` and is closed from `closesAt` on.
 */
export function formState({ schedule, now }: { schedule: FormSchedule | null; now: Date }): FormState {
  if (!schedule) return "draft";
  if (now < schedule.opensAt) return "waiting";
  if (now >= schedule.closesAt) return "closed";
  return "open";
}
