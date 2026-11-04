import { DEPARTMENT_EDIT_FIELDS } from "#/orpc/department/edit-fields";
import type {
  ChoiceField,
  EditField,
  FileField,
  FileListField,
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

type TargetsOf<Field> = {
  [Target in EditTarget]: (typeof EDIT_FIELDS)[Target] extends Field ? Target : never;
}[EditTarget];

/** Each control takes only the targets it can show. */
export type TypedTarget = TargetsOf<TextField | ValueField>;
export type ChoiceTarget = TargetsOf<ChoiceField>;
export type ReferenceTarget = TargetsOf<ReferenceField>;
export type PhotoTarget = TargetsOf<PhotoField>;
export type FileTarget = TargetsOf<FileField>;
export type FileListTarget = TargetsOf<FileListField>;
export type ListTarget = TargetsOf<TextListField>;
