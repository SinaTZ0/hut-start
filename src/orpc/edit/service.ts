import type { Database } from "#/db/client.server";
import type { LocalizedText } from "#/lib/localized-text";
import { createLogger } from "#/lib/logger.server";
import { normalizePersianText } from "#/lib/persian-text";
import type { ChoiceField, ParsedValue, TextField } from "#/orpc/edit/field";
import { editFieldOf, type EditTarget } from "#/orpc/edit/fields";
import { lockFieldValue, writeFieldValue } from "#/orpc/edit/repository";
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
}): ParsedValueOf<LocalizedText | null> {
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

type ParsedValueOf<Value> = { kind: "ok"; value: Value } | { kind: "invalid"; message: string };

/** Refuses a text that's too long before anything is locked. Returns what to write in the value's place. */
function parseText({ field, value }: { field: TextField; value: string }): ParsedValueOf<string> {
  const cleaned = cleanText({ value, multiline: field.multiline });
  return cleaned.length > field.max
    ? { kind: "invalid", message: m.edit_too_long({ max: field.max }) }
    : { kind: "ok", value: cleaned };
}

/*===== Choice =====*/

function parseChoice({ field, value }: { field: ChoiceField; value: string }): ParsedValue {
  if (!value && field.noneLabel) return { kind: "ok", value: null };
  // Only a forged request gets here: the page offers nothing else.
  return field.options.some((option) => option.value === value)
    ? { kind: "ok", value }
    : { kind: "invalid", message: m.edit_failed() };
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
}: {
  db: Database;
  userId: string;
  locale: Locale;
  target: EditTarget;
  id: string;
  value: string;
}): Promise<EditResult> {
  const field = editFieldOf(target);

  const parsed =
    field.kind === "text"
      ? parseText({ field, value })
      : field.kind === "choice"
        ? parseChoice({ field, value })
        : field.parse(value);
  if (parsed.kind === "invalid") return parsed;

  return db.transaction(async (tx) => {
    const current = await lockFieldValue({ db: tx, field, id });
    if (!current) return { kind: "not-found" };

    const next =
      field.kind === "text"
        ? nextText({
            current: current.value as LocalizedText | null,
            locale,
            value: parsed.value as string,
            required: field.required,
          })
        : parsed;
    if (next.kind === "invalid") return next;
    if (JSON.stringify(next.value) === JSON.stringify(current.value)) return { kind: "success" };

    await writeFieldValue({ db: tx, field, id, ownerId: current.ownerId, value: next.value });
    log.info({ userId, target, id, locale, before: current.value, after: next.value }, "page value edited");
    return { kind: "success" };
  });
}
