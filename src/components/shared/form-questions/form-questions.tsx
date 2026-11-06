import { useId } from "react";
import { type Control, Controller, type ControllerRenderProps, type FieldValues } from "react-hook-form";

import { Checkbox } from "#/components/primitive/checkbox/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { RadioGroup, RadioGroupItem } from "#/components/primitive/radio-group/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/primitive/select/select";
import { Textarea } from "#/components/primitive/textarea/textarea";
import { ToggleGroup, ToggleGroupItem } from "#/components/primitive/toggle-group/toggle-group";
import { FormSection, OptionalMark, RequiredMark, TextCount } from "#/components/shared/form-page/form-page";
import { formatNumber } from "#/lib/locale";
import { localize, type LocalizedText } from "#/lib/localized-text";
import { cn } from "#/lib/utils";
import type { AnsweringQuestion, ChoiceQuestion, FormQuestion } from "#/orpc/form/catalogue";
import { TEXT_FORMAT } from "#/orpc/form/text-formats";
import { m } from "#/paraglide/messages";
import { DateAnswer } from "./date-answer";

/*===== Form Questions =====*/
// A built form's questions drawn from the catalogue (`src/orpc/form/catalogue.ts`) with the primitives the code forms
// use, so a built form looks like `/feedback`. The form page fills it in; the builder's preview draws the same thing.
// Every answer is a react-hook-form field named by its question's id, checked by `compileForm`.

type Answers = FieldValues;
type Section = Extract<FormQuestion, { type: "section" }>;
type Group = { section: Section | null; questions: AnsweringQuestion[] };

/** The questions split at each section; the questions before the first section form a group with no heading. */
function groupQuestions(questions: FormQuestion[]): Group[] {
  const groups: Group[] = [];
  for (const question of questions) {
    if (question.type === "section") groups.push({ section: question, questions: [] });
    else if (groups.length === 0) groups.push({ section: null, questions: [question] });
    else groups.at(-1)?.questions.push(question);
  }
  return groups;
}

/** What each input holds before the visitor touches it: nothing chosen, nothing typed, nothing ticked. */
export function emptyAnswers(questions: FormQuestion[]): Record<string, unknown> {
  const answers: Record<string, unknown> = {};
  for (const question of questions) {
    if (question.type === "section") continue;
    if (question.type === "choice" && question.multiple) answers[question.id] = [];
    else if (question.type === "consent") answers[question.id] = false;
    else answers[question.id] = "";
  }
  return answers;
}

// What the admin wrote shows in `<bdi>`: an English page shows the Persian where there's no English, and isolating it
// keeps its punctuation at the right end.

/** Empty Persian means the admin left it out; `localize` would otherwise show it as empty English too. */
function optionalText(text: LocalizedText): string | null {
  return text.fa ? localize(text) : null;
}

/**
 * The questions, in their sections. A section is a numbered `FormSection`; questions before the first one sit above it
 * without a heading.
 *
 * @param errorOf The message to show under a question, by its id: the browser's check or the server's.
 */
export function FormQuestions({
  questions,
  control,
  errorOf,
}: {
  questions: FormQuestion[];
  control: Control<Answers>;
  errorOf: (id: string) => string | undefined;
}) {
  let sectionNumber = 0;
  return groupQuestions(questions).map(({ section, questions: asked }) => {
    const fields = asked.map((question) => (
      <QuestionField key={question.id} question={question} control={control} error={errorOf(question.id)} />
    ));
    if (!section) return <FieldGroup key="start">{fields}</FieldGroup>;
    sectionNumber += 1;
    return (
      <FormSection
        key={section.id}
        number={sectionNumber}
        title={localize(section.title)}
        description={optionalText(section.help) ?? undefined}
      >
        {fields}
      </FormSection>
    );
  });
}

/*===== One Question =====*/

type FieldProps = { question: AnsweringQuestion; control: Control<Answers>; error: string | undefined };

function QuestionField({ question, control, error }: FieldProps) {
  const id = `question-${useId()}`;
  return (
    <Controller
      name={question.id}
      control={control}
      render={({ field }) => questionInput({ id, question, field, error })}
    />
  );
}

type InputProps = {
  id: string;
  question: AnsweringQuestion;
  field: ControllerRenderProps<Answers, string>;
  error: string | undefined;
};

/** The question's text with its star or «(اختیاری)». */
function QuestionTitle({ question }: { question: AnsweringQuestion }) {
  const required = question.type === "consent" || question.required;
  return (
    <>
      <bdi>{localize(question.title)}</bdi> {required ? <RequiredMark /> : <OptionalMark />}
    </>
  );
}

// Plain functions, not components: they only lay out the field react-hook-form hands to `Controller`'s render.
function questionInput({ id, question, field, error }: InputProps) {
  const invalid = !!error;
  const help = optionalText(question.help);
  const helpId = `${id}-help`;
  const hint = help ? (
    <FieldDescription id={helpId}>
      <bdi>{help}</bdi>
    </FieldDescription>
  ) : null;
  const required = question.type !== "consent" && question.required ? true : undefined;
  const control = {
    "aria-invalid": invalid,
    "aria-required": required,
    "aria-describedby": help ? helpId : undefined,
  };

  switch (question.type) {
    /*------ Text ------*/
    case "text": {
      const format = TEXT_FORMAT[question.format];
      return (
        <Field data-invalid={invalid || undefined}>
          <FieldLabel htmlFor={id}>
            <QuestionTitle question={question} />
          </FieldLabel>
          {hint}
          <Input
            id={id}
            {...control}
            dir={format.ltr ? "ltr" : undefined}
            inputMode={format.inputMode}
            type={question.format === "email" ? "email" : question.format === "mobile" ? "tel" : "text"}
            autoComplete={question.format === "email" ? "email" : question.format === "mobile" ? "tel" : "off"}
            name={field.name}
            ref={field.ref}
            value={String(field.value ?? "")}
            onChange={field.onChange}
            onBlur={field.onBlur}
          />
          <FieldError>{error}</FieldError>
        </Field>
      );
    }

    case "longText": {
      const text = String(field.value ?? "");
      return (
        <Field data-invalid={invalid || undefined}>
          <FieldLabel htmlFor={id}>
            <QuestionTitle question={question} />
          </FieldLabel>
          {hint}
          <Textarea
            id={id}
            {...control}
            rows={5}
            name={field.name}
            ref={field.ref}
            value={text}
            onChange={field.onChange}
            onBlur={field.onBlur}
          />
          <div className="flex justify-end">
            <TextCount length={text.length} max={question.maxLength} />
          </div>
          <FieldError>{error}</FieldError>
        </Field>
      );
    }

    /*------ Number ------*/
    case "number": {
      const { min, max } = question;
      const range =
        min !== null && max !== null
          ? m.form_number_between({ min, max })
          : min !== null
            ? m.form_number_at_least({ min })
            : max !== null
              ? m.form_number_at_most({ max })
              : null;
      const rangeId = `${id}-range`;
      return (
        <Field data-invalid={invalid || undefined}>
          <FieldLabel htmlFor={id}>
            <QuestionTitle question={question} />
          </FieldLabel>
          {hint}
          <Input
            id={id}
            {...control}
            aria-describedby={[help && helpId, range && rangeId].filter(Boolean).join(" ") || undefined}
            dir="ltr"
            inputMode={question.integer ? "numeric" : "decimal"}
            autoComplete="off"
            className="max-w-48"
            name={field.name}
            ref={field.ref}
            value={String(field.value ?? "")}
            onChange={field.onChange}
            onBlur={field.onBlur}
          />
          {range && <FieldDescription id={rangeId}>{range}</FieldDescription>}
          <FieldError>{error}</FieldError>
        </Field>
      );
    }

    /*------ Date ------*/
    case "date": {
      const readsId = `${id}-reads`;
      return (
        <Field data-invalid={invalid || undefined}>
          <FieldLabel htmlFor={id}>
            <QuestionTitle question={question} />
          </FieldLabel>
          {hint}
          <DateAnswer
            id={id}
            {...control}
            aria-describedby={[help && helpId, readsId].filter(Boolean).join(" ")}
            placeholder={m.form_date_placeholder()}
            className="max-w-48"
            name={field.name}
            ref={field.ref}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            renderReading={(date) => (
              <FieldDescription id={readsId} aria-live="polite">
                {date ? m.form_date_reads({ date }) : m.form_date_hint()}
              </FieldDescription>
            )}
          />
          <FieldError>{error}</FieldError>
        </Field>
      );
    }

    /*------ Choice ------*/
    case "choice":
      return choiceInput({ id, question, field, error });

    /*------ Scale ------*/
    case "scale": {
      const chosen = field.value === "" || field.value === undefined ? [] : [String(field.value)];
      const low = optionalText(question.lowLabel);
      const high = optionalText(question.highLabel);
      return (
        <FieldSet data-invalid={invalid || undefined}>
          <FieldLegend variant="label">
            <QuestionTitle question={question} />
          </FieldLegend>
          {hint}
          <div className="flex w-full max-w-xl flex-col gap-2">
            <ToggleGroup
              variant="option"
              aria-describedby={help ? helpId : undefined}
              value={chosen}
              // A second press on the chosen point clears it, as a radio can't; an optional scale may be left blank.
              onValueChange={(value) => field.onChange(value[0] ?? "")}
              className={question.points === 10 ? "grid grid-cols-5 sm:grid-cols-10" : "grid grid-cols-5"}
            >
              {Array.from({ length: question.points }, (_, index) => {
                const point = String(index + 1);
                return (
                  <ToggleGroupItem
                    key={point}
                    value={point}
                    ref={index === 0 ? field.ref : undefined}
                    onBlur={field.onBlur}
                  >
                    {formatNumber(index + 1)}
                  </ToggleGroupItem>
                );
              })}
            </ToggleGroup>
            {(low || high) && (
              <div aria-hidden className="flex justify-between gap-4 text-caption text-muted-foreground">
                <bdi>{low}</bdi>
                <bdi className="text-end">{high}</bdi>
              </div>
            )}
          </div>
          {/* The ends' labels, read once by a screen reader, since the row itself only says numbers. */}
          {(low || high) && (
            <p className="sr-only">
              {m.form_scale_ends({ low: low ?? formatNumber(1), high: high ?? formatNumber(question.points) })}
            </p>
          )}
          <FieldError>{error}</FieldError>
        </FieldSet>
      );
    }

    /*------ Consent ------*/
    case "consent":
      return (
        <Field orientation="horizontal" data-invalid={invalid || undefined}>
          <Checkbox
            id={id}
            {...control}
            aria-required
            name={field.name}
            inputRef={field.ref}
            checked={field.value === true}
            onCheckedChange={(checked) => field.onChange(checked)}
            onBlur={field.onBlur}
          />
          <FieldContent>
            <FieldLabel htmlFor={id}>
              <QuestionTitle question={question} />
            </FieldLabel>
            {hint}
            <FieldError>{error}</FieldError>
          </FieldContent>
        </Field>
      );
  }
}

/*===== Choice =====*/

function choiceInput({ id, question, field, error }: Omit<InputProps, "question"> & { question: ChoiceQuestion }) {
  const invalid = !!error;
  const help = optionalText(question.help);
  const helpId = `${id}-help`;
  const hint = help ? (
    <FieldDescription id={helpId}>
      <bdi>{help}</bdi>
    </FieldDescription>
  ) : null;
  const describedBy = help ? helpId : undefined;
  // Two columns when the options are short enough to pair up; a long one would wrap in a narrow card.
  const columns = question.options.every((option) => localize(option.label).length <= 40) ? "sm:grid-cols-2" : "";

  /*------ Drop-down ------*/
  if (!question.multiple && question.display === "dropdown") {
    const items = Object.fromEntries(question.options.map((option) => [option.id, localize(option.label)]));
    return (
      <Field data-invalid={invalid || undefined}>
        <FieldLabel htmlFor={id}>
          <QuestionTitle question={question} />
        </FieldLabel>
        {hint}
        <Select
          items={items}
          value={field.value === "" ? null : (field.value as string)}
          onValueChange={(value) => field.onChange(value ?? "")}
          name={field.name}
        >
          <SelectTrigger
            id={id}
            ref={field.ref}
            onBlur={field.onBlur}
            aria-required={question.required || undefined}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className="w-full"
          >
            <SelectValue placeholder={m.form_select_placeholder()} />
          </SelectTrigger>
          <SelectContent>
            {question.options.map((option) => (
              <SelectItem key={option.id} value={option.id}>
                {items[option.id]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError>{error}</FieldError>
      </Field>
    );
  }

  /*------ One ------*/
  if (!question.multiple) {
    return (
      <FieldSet data-invalid={invalid || undefined}>
        <FieldLegend variant="label">
          <QuestionTitle question={question} />
        </FieldLegend>
        {hint}
        <RadioGroup
          name={field.name}
          value={field.value === "" ? null : field.value}
          onValueChange={field.onChange}
          inputRef={field.ref}
          aria-required={question.required || undefined}
          aria-describedby={describedBy}
          className={columns}
        >
          {question.options.map((option) => (
            <FieldLabel key={option.id} htmlFor={`${id}-${option.id}`}>
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle>
                    <bdi>{localize(option.label)}</bdi>
                  </FieldTitle>
                </FieldContent>
                <RadioGroupItem value={option.id} id={`${id}-${option.id}`} aria-invalid={invalid} />
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>
        <FieldError>{error}</FieldError>
      </FieldSet>
    );
  }

  /*------ Many ------*/
  const chosen = Array.isArray(field.value) ? (field.value as string[]) : [];
  const { minChoices: min, maxChoices: max } = question;
  const count =
    min !== null && max !== null
      ? min === max
        ? m.form_choices_exactly({ count: min })
        : m.form_choices_between({ min, max })
      : min !== null
        ? m.form_choices_at_least({ min })
        : max !== null
          ? m.form_choices_at_most({ max })
          : m.form_choices_any();
  const countId = `${id}-count`;
  return (
    <FieldSet data-invalid={invalid || undefined} aria-describedby={[describedBy, countId].filter(Boolean).join(" ")}>
      <FieldLegend variant="label">
        <QuestionTitle question={question} />
      </FieldLegend>
      {hint}
      <FieldDescription id={countId}>{count}</FieldDescription>
      <div className={cn("grid w-full gap-3", columns)}>
        {question.options.map((option, index) => (
          <FieldLabel key={option.id} htmlFor={`${id}-${option.id}`}>
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>
                  <bdi>{localize(option.label)}</bdi>
                </FieldTitle>
              </FieldContent>
              <Checkbox
                id={`${id}-${option.id}`}
                inputRef={index === 0 ? field.ref : undefined}
                aria-invalid={invalid}
                checked={chosen.includes(option.id)}
                onCheckedChange={(checked) =>
                  field.onChange(checked ? [...chosen, option.id] : chosen.filter((other) => other !== option.id))
                }
                onBlur={field.onBlur}
              />
            </Field>
          </FieldLabel>
        ))}
      </div>
      <FieldError>{error}</FieldError>
    </FieldSet>
  );
}
