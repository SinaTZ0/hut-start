import { useId } from "react";

import { Field, FieldDescription, FieldError, FieldLabel } from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { Textarea } from "#/components/primitive/textarea/textarea";
import type { LocalizedText } from "#/lib/localized-text";
import { m } from "#/paraglide/messages";

/*===== Localized Field =====*/

/**
 * One text the admin writes, in Persian and, under it, in English. English left empty shows the Persian on the English
 * page, so it's never asked for.
 *
 * @param max The stored limit. The inputs stop there, since a save past it would be refused.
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
        aria-label={m.localized_field_english_of({ label })}
        placeholder={m.localized_field_english_placeholder()}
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
