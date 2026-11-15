import type { CalendarKind } from "#/orpc/calendar/constants";
import { m } from "#/paraglide/messages";

/*===== Calendar Labels =====*/
// The kinds' names, shared by the calendar's legend (`/calendar`) and the admin's editor (`/admin/calendar`). Message
// functions, never their text: a module is evaluated once per server process.

export const KIND_LABELS: Record<CalendarKind, () => string> = {
  registration: m.calendar_kind_registration,
  classes: m.calendar_kind_classes,
  changes: m.calendar_kind_changes,
  evaluation: m.calendar_kind_evaluation,
  exams: m.calendar_kind_exams,
};
