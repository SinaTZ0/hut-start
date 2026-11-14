import { z } from "zod";

import { toLatinDigits } from "#/lib/digits";
import type { FileFormat } from "#/lib/stored-file";
import { m } from "#/paraglide/messages";

/*===== Content Fields =====*/
// How a page declares its content (docs/frontend/page-content.md). A page's document is a zod schema built from the
// helpers below. Each helper's schema says what may be stored there and carries what the edit controls need to change
// it: the control's kind, its label, its limits. Only a value declared with a helper can be changed from a page; the rest
// of the document (ids, anchors, icons) is set by whoever writes the page.
//
// This file reaches the browser: the controls read a field's label and kind from the same declaration the server checks
// a write against.

/*------ Kinds ------*/

/** Text in each language. What's typed changes the language the admin is viewing and leaves the other alone. */
export type TextContentField = { kind: "text"; label: () => string; max: number; multiline: boolean };

/** What came of reading a typed value: what to store, or what to tell the admin. */
export type Parsed<Value> = { kind: "ok"; value: Value } | { kind: "invalid"; message: string };

/** One value for both languages. `parse` turns what's typed into what's stored, or says why it can't be. */
export type ValueContentField = {
  kind: "value";
  label: () => string;
  parse: (typed: string) => Parsed<string | number | null>;
};

export type ChoiceOption = { value: string; label: () => string };

/** One of a fixed set, for both languages. `noneLabel` names choosing nothing, where the value may be empty. */
export type ChoiceContentField = {
  kind: "choice";
  label: () => string;
  options: readonly ChoiceOption[];
  noneLabel?: () => string;
};

/** The id of another row in the same document, picked from a list the page supplies. The page's schema checks it. */
export type ReferenceContentField = { kind: "reference"; label: () => string };

/** An uploaded portrait: a `media` row's id. */
export type PhotoContentField = { kind: "photo"; label: () => string };

/** A downloadable file, the same in both languages: `{ url, format }`. */
export type FileContentField = { kind: "file"; label: () => string; formats: readonly FileFormat[] };

/** A list of files, each `{ title, url, format }` and reached by its place. */
export type FileListContentField = { kind: "fileList"; label: () => string; formats: readonly FileFormat[] };

/** A list of texts reached by their place. Emptying one in Persian takes it off; `addLabel` names the add button. */
export type TextListContentField = { kind: "textList"; label: () => string; max: number; addLabel: () => string };

/** A list of rows, each with an `id`. Whether an admin may add or remove them is the page's call. */
export type RowsContentField = { kind: "rows"; label: () => string; add: boolean; remove: boolean };

export type ContentField =
  | TextContentField
  | ValueContentField
  | ChoiceContentField
  | ReferenceContentField
  | PhotoContentField
  | FileContentField
  | FileListContentField
  | TextListContentField
  | RowsContentField;

/** Where each helper's schema is marked with its field. Read through `fieldOf`, never written outside this file. */
const contentFields = z.registry<ContentField>();

/** The field a schema was declared with, if it was. */
export function fieldOf(schema: z.ZodType): ContentField | undefined {
  return contentFields.get(schema);
}

/*===== Shared Values =====*/
export const NAME_MAX_LENGTH = 120;

/** A file's title in a list, which is a button's label. */
export const FILE_TITLE_MAX_LENGTH = 80;

/** What a row's first file is called when it's added with the row: an admin named the row, and can rename this. */
export const FIRST_FILE_TITLE = { fa: "دریافت", en: "Download" };

/** The title before a name. The labels are their own messages because a name's message may not show it («Dr» only in English). */
export const HONORIFIC_OPTIONS = [
  { value: "doctor", label: m.edit_honorific_doctor },
  { value: "engineer", label: m.edit_honorific_engineer },
] as const satisfies readonly ChoiceOption[];

/*===== Parsing Typed Values =====*/

const PHONE_SEPARATORS = /[\s\-()]/g;
const PHONE_FORMAT = /^0\d{10}$/;

/** An 11-digit phone. The pages show «۰۸۱-۳۸۴۱۱۵۲۶», so what's typed comes back to the stored digits. Empty clears it. */
export function parsePhone(typed: string): Parsed<string | null> {
  const digits = toLatinDigits(typed).replace(PHONE_SEPARATORS, "");
  if (!digits) return { kind: "ok", value: null };
  return PHONE_FORMAT.test(digits) ? { kind: "ok", value: digits } : { kind: "invalid", message: m.edit_phone() };
}

const EMAIL_FORMAT = z.email().max(254);

/** An address, byte-exact apart from the trim: no Persian text normalization. Empty clears it. */
export function parseEmail(typed: string): Parsed<string | null> {
  const address = typed.trim();
  if (!address) return { kind: "ok", value: null };
  return EMAIL_FORMAT.safeParse(address).success
    ? { kind: "ok", value: address }
    : { kind: "invalid", message: m.form_error_email_invalid() };
}

const LINK_FORMAT = /^(https?:\/\/\S+|\/\S*|mailto:[^\s@]+@[^\s@]+)$/;

/**
 * A link: another site's address, a path on this one, or a `mailto:` address. Nothing else, so a page can't be made to
 * run a `javascript:` link. Empty clears it, unless `required`.
 */
export function parseLink({ typed, required }: { typed: string; required: boolean }): Parsed<string | null> {
  const address = typed.trim();
  if (!address && !required) return { kind: "ok", value: null };
  return LINK_FORMAT.test(address) ? { kind: "ok", value: address } : { kind: "invalid", message: m.edit_link() };
}

/**
 * A whole number from 1 up. Zero is refused because the pages hide it: the number would be gone with no place to fix it.
 * Empty clears it.
 */
export function parseCount({
  typed,
  max,
  message,
}: {
  typed: string;
  max: number;
  message: () => string;
}): Parsed<number | null> {
  const digits = toLatinDigits(typed.trim());
  if (!digits) return { kind: "ok", value: null };
  const number = Number(digits);
  return /^\d+$/.test(digits) && number >= 1 && number <= max
    ? { kind: "ok", value: number }
    : { kind: "invalid", message: message() };
}

/*===== Declaring =====*/
// Each helper declares a value that can't be empty. Chain `.nullable()` for one that can: emptying it then stores `null`.

/** `{ fa, en? }`. Persian is the text every language falls back to, so it's always there. */
function localizedText(max: number) {
  const part = z.string().min(1).max(max);
  return z.strictObject({ fa: part, en: part.optional() });
}

export function text({ label, max, multiline = false }: { label: () => string; max: number; multiline?: boolean }) {
  return localizedText(max).register(contentFields, { kind: "text", label, max, multiline });
}

export function phone({ label }: { label: () => string }) {
  return z.string().regex(PHONE_FORMAT).register(contentFields, { kind: "value", label, parse: parsePhone });
}

export function email({ label }: { label: () => string }) {
  return z.email().max(254).register(contentFields, { kind: "value", label, parse: parseEmail });
}

/** `required` decides whether emptying it is refused with a message; whether it's nullable decides what's stored. */
export function link({ label, required = false }: { label: () => string; required?: boolean }) {
  return z
    .string()
    .regex(LINK_FORMAT)
    .register(contentFields, { kind: "value", label, parse: (typed) => parseLink({ typed, required }) });
}

export function count({ label, max, message }: { label: () => string; max: number; message: () => string }) {
  return z
    .number()
    .int()
    .min(1)
    .max(max)
    .register(contentFields, { kind: "value", label, parse: (typed) => parseCount({ typed, max, message }) });
}

/** A value with its own format, such as a former head's years. `format` is what's stored; `parse` gets it from what's typed. */
export function value({
  label,
  format,
  parse,
}: {
  label: () => string;
  format: RegExp;
  parse: (typed: string) => Parsed<string | null>;
}) {
  return z.string().regex(format).register(contentFields, { kind: "value", label, parse });
}

export function choice<const Value extends string>({
  label,
  options,
  noneLabel,
}: {
  label: () => string;
  options: readonly { value: Value; label: () => string }[];
  noneLabel?: () => string;
}) {
  const values = options.map((option) => option.value) as [Value, ...Value[]];
  return z.enum(values).register(contentFields, { kind: "choice", label, options, noneLabel });
}

export function reference({ label }: { label: () => string }) {
  return z.string().min(1).register(contentFields, { kind: "reference", label });
}

export function photo({ label }: { label: () => string }) {
  return z.uuid().brand<"MediaId">().register(contentFields, { kind: "photo", label });
}

export function file<const Format extends FileFormat>({
  label,
  formats,
}: {
  label: () => string;
  formats: readonly [Format, ...Format[]];
}) {
  return z
    .strictObject({ url: z.string().min(1), format: z.enum(formats) })
    .register(contentFields, { kind: "file", label, formats });
}

export function fileList<const Format extends FileFormat>({
  label,
  formats,
}: {
  label: () => string;
  formats: readonly [Format, ...Format[]];
}) {
  return z
    .array(
      z.strictObject({
        title: text({ label: m.edit_file_title, max: FILE_TITLE_MAX_LENGTH }),
        url: z.string().min(1),
        format: z.enum(formats),
      }),
    )
    .register(contentFields, { kind: "fileList", label, formats });
}

export function textList({ label, max, addLabel }: { label: () => string; max: number; addLabel: () => string }) {
  return z.array(localizedText(max)).register(contentFields, { kind: "textList", label, max, addLabel });
}

/**
 * Rows with an `id` each, unique in the list, which is how an edit names one. New rows get a uuid; rows a page starts
 * with may use a readable id, which a page can also use as an anchor.
 */
export function rows<Shape extends { id: z.ZodString }>({
  label,
  row,
  add = false,
  remove = false,
}: {
  label: () => string;
  row: z.ZodObject<Shape>;
  add?: boolean;
  remove?: boolean;
}) {
  return z
    .array(row)
    .refine(
      (items) => new Set(items.map((item) => (item as { id: string }).id)).size === items.length,
      "row ids are unique",
    )
    .register(contentFields, { kind: "rows", label, add, remove });
}
