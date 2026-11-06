import { useId, useState } from "react";

import { Field, FieldDescription, FieldError, FieldLabel } from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { Textarea } from "#/components/primitive/textarea/textarea";
import { toLatinDigits } from "#/lib/digits";
import type { LocalizedText } from "#/lib/localized-text";
import { m } from "#/paraglide/messages";

/*===== Localized Text =====*/

/**
 * One text the admin writes, in Persian and, under it, in English. English left empty shows the Persian on the English
 * page, so it's never asked for.
 *
 * @param max The catalogue's limit. The inputs stop there, since a save past it would be refused.
 */
export function LocalizedField({
  label,
  value,
  onChange,
  max,
  problem,
  multiline = false,
  hint,
}: {
  label: string;
  value: LocalizedText;
  onChange: (value: LocalizedText) => void;
  max: number;
  problem?: string;
  multiline?: boolean;
  hint?: string;
}) {
  const id = useId();
  const Control = multiline ? Textarea : Input;
  const rows = multiline ? { rows: 3, maxLength: max } : { maxLength: max };

  return (
    <Field data-invalid={!!problem || undefined}>
      <FieldLabel htmlFor={`${id}-fa`}>{label}</FieldLabel>
      {hint && <FieldDescription>{hint}</FieldDescription>}
      <Control
        id={`${id}-fa`}
        dir="rtl"
        lang="fa"
        {...rows}
        aria-invalid={!!problem}
        value={value.fa}
        onChange={(event) => onChange({ ...value, fa: event.target.value })}
      />
      <FieldError>{problem}</FieldError>
      <Control
        dir="ltr"
        lang="en"
        {...rows}
        aria-label={m.form_builder_english_of({ label })}
        placeholder={m.form_builder_english_placeholder()}
        className="text-body-sm"
        value={value.en ?? ""}
        onChange={(event) => {
          const en = event.target.value;
          // Dropped when emptied, so the stored text holds only what was written.
          onChange(en ? { ...value, en } : { fa: value.fa });
        }}
      />
    </Field>
  );
}

/*===== Number =====*/

/**
 * A number typed in either kind of digits. Empty means "no limit" where `onChange` takes null. Only a number in `range`
 * goes out: the catalogue refuses any other, and a save with it would fail.
 */
export function NumberField({
  label,
  value,
  onChange,
  problem,
  integer = true,
  required = false,
  range,
}: {
  label: string;
  value: number | null;
  /** Never given null when `required`: emptying the field keeps the last number. */
  onChange: (value: number | null) => void;
  problem?: string;
  integer?: boolean;
  required?: boolean;
  range?: { min: number; max: number };
}) {
  const id = useId();
  // Kept as typed, so «۱.» or «-» part way through isn't wiped; the number goes out once it reads as one.
  const [text, setText] = useState(value === null ? "" : String(value));
  const [outside, setOutside] = useState(false);
  const shown = outside && range ? m.form_builder_error_out_of_range(range) : problem;

  return (
    <Field data-invalid={!!shown || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        dir="ltr"
        inputMode={integer ? "numeric" : "decimal"}
        autoComplete="off"
        placeholder={required ? undefined : m.form_builder_no_limit()}
        aria-invalid={!!shown}
        className="max-w-40"
        value={text}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          setOutside(false);
          const latin = toLatinDigits(next).trim().replace("٫", ".");
          if (latin === "") {
            if (!required) onChange(null);
            return;
          }
          if (!(integer ? /^-?\d+$/ : /^-?\d+(\.\d+)?$/).test(latin)) return;
          const number = Number(latin);
          if (range && (number < range.min || number > range.max)) return setOutside(true);
          onChange(number);
        }}
      />
      <FieldError>{shown}</FieldError>
    </Field>
  );
}
