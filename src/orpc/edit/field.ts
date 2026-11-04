import { z } from "zod";

import type {
  department,
  departmentDocument,
  departmentField,
  departmentLab,
  departmentLabFile,
  departmentMember,
  departmentTrack,
  office,
  officeLink,
  officeList,
  officeListItem,
  officeMember,
} from "#/db/schema";
import { toLatinDigits } from "#/lib/digits";
import type { LocalizedText } from "#/lib/localized-text";
import type { FileFormat } from "#/lib/stored-file";
import { m } from "#/paraglide/messages";

/*===== Edit Fields =====*/
// How a value an admin can change from a page gets declared: where it's stored, what it's called, what it may hold. A
// field is declared once, here and in a feature's `edit-fields.ts`; the shared write (`service.ts`) and the page's
// controls (`src/components/shared/editable/`) both read that one declaration. This file reaches the browser, so the
// schema is imported for its types only, and the server maps a row's name to its table (`repository.ts`).

/** The tables a field can live on. `faculty` is the member table narrowed to faculty, who alone hold a rank. */
export type EditRows = {
  department: typeof department;
  member: typeof departmentMember;
  faculty: typeof departmentMember;
  field: typeof departmentField;
  track: typeof departmentTrack;
  lab: typeof departmentLab;
  document: typeof departmentDocument;
  labFile: typeof departmentLabFile;
  office: typeof office;
  officeMember: typeof officeMember;
  officeLink: typeof officeLink;
  officeList: typeof officeList;
  officeListItem: typeof officeListItem;
};

export type EditRowName = keyof EditRows;

/** A row's columns that hold `Data`, so a field can't be declared on a column that isn't there or holds something else. */
type ColumnHolding<Row extends EditRowName, Data> = {
  [Column in keyof EditRows[Row]["$inferSelect"]]: NonNullable<EditRows[Row]["$inferSelect"][Column]> extends Data
    ? Column
    : never;
}[keyof EditRows[Row]["$inferSelect"]] &
  string;

type FieldBase = { row: EditRowName; column: string; label: () => string };

/** Text in each language. What's typed changes the language the admin is viewing and leaves the other alone. */
export type TextField = FieldBase & { kind: "text"; max: number; required: boolean; multiline: boolean };

/** What came of reading a typed value: what to store, or what to tell the admin. */
export type Parsed<Value> = { kind: "ok"; value: Value } | { kind: "invalid"; message: string };

/** One value for both languages. `parse` turns what's typed into what's stored, or says why it can't be. */
export type ValueField = FieldBase & { kind: "value"; parse: (typed: string) => Parsed<string | number | null> };

export type ChoiceOption = { value: string; label: () => string };

/** One of a fixed set, for both languages. `noneLabel` is what choosing nothing is called, where that's allowed. */
export type ChoiceField = FieldBase & { kind: "choice"; options: readonly ChoiceOption[]; noneLabel?: () => string };

/**
 * A list of texts stored together in one column, with no ids: each is reached by its place in the list. An item is
 * typed in place like any text. Emptying one removes it, and `addLabel` names the button for a new one. A list whose
 * items have several parts names the part as `part`, and its items stay as many as they are: one text can't make a new
 * item, and emptying one part is refused.
 */
export type TextListField = FieldBase & {
  kind: "textList";
  max: number;
  addLabel?: () => string;
  part?: string;
};

/**
 * Another row, picked by a list the page supplies, such as a department's head. The server checks the chosen row is on
 * the same page as this one, and it can't be left empty.
 */
export type ReferenceField = FieldBase & { kind: "reference"; references: EditRowName };

/** An uploaded portrait. The value is the upload's id, or empty to take the photo off. */
export type PhotoField = FieldBase & { kind: "photo" };

/**
 * A downloadable file on a row that holds one, the same in both languages. The column holds where it is
 * (`src/lib/stored-file.server.ts`), and `formatColumn` follows the file. A new one comes through `edit.file`.
 */
export type FileField = FieldBase & { kind: "file"; formats: readonly FileFormat[]; formatColumn: string };

/**
 * A row's list of files, each reached by its place, as a list of texts is. `edit.file` replaces one, or adds one past the
 * last, with its title. `edit.field` with an empty value takes one off. Their titles are a `textListPartField`.
 */
export type FileListField = FieldBase & { kind: "fileList"; formats: readonly FileFormat[] };

export type EditField =
  TextField | ValueField | ChoiceField | TextListField | ReferenceField | PhotoField | FileField | FileListField;

/*===== Shared Values =====*/
export const NAME_MAX_LENGTH = 120;

/** A file's title in a row's list, which is a button's label. */
export const FILE_TITLE_MAX_LENGTH = 80;

/** The title before a name. The labels are their own messages because a name's message may not show it («Dr» only in English). */
export const HONORIFIC_OPTIONS: readonly ChoiceOption[] = [
  { value: "doctor", label: m.edit_honorific_doctor },
  { value: "engineer", label: m.edit_honorific_engineer },
];

/*===== Declaring =====*/
export function textField<Row extends EditRowName>({
  required = false,
  multiline = false,
  ...field
}: {
  row: Row;
  column: ColumnHolding<Row, LocalizedText>;
  label: () => string;
  max: number;
  required?: boolean;
  multiline?: boolean;
}): TextField {
  return { kind: "text", required, multiline, ...field };
}

/** A whole number from 1 up. Zero is refused because the pages hide it: the number would be gone with no place to fix it. */
export function countField<Row extends EditRowName>({
  max,
  message,
  ...field
}: {
  row: Row;
  column: ColumnHolding<Row, number>;
  label: () => string;
  max: number;
  message: () => string;
}): ValueField {
  return {
    kind: "value",
    ...field,
    parse: (typed) => {
      const digits = toLatinDigits(typed.trim());
      const count = Number(digits);
      return /^\d+$/.test(digits) && count >= 1 && count <= max
        ? { kind: "ok", value: count }
        : { kind: "invalid", message: message() };
    },
  };
}

const PHONE_SEPARATORS = /[\s\-()]/g;
const PHONE_FORMAT = /^0\d{10}$/;

/**
 * An 11-digit phone. The pages show «۰۸۱-۳۸۴۱۱۵۲۶» and link to `tel:08138411526`, so what's typed comes back to the
 * stored digits. Empty clears it.
 */
export function phoneField<Row extends EditRowName>(field: {
  row: Row;
  column: ColumnHolding<Row, string>;
  label: () => string;
}): ValueField {
  return {
    kind: "value",
    ...field,
    parse: (typed) => {
      const phone = toLatinDigits(typed).replace(PHONE_SEPARATORS, "");
      if (!phone) return { kind: "ok", value: null };
      return PHONE_FORMAT.test(phone) ? { kind: "ok", value: phone } : { kind: "invalid", message: m.edit_phone() };
    },
  };
}

const EMAIL_FORMAT = z.email().max(254);

/** An address, byte-exact apart from the trim: no Persian text normalization. Empty clears it. */
export function emailField<Row extends EditRowName>(field: {
  row: Row;
  column: ColumnHolding<Row, string>;
  label: () => string;
}): ValueField {
  return {
    kind: "value",
    ...field,
    parse: (typed) => {
      const email = typed.trim();
      if (!email) return { kind: "ok", value: null };
      return EMAIL_FORMAT.safeParse(email).success
        ? { kind: "ok", value: email }
        : { kind: "invalid", message: m.form_error_email_invalid() };
    },
  };
}

const LINK_FORMAT = /^(https?:\/\/\S+|\/\S*)$/;

/**
 * A link: another site's address or a path on this one. Nothing else, so a page can't be made to run a `javascript:`
 * link. `required` is for a link a row can't do without; otherwise empty clears it.
 */
export function linkField<Row extends EditRowName>({
  required = false,
  ...field
}: {
  row: Row;
  column: ColumnHolding<Row, string>;
  label: () => string;
  required?: boolean;
}): ValueField {
  return {
    kind: "value",
    ...field,
    parse: (typed) => {
      const link = typed.trim();
      if (!link && !required) return { kind: "ok", value: null };
      return LINK_FORMAT.test(link) ? { kind: "ok", value: link } : { kind: "invalid", message: m.edit_link() };
    },
  };
}

/** A value with its own format, such as a former head's years. `parse` says what's stored, and why not when it can't be. */
export function valueField<Row extends EditRowName>(field: {
  row: Row;
  column: ColumnHolding<Row, string>;
  label: () => string;
  parse: ValueField["parse"];
}): ValueField {
  return { kind: "value", ...field };
}

export function textListField<Row extends EditRowName>(field: {
  row: Row;
  column: ColumnHolding<Row, LocalizedText[]>;
  label: () => string;
  max: number;
  addLabel: () => string;
}): TextListField {
  return { kind: "textList", ...field };
}

/** One part of each item in a list whose items have several, such as an FAQ's questions. */
export function textListPartField<Row extends EditRowName>(field: {
  row: Row;
  column: ColumnHolding<Row, unknown[]>;
  part: string;
  label: () => string;
  max: number;
}): TextListField {
  return { kind: "textList", ...field };
}

export function photoField<Row extends EditRowName>(field: {
  row: Row;
  column: ColumnHolding<Row, string>;
  label: () => string;
}): PhotoField {
  return { kind: "photo", ...field };
}

export function fileField<Row extends EditRowName>(field: {
  row: Row;
  column: ColumnHolding<Row, string>;
  formatColumn: ColumnHolding<Row, string>;
  label: () => string;
  formats: readonly FileFormat[];
}): FileField {
  return { kind: "file", ...field };
}

export function fileListField<Row extends EditRowName>(field: {
  row: Row;
  column: ColumnHolding<Row, unknown[]>;
  label: () => string;
  formats: readonly FileFormat[];
}): FileListField {
  return { kind: "fileList", ...field };
}

export function referenceField<Row extends EditRowName>(field: {
  row: Row;
  column: ColumnHolding<Row, string>;
  label: () => string;
  references: EditRowName;
}): ReferenceField {
  return { kind: "reference", ...field };
}

export function choiceField<Row extends EditRowName>(field: {
  row: Row;
  column: ColumnHolding<Row, string>;
  label: () => string;
  options: readonly ChoiceOption[];
  noneLabel?: () => string;
}): ChoiceField {
  return { kind: "choice", ...field };
}
