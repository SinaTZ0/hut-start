import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useId } from "react";

import { Button } from "#/components/primitive/button/button";
import { Checkbox } from "#/components/primitive/checkbox/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "#/components/primitive/field/field";
import { Label } from "#/components/primitive/label/label";
import { RadioGroup, RadioGroupItem } from "#/components/primitive/radio-group/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/primitive/select/select";
import {
  type ChoiceQuestion,
  DATE_RANGES,
  FORM_LIMITS,
  type FormQuestion,
  newQuestionId,
  SCALE_POINTS,
} from "#/orpc/form/catalogue";
import { TEXT_FORMAT, TEXT_FORMATS, type TextFormatKey } from "#/orpc/form/text-formats";
import { LocalizedField } from "#/components/shared/localized-field/localized-field";
import { m } from "#/paraglide/messages";
import { QUESTION_TYPE_INFO, TEXT_FORMAT_LABELS } from "#/routes/admin_forms_formId/questions";
import { NumberField } from "./text-fields";

/*===== Question Settings =====*/
// Only what the question's type allows (the plan's rule 1): the catalogue's settings, each as a field.

type Problems = Map<string, string>;

/**
 * The settings of the chosen question. `problems` are the publish check's, by path from the form (`questions.2.title.fa`).
 * Keyed by the question's id where it's drawn, so its fields start over for another question.
 */
export function QuestionSettings({
  question,
  index,
  problems,
  onChange,
}: {
  question: FormQuestion;
  index: number;
  problems: Problems;
  onChange: (question: FormQuestion) => void;
}) {
  const at = (path: string) => problems.get(`questions.${index}${path ? `.${path}` : ""}`);
  const update = (patch: Partial<FormQuestion>) => onChange({ ...question, ...patch } as FormQuestion);
  const { icon: Icon, label } = QUESTION_TYPE_INFO[question.type];
  const titleLabel =
    question.type === "section"
      ? m.form_builder_section_heading()
      : question.type === "consent"
        ? m.form_builder_consent_text()
        : m.form_builder_question_text();

  return (
    <FieldGroup>
      <p className="flex items-center gap-2 text-kicker font-bold text-edit">
        <Icon aria-hidden className="size-4" />
        {label()}
      </p>
      {at("") && <p className="text-body-sm text-destructive">{at("")}</p>}

      {/*------ Text ------*/}
      <LocalizedField
        label={titleLabel}
        value={question.title}
        max={FORM_LIMITS.questionText}
        problem={at("title.fa")}
        onChange={(title) => update({ title })}
        multiline={question.type === "consent"}
      />
      <LocalizedField
        label={question.type === "section" ? m.form_builder_section_text() : m.form_builder_help()}
        hint={question.type === "section" ? undefined : m.form_builder_help_hint()}
        value={question.help}
        max={FORM_LIMITS.helpText}
        onChange={(help) => update({ help })}
        multiline
      />

      {/*------ Required ------*/}
      {question.type !== "section" && question.type !== "consent" && (
        <CheckField
          label={m.form_builder_required()}
          checked={question.required}
          onChange={(required) => update({ required })}
        />
      )}

      <TypeSettings question={question} at={at} onChange={onChange} />
    </FieldGroup>
  );
}

/*===== Each Type =====*/

function TypeSettings({
  question,
  at,
  onChange,
}: {
  question: FormQuestion;
  at: (path: string) => string | undefined;
  onChange: (question: FormQuestion) => void;
}) {
  switch (question.type) {
    case "choice":
      return <ChoiceSettings question={question} at={at} onChange={onChange} />;

    case "scale":
      return (
        <>
          <OptionGroup
            label={m.form_builder_scale_points()}
            value={String(question.points)}
            options={SCALE_POINTS.map((points) => ({
              value: String(points),
              label: m.form_builder_scale_of({ points }),
            }))}
            onChange={(points) => onChange({ ...question, points: Number(points) as (typeof SCALE_POINTS)[number] })}
          />
          <LocalizedField
            label={m.form_builder_scale_low()}
            value={question.lowLabel}
            max={FORM_LIMITS.scaleLabel}
            onChange={(lowLabel) => onChange({ ...question, lowLabel })}
          />
          <LocalizedField
            label={m.form_builder_scale_high({ points: question.points })}
            value={question.highLabel}
            max={FORM_LIMITS.scaleLabel}
            onChange={(highLabel) => onChange({ ...question, highLabel })}
          />
        </>
      );

    case "number":
      return (
        <>
          <div className="grid grid-cols-2 gap-4">
            <NumberField
              label={m.form_builder_number_min()}
              value={question.min}
              integer={false}
              onChange={(min) => onChange({ ...question, min })}
            />
            <NumberField
              label={m.form_builder_number_max()}
              value={question.max}
              integer={false}
              problem={at("max")}
              onChange={(max) => onChange({ ...question, max })}
            />
          </div>
          <CheckField
            label={m.form_builder_number_integer()}
            checked={question.integer}
            onChange={(integer) => onChange({ ...question, integer })}
          />
        </>
      );

    case "text": {
      const range = { min: 1, max: FORM_LIMITS.textLength };
      return (
        <>
          <TextFormatField
            value={question.format}
            problem={at("format")}
            onChange={(format) =>
              // A format with its own length (a mobile number) takes no limits of the admin's.
              onChange({
                ...question,
                format,
                ...(TEXT_FORMAT[format].hasLength ? {} : { minLength: null, maxLength: null }),
              })
            }
          />
          {TEXT_FORMAT[question.format].hasLength && (
            <div className="grid grid-cols-2 gap-4">
              <NumberField
                label={m.form_builder_length_min()}
                value={question.minLength}
                range={range}
                onChange={(minLength) => onChange({ ...question, minLength })}
              />
              <NumberField
                label={m.form_builder_length_max()}
                value={question.maxLength}
                range={range}
                problem={at("maxLength")}
                onChange={(maxLength) => onChange({ ...question, maxLength })}
              />
            </div>
          )}
        </>
      );
    }

    case "longText":
      return (
        <NumberField
          label={m.form_builder_length_max()}
          value={question.maxLength}
          required
          range={{ min: 1, max: FORM_LIMITS.longTextLength }}
          onChange={(maxLength) => maxLength !== null && onChange({ ...question, maxLength })}
        />
      );

    case "date":
      return (
        <OptionGroup
          label={m.form_builder_date_range()}
          value={question.range}
          options={DATE_RANGES.map((range) => ({ value: range, label: DATE_RANGE_LABELS[range]() }))}
          onChange={(range) => onChange({ ...question, range: range as (typeof DATE_RANGES)[number] })}
        />
      );

    case "consent":
    case "section":
      return null;
  }
}

const DATE_RANGE_LABELS: Record<(typeof DATE_RANGES)[number], () => string> = {
  any: m.form_builder_date_any,
  past: m.form_builder_date_past,
  future: m.form_builder_date_future,
};

/*===== Choice =====*/

function ChoiceSettings({
  question,
  at,
  onChange,
}: {
  question: ChoiceQuestion;
  at: (path: string) => string | undefined;
  onChange: (question: ChoiceQuestion) => void;
}) {
  const { options } = question;
  const setOptions = (next: ChoiceQuestion["options"]) => {
    // A limit past the options left isn't allowed: it's dropped along with them.
    const fit = (count: number | null) => (count !== null && count > next.length ? null : count);
    onChange({
      ...question,
      options: next,
      minChoices: fit(question.minChoices),
      maxChoices: fit(question.maxChoices),
    });
  };
  const move = (from: number, to: number) => {
    const next = [...options];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setOptions(next);
  };
  const range = { min: 1, max: Math.max(1, options.length) };

  return (
    <>
      {/*------ Options ------*/}
      <FieldSet>
        <FieldLegend variant="label">{m.form_builder_options()}</FieldLegend>
        <FieldError>{at("options")}</FieldError>
        <ol className="grid gap-4">
          {options.map((option, index) => (
            <li key={option.id} className="flex items-start gap-2">
              <div className="flex-1">
                <LocalizedField
                  label={m.form_builder_option({ number: index + 1 })}
                  value={option.label}
                  max={FORM_LIMITS.optionText}
                  problem={at(`options.${index}.label.fa`)}
                  onChange={(label) =>
                    setOptions(options.map((each) => (each.id === option.id ? { ...each, label } : each)))
                  }
                />
              </div>
              <div className="mt-7 flex flex-col">
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={m.form_builder_move_up()}
                  disabled={index === 0}
                  onClick={() => move(index, index - 1)}
                >
                  <ArrowUpIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={m.form_builder_move_down()}
                  disabled={index === options.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowDownIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={m.form_builder_remove_option()}
                  onClick={() => setOptions(options.filter((each) => each.id !== option.id))}
                >
                  <Trash2Icon />
                </Button>
              </div>
            </li>
          ))}
        </ol>
        <Button
          variant="edit-outline"
          size="sm"
          className="w-fit"
          disabled={options.length >= FORM_LIMITS.options}
          onClick={() => setOptions([...options, { id: newQuestionId(), label: { fa: "" } }])}
        >
          <PlusIcon data-icon="inline-start" />
          {m.form_builder_add_option()}
        </Button>
      </FieldSet>

      {/*------ One or Many ------*/}
      <OptionGroup
        label={m.form_builder_choice_answers()}
        value={question.multiple ? "many" : "one"}
        options={[
          { value: "one", label: m.form_builder_choice_one() },
          { value: "many", label: m.form_builder_choice_many() },
        ]}
        onChange={(value) =>
          onChange(
            value === "many"
              ? { ...question, multiple: true, display: "list" }
              : { ...question, multiple: false, minChoices: null, maxChoices: null },
          )
        }
      />
      {question.multiple ? (
        <div className="grid grid-cols-2 gap-4">
          <NumberField
            label={m.form_builder_choices_min()}
            value={question.minChoices}
            range={range}
            problem={at("minChoices")}
            onChange={(minChoices) => onChange({ ...question, minChoices })}
          />
          <NumberField
            label={m.form_builder_choices_max()}
            value={question.maxChoices}
            range={range}
            problem={at("maxChoices")}
            onChange={(maxChoices) => onChange({ ...question, maxChoices })}
          />
        </div>
      ) : (
        <OptionGroup
          label={m.form_builder_choice_display()}
          value={question.display}
          options={[
            { value: "list", label: m.form_builder_display_list() },
            { value: "dropdown", label: m.form_builder_display_dropdown() },
          ]}
          onChange={(display) => onChange({ ...question, display: display as ChoiceQuestion["display"] })}
        />
      )}
    </>
  );
}

/*===== Small Fields =====*/

function CheckField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <Field orientation="horizontal">
      <Checkbox id={id} checked={checked} onCheckedChange={(next) => onChange(next)} />
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
    </Field>
  );
}

/** A setting with a few named values, as a row of radios. */
function OptionGroup({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <FieldSet>
      <FieldLegend variant="label">{label}</FieldLegend>
      <RadioGroup value={value} onValueChange={(next) => onChange(String(next))} layout="row">
        {options.map((option) => (
          <div key={option.value} className="flex items-center gap-2">
            <RadioGroupItem value={option.value} id={`${id}-${option.value}`} />
            <Label htmlFor={`${id}-${option.value}`}>{option.label}</Label>
          </div>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}

function TextFormatField({
  value,
  problem,
  onChange,
}: {
  value: TextFormatKey;
  problem: string | undefined;
  onChange: (format: TextFormatKey) => void;
}) {
  const id = useId();
  const items = Object.fromEntries(TEXT_FORMATS.map((format) => [format, TEXT_FORMAT_LABELS[format]()]));
  return (
    <Field data-invalid={!!problem || undefined}>
      <FieldLabel htmlFor={id}>{m.form_builder_text_format()}</FieldLabel>
      <Select items={items} value={value} onValueChange={(next) => next && onChange(next as TextFormatKey)}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TEXT_FORMATS.map((format) => (
            <SelectItem key={format} value={format}>
              {items[format]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldError>{problem}</FieldError>
    </Field>
  );
}
