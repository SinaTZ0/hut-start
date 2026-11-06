import { Input } from "#/components/primitive/input/input";
import { toLatinDigits } from "#/lib/digits";
import { persianDigits } from "#/lib/persian-text";
import { getLocale } from "#/paraglide/runtime";

export const twoDigits = (value: number) => String(value).padStart(2, "0");

/*===== Time Field =====*/

/**
 * Two digits, from either keyboard, shown in the page's own digits. It's text, since a number field can't show Persian ones.
 * Too large a number stops at the most it can be, and leaving the field fills it out to two digits.
 */
export function TimeField({
  label,
  max,
  value,
  onChange,
}: {
  label: string;
  max: number;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="w-12">
      <Input
        variant="compact"
        className="text-center"
        inputMode="numeric"
        autoComplete="off"
        aria-label={label}
        value={getLocale() === "fa" ? persianDigits(value) : value}
        onChange={(event) => {
          const digits = toLatinDigits(event.target.value).replaceAll(/\D/g, "").slice(0, 2);
          onChange(digits && Number(digits) > max ? String(max) : digits);
        }}
        onBlur={() => onChange(twoDigits(Number(value)))}
      />
    </div>
  );
}
