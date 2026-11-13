import type { ChoiceOption, Parsed } from "#/lib/content/field";
import type { LocalizedText } from "#/lib/localized-text";
import { normalizePersianText } from "#/lib/persian-text";
import { m } from "#/paraglide/messages";
import { baseLocale, type Locale } from "#/paraglide/runtime";

/*===== Typed Values =====*/
// The rules for turning what an admin types into what's stored, shared by the page store (`service.ts`) and the
// per-table edits it replaces (`src/orpc/edit/`).

/*------ Text ------*/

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
export function nextText({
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
export function parseText({
  field,
  value,
}: {
  field: { max: number; multiline?: boolean };
  value: string;
}): Parsed<string> {
  const cleaned = cleanText({ value, multiline: field.multiline });
  return cleaned.length > field.max
    ? { kind: "invalid", message: m.edit_too_long({ max: field.max }) }
    : { kind: "ok", value: cleaned };
}

/*------ Choice ------*/

export function parseChoice({
  field,
  value,
}: {
  field: { options: readonly ChoiceOption[]; noneLabel?: () => string };
  value: string;
}): Parsed<string | null> {
  if (!value && field.noneLabel) return { kind: "ok", value: null };
  // Only a forged request gets here: the page offers nothing else.
  return field.options.some((option) => option.value === value)
    ? { kind: "ok", value }
    : { kind: "invalid", message: m.edit_failed() };
}
