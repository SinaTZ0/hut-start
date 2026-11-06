import { isDeepStrictEqual } from "node:util";

import type { FormDetail, FormRow } from "#/orpc/form/contract";
import type { FormRecord, FormWithVersion } from "#/orpc/form/repository";
import { type FormSchedule, formState } from "#/orpc/form/status";

/*===== State =====*/

/** A published form's dates, or null for a draft. */
export function scheduleOf(form: FormRecord): FormSchedule | null {
  const { currentVersionId, opensAt, closesAt } = form;
  return currentVersionId && opensAt && closesAt ? { opensAt, closesAt } : null;
}

/** Both copies come from `jsonb`, so comparing them can't be thrown off by how each was built. */
function hasChanges(form: FormWithVersion): boolean {
  return !form.currentContent || !isDeepStrictEqual(form.content, form.currentContent);
}

/*===== Public Shapes =====*/

export function toFormRow({ form, now }: { form: FormWithVersion; now: Date }): FormRow {
  return {
    id: form.id,
    slug: form.slug,
    title: form.content.title.fa,
    state: formState({ schedule: scheduleOf(form), now }),
    opensAt: form.opensAt,
    closesAt: form.closesAt,
    answerCount: form.answerCount,
    hasChanges: hasChanges(form),
    updatedAt: form.updatedAt,
  };
}

export function toFormDetail({ form, now }: { form: FormWithVersion; now: Date }): FormDetail {
  const { title: _title, ...row } = toFormRow({ form, now });
  return { ...row, version: form.version, content: form.content, versionNumber: form.versionNumber };
}
