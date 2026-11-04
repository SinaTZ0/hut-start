import { DEPARTMENT_EDIT_FIELDS } from "#/orpc/department/edit-fields";
import type {
  ChoiceField,
  EditField,
  PhotoField,
  ReferenceField,
  TextField,
  TextListField,
  ValueField,
} from "#/orpc/edit/field";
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

/** Targets whose value is typed, once for the row. */
export type TypedTarget = {
  [Target in EditTarget]: (typeof EDIT_FIELDS)[Target] extends TextField | ValueField ? Target : never;
}[EditTarget];

/** Targets whose value is picked from a list. */
export type ChoiceTarget = {
  [Target in EditTarget]: (typeof EDIT_FIELDS)[Target] extends ChoiceField ? Target : never;
}[EditTarget];

/** Targets that point at another row, picked from a list the page supplies. */
export type ReferenceTarget = {
  [Target in EditTarget]: (typeof EDIT_FIELDS)[Target] extends ReferenceField ? Target : never;
}[EditTarget];

/** Targets that are an uploaded photo. */
export type PhotoTarget = {
  [Target in EditTarget]: (typeof EDIT_FIELDS)[Target] extends PhotoField ? Target : never;
}[EditTarget];

/** Targets that are one text in a list of them. */
export type ListTarget = {
  [Target in EditTarget]: (typeof EDIT_FIELDS)[Target] extends TextListField ? Target : never;
}[EditTarget];
