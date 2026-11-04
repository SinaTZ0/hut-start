import { z } from "zod";

import type { Database } from "#/db/client.server";
import type { LocalizedText } from "#/lib/localized-text";
import { createLogger } from "#/lib/logger.server";
import { normalizePersianText } from "#/lib/persian-text";
import { discardFile, storeFile } from "#/lib/stored-file.server";
import type { ChoiceField, EditField, Parsed, TextListField } from "#/orpc/edit/field";
import { editFieldOf, type EditTarget } from "#/orpc/edit/fields";
import { findOwnerId, lockFieldValue, writeFieldValue } from "#/orpc/edit/repository";
import { attachMedia, discardMedia, releaseMedia } from "#/orpc/media/service";
import { m } from "#/paraglide/messages";
import { baseLocale, type Locale } from "#/paraglide/runtime";

const log = createLogger("edit");

/*===== Text =====*/

/** Normalizes typed text. Line breaks only survive where they mean something; a paste into a title loses them. */
export function cleanText({ value, multiline = false }: { value: string; multiline?: boolean }): string {
  return normalizePersianText(multiline ? value : value.replace(/\s*\n\s*/g, " "));
}

/**
 * The stored text after writing `value` in `locale`; the other language is kept.
 *
 * Persian is the fallback every other language reads, so it can't go missing while anything else remains: emptying it
 * empties an optional field whole and is refused on a required one, and a translation needs Persian to sit beside.
 * Emptying a translation removes it, so the Persian shows again.
 */
function nextText({
  current,
  locale,
  value,
  required,
}: {
  current: LocalizedText | null;
  locale: Locale;
  value: string;
  required: boolean;
}): Parsed<LocalizedText | null> {
  if (locale === baseLocale) {
    if (value) return { kind: "ok", value: { ...current, [baseLocale]: value } };
    return required ? { kind: "invalid", message: m.edit_required() } : { kind: "ok", value: null };
  }

  if (!current) {
    return value ? { kind: "invalid", message: m.edit_persian_first() } : { kind: "ok", value: null };
  }
  if (value) return { kind: "ok", value: { ...current, [locale]: value } };
  const { [locale]: _removed, ...rest } = current;
  return { kind: "ok", value: rest as LocalizedText };
}

/** Refuses a text that's too long before anything is locked. Returns what to write in the value's place. */
function parseText({ field, value }: { field: { max: number; multiline?: boolean }; value: string }): Parsed<string> {
  const cleaned = cleanText({ value, multiline: field.multiline });
  return cleaned.length > field.max
    ? { kind: "invalid", message: m.edit_too_long({ max: field.max }) }
    : { kind: "ok", value: cleaned };
}

/*===== List of Texts =====*/

/**
 * The stored list after writing `value` at `index`. Each language follows the same rules as a single text, except that
 * emptying an item in Persian removes it, translation and all. New items start in Persian, as new rows do.
 */
function nextList({
  field,
  current,
  locale,
  value,
  index,
}: {
  field: TextListField;
  current: unknown[];
  locale: Locale;
  value: string;
  index: number | undefined;
}): Parsed<unknown[]> {
  // Only a forged request gets here: the page sends a place in the list it shows.
  if (index === undefined || index > current.length) return { kind: "invalid", message: m.edit_failed() };

  if (index === current.length) {
    if (field.part) return { kind: "invalid", message: m.edit_failed() };
    if (!value) return { kind: "ok", value: current };
    if (locale !== baseLocale) return { kind: "invalid", message: m.edit_persian_first() };
    return { kind: "ok", value: [...current, { [baseLocale]: value }] };
  }

  if (!value && locale === baseLocale && !field.part) {
    return { kind: "ok", value: current.filter((_item, place) => place !== index) };
  }

  const { part } = field;
  const item = current[index];
  const text = (part ? (item as Record<string, LocalizedText>)[part] : item) as LocalizedText;
  const next = nextText({ current: text, locale, value, required: true });
  if (next.kind === "invalid") return next;
  const nextItem = part ? { ...(item as object), [part]: next.value } : next.value;
  return { kind: "ok", value: current.map((other, place) => (place === index ? nextItem : other)) };
}

/*===== Choice =====*/

function parseChoice({ field, value }: { field: ChoiceField; value: string }): Parsed<string | null> {
  if (!value && field.noneLabel) return { kind: "ok", value: null };
  // Only a forged request gets here: the page offers nothing else.
  return field.options.some((option) => option.value === value)
    ? { kind: "ok", value }
    : { kind: "invalid", message: m.edit_failed() };
}

/*===== Parsing =====*/

/** An id the page sends for one of its rows or uploads. Only a forged request gets it wrong. */
function parseRowId(value: string): Parsed<string> {
  return z.uuid().safeParse(value).success ? { kind: "ok", value } : { kind: "invalid", message: m.edit_failed() };
}

/** What can be said about a value before anything is locked. */
function parseField({ field, value }: { field: EditField; value: string }): Parsed<string | number | null> {
  switch (field.kind) {
    case "text":
    case "textList":
      return parseText({ field, value });
    case "choice":
      return parseChoice({ field, value });
    case "value":
      return field.parse(value);
    case "reference":
      return parseRowId(value);
    case "photo":
      return value ? parseRowId(value) : { kind: "ok", value: null };
    case "file":
      // Only a forged request gets anything else: a new file comes through `editFile`, and the page offers no empty one.
      return value || field.required ? { kind: "invalid", message: m.edit_failed() } : { kind: "ok", value: null };
  }
}

/*===== Edit =====*/
// There's no audit table yet: each write logs who changed what, from what, which is also how a mistake gets restored.

export type EditResult = { kind: "success" } | { kind: "not-found" } | { kind: "invalid"; message: string };

/**
 * Changes one value. An unchanged value writes nothing, so «last updated» stays.
 *
 * @returns `invalid` with a message for the admin, or `not-found` for a row that isn't there or can't hold this field.
 */
export async function editField({
  db,
  userId,
  locale,
  target,
  id,
  value,
  index,
}: {
  db: Database;
  userId: string;
  locale: Locale;
  target: EditTarget;
  id: string;
  value: string;
  index?: number;
}): Promise<EditResult> {
  const field = editFieldOf(target);

  const parsed = parseField({ field, value });
  if (parsed.kind === "invalid") return parsed;

  // A replaced photo's files are deleted after the commit, as `src/orpc/media/service.ts` asks. So is a file taken off.
  let replacedPhoto: string | null = null;
  let removedFile: string | null = null;

  const result = await db.transaction(async (tx): Promise<EditResult> => {
    const current = await lockFieldValue({ db: tx, field, id });
    if (!current) return { kind: "not-found" };

    let next: Parsed<unknown> = parsed;
    if (field.kind === "text") {
      next = nextText({
        current: current.value as LocalizedText | null,
        locale,
        value: parsed.value as string,
        required: field.required,
      });
    } else if (field.kind === "textList") {
      next = nextList({ field, current: current.value as unknown[], locale, value: parsed.value as string, index });
    } else if (field.kind === "reference") {
      const owner = await findOwnerId({ db: tx, row: field.references, id: value });
      if (owner !== current.ownerId) return { kind: "invalid", message: m.edit_failed() };
    }
    if (next.kind === "invalid") return next;
    if (JSON.stringify(next.value) === JSON.stringify(current.value)) return { kind: "success" };

    if (field.kind === "photo") {
      if (typeof next.value === "string") {
        const attached = await attachMedia({ db: tx, mediaId: next.value, kind: "portrait", userId });
        if (attached.kind === "invalid") return { kind: "invalid", message: m.edit_photo_unusable() };
      }
      if (typeof current.value === "string") {
        await releaseMedia({ db: tx, mediaId: current.value });
        replacedPhoto = current.value;
      }
    }

    if (field.kind === "file" && typeof current.value === "string") removedFile = current.value;

    await writeFieldValue({ db: tx, field, id, ownerId: current.ownerId, value: next.value });
    log.info({ userId, target, id, index, locale, before: current.value, after: next.value }, "page value edited");
    return { kind: "success" };
  });

  if (replacedPhoto) await discardMedia({ db, mediaId: replacedPhoto });
  if (removedFile) await discardFile(removedFile);
  return result;
}

/*===== Edit a File =====*/

/**
 * Puts a new file in a row's place, and deletes the one it replaces once that's saved. The upload comes first, so the row
 * isn't locked over the network, and it's deleted again if the row can't take it.
 *
 * @returns `invalid` with a message for the admin, or `not-found` for a row that isn't there.
 * @throws When the bucket or the database fails.
 */
export async function editFile({
  db,
  userId,
  target,
  id,
  file,
}: {
  db: Database;
  userId: string;
  target: EditTarget;
  id: string;
  file: File;
}): Promise<EditResult> {
  const field = editFieldOf(target);
  // Only a forged request gets here: the page sends files to file fields alone.
  if (field.kind !== "file") return { kind: "invalid", message: m.edit_failed() };

  const stored = await storeFile({ file, formats: field.formats });
  if (stored.kind === "invalid") return stored;

  const before = await db
    .transaction(async (tx) => {
      const current = await lockFieldValue({ db: tx, field, id });
      if (!current) return undefined;

      await writeFieldValue({
        db: tx,
        field,
        id,
        ownerId: current.ownerId,
        value: stored.key,
        also: field.formatColumn ? { [field.formatColumn]: stored.format } : undefined,
      });
      log.info({ userId, target, id, before: current.value, after: stored.key }, "page file edited");
      return { value: current.value };
    })
    .catch(async (error: unknown) => {
      await discardFile(stored.key);
      throw error;
    });

  if (!before) {
    await discardFile(stored.key);
    return { kind: "not-found" };
  }
  if (typeof before.value === "string") await discardFile(before.value);
  return { kind: "success" };
}
