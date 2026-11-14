import { RotateCcwIcon } from "lucide-react";
import { useId } from "react";

import { Button } from "#/components/primitive/button/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { Textarea } from "#/components/primitive/textarea/textarea";
import { LOCALE_NAMES } from "#/lib/locale";
import { cn } from "#/lib/utils";
import { PAGE_META_LIMITS, type PageMetaText } from "#/orpc/page-meta/constants";
import { m } from "#/paraglide/messages";
import type { Locale } from "#/paraglide/runtime";
import { EMPTY_TEXT, type TypedText } from "../form-values";

/*===== Text Field =====*/

/**
 * One value in both languages. Each box shows, greyed, what the site says when it's left empty, so the default is
 * always in view; past what search engines show, its count turns to a warning, never a refusal (the plan's rule 5).
 */
export function TextField({
  limit,
  label,
  hint,
  value,
  placeholders,
  multiline = false,
  error,
  onChange,
}: {
  limit: PageMetaText;
  label: string;
  hint: string;
  value: TypedText;
  /** What each language shows with its box empty. */
  placeholders: Record<Locale, string | undefined>;
  multiline?: boolean;
  /** The server's word on it. */
  error?: string;
  onChange: (value: TypedText) => void;
}) {
  const chosen = Boolean(value.fa || value.en);

  return (
    <FieldSet data-invalid={error ? true : undefined}>
      <div className="flex items-start justify-between gap-4">
        <div className="grid gap-1">
          <FieldLegend>{label}</FieldLegend>
          <FieldDescription>{hint}</FieldDescription>
        </div>
        {chosen && (
          <Button variant="ghost" size="xs" className="shrink-0" onClick={() => onChange(EMPTY_TEXT)}>
            <RotateCcwIcon data-icon="inline-start" />
            {m.page_meta_reset()}
          </Button>
        )}
      </div>
      {(["fa", "en"] as const).map((locale) => (
        <LanguageBox
          key={locale}
          locale={locale}
          limit={limit}
          multiline={multiline}
          text={value[locale]}
          placeholder={placeholders[locale]}
          onChange={(text) => onChange({ ...value, [locale]: text })}
        />
      ))}
      <FieldError>{error}</FieldError>
    </FieldSet>
  );
}

/*------ One Language ------*/

function LanguageBox({
  locale,
  limit,
  multiline,
  text,
  placeholder,
  onChange,
}: {
  locale: Locale;
  limit: PageMetaText;
  multiline: boolean;
  text: string;
  placeholder: string | undefined;
  onChange: (text: string) => void;
}) {
  const id = useId();
  const { shown, max } = PAGE_META_LIMITS[limit];
  // What will be shown is what's counted: the typed text, or the default standing in for it.
  const count = (text.trim() || placeholder || "").length;
  const cutOff = count > shown;
  const box = {
    id,
    lang: locale,
    dir: locale === "fa" ? "rtl" : "ltr",
    value: text,
    placeholder,
    maxLength: max,
    "aria-describedby": cutOff ? `${id}-cut` : undefined,
  } as const;

  return (
    <Field>
      <div className="flex items-baseline justify-between gap-4">
        <FieldLabel htmlFor={id}>{LOCALE_NAMES[locale]}</FieldLabel>
        <span className={cn("text-caption tabular-nums", cutOff ? "text-warning" : "text-muted-foreground")}>
          {m.page_meta_count({ count, shown })}
        </span>
      </div>
      {multiline ? (
        <Textarea rows={3} {...box} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input {...box} onChange={(event) => onChange(event.target.value)} />
      )}
      {cutOff && (
        <p id={`${id}-cut`} className="text-caption text-warning">
          {m.page_meta_cut_off({ shown })}
        </p>
      )}
    </Field>
  );
}
