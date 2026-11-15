import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "@tanstack/react-router";
import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CheckIcon,
  CopyIcon,
  FileTextIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "#/components/primitive/button/button";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/primitive/dropdown-menu/dropdown-menu";
import { FieldGroup } from "#/components/primitive/field/field";
import { emptyAnswers, FormQuestions } from "#/components/shared/form-questions/form-questions";
import { FormStateBadge } from "#/components/shared/form-state/form-state";
import type { SaveStatus } from "#/lib/autosave";
import { localize } from "#/lib/localized-text";
import { cn } from "#/lib/utils";
import { FORM_LIMITS, type FormQuestion, QUESTION_TYPES } from "#/orpc/form/catalogue";
import { compileForm } from "#/orpc/form/compile";
import { FORM_INTRO_MAX_LENGTH, FORM_TITLE_MAX_LENGTH, type FormContent } from "#/orpc/form/content";
import type { FormDetail } from "#/orpc/form/contract";
import { LocalizedField } from "#/components/shared/localized-field/localized-field";
import { m } from "#/paraglide/messages";
import { useFormAutosave } from "#/routes/admin_forms_formId/hooks/use-form-autosave";
import {
  contentProblems,
  copyQuestion,
  hasProblemUnder,
  newQuestion,
  QUESTION_TYPE_INFO,
} from "#/routes/admin_forms_formId/questions";
import { DatesButton, DeleteButton, PublishButton, ResultsButton, ViewButton } from "./form-actions";
import { QuestionSettings } from "./question-settings";
import { whenText } from "./schedule";

/*===== Form Builder =====*/

const NO_PROBLEMS = new Map<string, string>();

/** What's chosen in the outline: the form's own title and intro, or a question by its id. */
type Selection = "form" | string;

/**
 * The builder (the plan's Builder): the outline of questions, the chosen one's settings beside it, and the form as
 * visitors get it, drawn by the same component. Everything typed saves itself; visitors see nothing until it's published.
 */
export function FormBuilder({ initial }: { initial: FormDetail }) {
  const [content, setContent] = useState(initial.content);
  const { status, form, saver, adopt } = useFormAutosave({ initial, content });
  const [selected, setSelected] = useState<Selection>("form");
  const allProblems = useMemo(() => contentProblems(content), [content]);
  // Kept back until the first try to publish: a question just added would otherwise open in red.
  const [showProblems, setShowProblems] = useState(false);
  const problems = showProblems ? allProblems : NO_PROBLEMS;

  const { questions } = content;
  const index = questions.findIndex((question) => question.id === selected);
  const question = index === -1 ? null : questions[index];

  /*------ Changing Questions ------*/
  const setQuestions = (next: FormQuestion[]) => setContent((old) => ({ ...old, questions: next }));
  const replace = (next: FormQuestion) => setQuestions(questions.map((each) => (each.id === next.id ? next : each)));
  const insert = (added: FormQuestion) => {
    const at = index === -1 ? questions.length : index + 1;
    setQuestions([...questions.slice(0, at), added, ...questions.slice(at)]);
    setSelected(added.id);
  };
  const move = (by: -1 | 1) => {
    const next = [...questions];
    const [moved] = next.splice(index, 1);
    next.splice(index + by, 0, moved);
    setQuestions(next);
  };
  const remove = () => {
    setQuestions(questions.filter((each) => each.id !== selected));
    setSelected(questions[index - 1]?.id ?? questions[index + 1]?.id ?? "form");
  };

  /*------ Publishing ------*/
  /** Shows what the form still needs, starting at the first thing in it. */
  const showWhatsMissing = () => {
    setShowProblems(true);
    const [first] = allProblems.keys();
    const at = /^questions\.(\d+)/.exec(first ?? "")?.[1];
    if (first?.startsWith("title")) setSelected("form");
    else if (at !== undefined) setSelected(questions[Number(at)]?.id ?? "form");
  };
  const adoptAnswer = (next: FormDetail) => {
    adopt(next);
    setContent(next.content);
  };
  const beforePublish = async () => ((await saver.saveNow()) ? saver.version() : null);

  return (
    <div className="min-h-svh">
      {/*===== Top Bar =====*/}
      <header className="sticky top-0 z-30 flex h-admin-bar items-center gap-3 border-b bg-card px-gutter">
        <Link to="/admin/forms" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowRightIcon data-icon="inline-start" className="ltr:rotate-180" />
          {m.form_admin_title()}
        </Link>
        <h1 dir="auto" className="max-w-80 truncate text-h4 text-heading">
          {content.title.fa || m.form_admin_untitled()}
        </h1>
        <FormStateBadge state={form.state} />
        <SaveLine status={status} />

        <div className="ms-auto flex flex-wrap items-center gap-2">
          {showProblems && allProblems.size > 0 && (
            <span className="text-body-sm text-destructive">
              {m.form_builder_problem_count({ count: allProblems.size })}
            </span>
          )}
          {form.state !== "draft" && <ResultsButton formId={form.id} />}
          {form.state !== "draft" && <ViewButton slug={form.slug} />}
          {form.state !== "draft" && <DatesButton form={form} onChanged={adoptAnswer} />}
          <DeleteButton form={form} />
          <PublishButton
            form={form}
            problemCount={allProblems.size}
            onBlocked={showWhatsMissing}
            beforePublish={beforePublish}
            onPublished={adoptAnswer}
          />
        </div>
      </header>

      {/*===== Where It Stands =====*/}
      {form.state !== "draft" && (
        <p className="px-gutter pt-4 text-body-sm text-muted-foreground">
          <span dir="ltr">/form/{form.slug}</span>
          {form.opensAt && form.closesAt && (
            <>
              {" · "}
              {m.form_builder_schedule_line({ opens: whenText(form.opensAt), closes: whenText(form.closesAt) })}
            </>
          )}
          {form.hasChanges && <span className="ms-2 text-warning">{m.form_admin_unpublished_changes()}</span>}
        </p>
      )}

      <div className="grid grid-cols-form-builder items-start gap-6 px-gutter py-6">
        {/*===== Outline =====*/}
        {/* Each column is a titled panel on the page: white on the off-white ground, with a `border-strong` edge, since
            the 1.3:1 hairline of `border` left the columns floating. */}
        <nav aria-label={m.form_builder_outline()} className="sticky top-admin-sticky grid grid-cols-1 gap-3">
          <p className="text-kicker font-bold text-muted-foreground">{m.form_builder_outline()}</p>
          <div className="grid grid-cols-1 overflow-hidden rounded-lg border border-border-strong bg-card shadow-sm">
            <OutlineItem
              kind="form"
              selected={selected === "form"}
              invalid={hasProblemUnder({ problems, prefix: "title" })}
              icon={FileTextIcon}
              label={m.form_builder_form_item()}
              onSelect={() => setSelected("form")}
            />
            {/* A rule between rows, and a stronger one above each section, so the outline reads as groups. */}
            <ol className="grid grid-cols-1 divide-y border-t">
              {questions.map((each, at) => (
                <li key={each.id} className={cn(each.type === "section" && "border-border-strong")}>
                  <OutlineItem
                    kind={each.type === "section" ? "section" : "question"}
                    selected={selected === each.id}
                    invalid={hasProblemUnder({ problems, prefix: `questions.${at}` })}
                    icon={QUESTION_TYPE_INFO[each.type].icon}
                    label={each.title.fa || m.form_builder_untitled_question()}
                    onSelect={() => setSelected(each.id)}
                  />
                </li>
              ))}
            </ol>
          </div>
          {problems.has("questions") && <p className="text-body-sm text-destructive">{problems.get("questions")}</p>}
          <AddQuestion disabled={questions.length >= FORM_LIMITS.questions} onAdd={insert} />
        </nav>

        {/*===== Settings =====*/}
        <section aria-label={m.form_builder_settings()} className="grid gap-3">
          <p className="text-kicker font-bold text-muted-foreground">{m.form_builder_settings()}</p>
          <div className="grid gap-4 rounded-lg border border-border-strong bg-card p-5 shadow-sm">
            {question ? (
              <>
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={m.form_builder_move_up()}
                    disabled={index === 0}
                    onClick={() => move(-1)}
                  >
                    <ArrowUpIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={m.form_builder_move_down()}
                    disabled={index === questions.length - 1}
                    onClick={() => move(1)}
                  >
                    <ArrowDownIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={m.form_builder_copy_question()}
                    disabled={questions.length >= FORM_LIMITS.questions}
                    onClick={() => insert(copyQuestion(question))}
                  >
                    <CopyIcon />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={m.form_builder_remove_question()} onClick={remove}>
                    <Trash2Icon />
                  </Button>
                </div>
                <QuestionSettings
                  key={question.id}
                  question={question}
                  index={index}
                  problems={problems}
                  onChange={replace}
                />
              </>
            ) : (
              <FormSettings content={content} problems={problems} onChange={setContent} />
            )}
          </div>
        </section>

        {/*===== Preview =====*/}
        <Preview content={content} />
      </div>
    </div>
  );
}

/*===== Save Line =====*/

function SaveLine({ status }: { status: SaveStatus }) {
  if (status.kind === "failed" || status.kind === "stale") {
    return (
      <span role="alert" className={cn("text-body-sm", status.kind === "stale" ? "text-destructive" : "text-warning")}>
        {status.message}
      </span>
    );
  }
  if (status.kind === "saving")
    return <span className="text-body-sm text-muted-foreground">{m.form_builder_saving()}</span>;
  return (
    <span className="flex items-center gap-1 text-body-sm text-muted-foreground">
      <CheckIcon aria-hidden className="size-4" />
      {m.form_builder_saved()}
    </span>
  );
}

/*===== Outline =====*/

/**
 * A row of the outline. A section is a shaded heading row and its questions sit indented under it; the chosen row is
 * cyan, the editing colour, with a bar on its start edge, so it shows without relying on the wash alone.
 */
function OutlineItem({
  kind,
  selected,
  invalid,
  icon: Icon,
  label,
  onSelect,
}: {
  kind: "form" | "section" | "question";
  selected: boolean;
  invalid: boolean;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  label: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={selected || undefined}
      onClick={onSelect}
      className={cn(
        "relative flex w-full items-center gap-2 px-4 py-2.5 text-start text-body-sm transition-colors duration-200",
        // Inset: the panel clips anything drawn outside its rows.
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-edit-edge focus-visible:outline-solid",
        kind === "section" && "bg-muted font-semibold text-heading",
        kind === "question" && "ps-9",
        selected
          ? "bg-edit-surface font-bold text-edit before:absolute before:inset-y-0 before:start-0 before:w-1 before:bg-edit-edge"
          : "hover:bg-accent",
      )}
    >
      <Icon
        aria-hidden
        className={cn("size-4 shrink-0", !selected && kind === "question" && "text-muted-foreground")}
      />
      <span dir="auto" className="min-w-0 flex-1 truncate">
        {label}
      </span>
      {invalid && (
        <span className="size-2 shrink-0 rounded-full bg-destructive">
          <span className="sr-only">{m.form_builder_needs_work()}</span>
        </span>
      )}
    </button>
  );
}

function AddQuestion({ disabled, onAdd }: { disabled: boolean; onAdd: (question: FormQuestion) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="edit-outline" size="sm" className="w-full" disabled={disabled} />}>
        <PlusIcon data-icon="inline-start" />
        {m.form_builder_add_question()}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {QUESTION_TYPES.map((type) => {
          const { icon: Icon, label } = QUESTION_TYPE_INFO[type];
          return (
            <DropdownMenuItem key={type} onClick={() => onAdd(newQuestion(type))}>
              <Icon />
              {label()}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/*===== Form Settings =====*/

function FormSettings({
  content,
  problems,
  onChange,
}: {
  content: FormContent;
  problems: Map<string, string>;
  onChange: (update: (old: FormContent) => FormContent) => void;
}) {
  return (
    <FieldGroup>
      <LocalizedField
        label={m.form_builder_title()}
        value={content.title}
        max={FORM_TITLE_MAX_LENGTH}
        problem={problems.get("title.fa")}
        onChange={(title) => onChange((old) => ({ ...old, title }))}
      />
      <LocalizedField
        label={m.form_builder_intro()}
        hint={m.form_builder_intro_hint()}
        value={content.intro}
        max={FORM_INTRO_MAX_LENGTH}
        multiline
        onChange={(intro) => onChange((old) => ({ ...old, intro }))}
      />
    </FieldGroup>
  );
}

/*===== Preview =====*/

/**
 * The form as visitors get it, checked as they'd be checked: «try the check» runs the compiled schema over what's filled
 * in, without sending anything.
 */
function Preview({ content }: { content: FormContent }) {
  const schema = useMemo(() => compileForm({ questions: content.questions }), [content.questions]);
  const [checked, setChecked] = useState(false);
  // react-hook-form takes its options afresh on every render, so the check follows the questions as they change without
  // the preview starting over.
  const preview = useForm<Record<string, unknown>>({
    resolver: zodResolver(schema),
    defaultValues: emptyAnswers(content.questions),
  });
  const { errors } = preview.formState;
  const intro = localize(content.intro);

  return (
    <section aria-label={m.form_builder_preview()} className="grid gap-3 max-lg:col-span-2">
      <p className="text-kicker font-bold text-muted-foreground">{m.form_builder_preview()}</p>
      <form
        noValidate
        className="grid gap-8 rounded-lg border border-border-strong bg-card p-6 shadow-sm"
        onSubmit={preview.handleSubmit(
          () => setChecked(true),
          () => setChecked(false),
        )}
      >
        <div className="grid gap-2">
          <h2 dir="auto" className="text-h3 text-heading">
            {localize(content.title) || m.form_admin_untitled()}
          </h2>
          {intro && (
            <p dir="auto" className="whitespace-pre-line text-muted-foreground">
              {intro}
            </p>
          )}
        </div>
        <FormQuestions
          questions={content.questions}
          control={preview.control}
          errorOf={(id) => errors[id]?.message as string | undefined}
        />
        <div className="flex items-center gap-3 border-t pt-5">
          <Button type="submit" variant="edit-quiet" size="sm">
            {m.form_builder_try_check()}
          </Button>
          {checked && <span className="text-body-sm text-success">{m.form_builder_check_passed()}</span>}
        </div>
      </form>
    </section>
  );
}
