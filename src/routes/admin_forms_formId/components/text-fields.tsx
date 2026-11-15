import { useId, useState } from "react";

import { Field, FieldError, FieldLabel } from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { toLatinDigits } from "#/lib/digits";
import { m } from "#/paraglide/messages";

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
