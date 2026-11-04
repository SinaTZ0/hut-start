import { DEPARTMENT_EDIT_FIELDS } from "#/orpc/department/edit-fields";
import type { ChoiceField, EditField } from "#/orpc/edit/field";
import { OFFICE_EDIT_FIELDS } from "#/orpc/office/edit-fields";

/*===== Every Edit Field =====*/
// The browser names one of these, never a table or a column. A value that isn't here can't be changed from a page.

export const EDIT_FIELDS = { ...DEPARTMENT_EDIT_FIELDS, ...OFFICE_EDIT_FIELDS };

export type EditTarget = keyof typeof EDIT_FIELDS;

export const EDIT_TARGETS = Object.keys(EDIT_FIELDS) as [EditTarget, ...EditTarget[]];

/** The field behind a target, without its literal type: a control doesn't care which field it has. */
export function editFieldOf(target: EditTarget): EditField {
  return EDIT_FIELDS[target];
}

/** Targets whose value is typed. */
export type TypedTarget = {
  [Target in EditTarget]: (typeof EDIT_FIELDS)[Target] extends ChoiceField ? never : Target;
}[EditTarget];

/** Targets whose value is picked from a list. */
export type ChoiceTarget = Exclude<EditTarget, TypedTarget>;
