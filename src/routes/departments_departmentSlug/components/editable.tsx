import { useMutation } from "@tanstack/react-query";
import { CheckIcon, ChevronDownIcon, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { Input } from "#/components/primitive/input/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "#/components/primitive/popover/popover";
import { toast } from "#/components/primitive/toast/toast";
import { describeApiFailure } from "#/lib/api-error";
import { cn } from "#/lib/utils";
import { personName, RANK_LABELS } from "#/lib/university/people";
import { formatPhone } from "#/lib/university/phone";
import { orpc } from "#/orpc/client";
import { ACADEMIC_RANKS, type AcademicRank, type DepartmentEditTarget } from "#/orpc/department/constants";
import type { DepartmentMember } from "#/orpc/department/contract";
import { m } from "#/paraglide/messages";
import { useEditing, useRefreshDepartment } from "../hooks/use-edit-mode";
import { EditableText } from "./editable-text";

/*===== Labels =====*/
const TARGET_LABELS: Record<DepartmentEditTarget, () => string> = {
  "department.quote": m.department_edit_label_quote,
  "department.intro": m.department_edit_label_intro,
  "department.studentCount": m.department_edit_label_student_count,
  "member.name": m.department_edit_label_member_name,
  "member.jobTitle": m.department_edit_label_job_title,
  "member.office": m.department_edit_label_office,
  "member.phone": m.department_phone,
  "member.email": m.department_email,
  "member.rank": m.department_edit_label_rank,
  "field.name": m.department_edit_label_field_name,
  "field.summary": m.department_edit_label_field_summary,
  "lab.name": m.department_edit_label_lab_name,
  "document.title": m.department_edit_label_document_title,
};

/*===== Editable =====*/
type EditableProps = {
  target: DepartmentEditTarget;
  /** The row the text is on. */
  id: string;
  value: string | null;
  multiline?: boolean;
  /** Sits in the text around it with `inline-block`; a block of its own otherwise. */
  className?: string;
};

/** A text an admin can change in place. Outside edit mode it's only the text, so visitors get the same page as ever. */
export function Editable(props: EditableProps) {
  const editing = useEditing();
  return editing ? <EditableField {...props} /> : props.value;
}

function useSaveField() {
  const refresh = useRefreshDepartment();
  const [saved, setSaved] = useState(false);
  const save = useMutation(
    orpc.department.editField.mutationOptions({
      // Returned, so `isPending` lasts until the page has the new text and the typed text can give way to it.
      onSuccess: () => {
        setSaved(true);
        return refresh();
      },
      onError: (error) => {
        const { message } = describeApiFailure({ error, fallback: m.department_edit_failed() });
        toast.add({ title: message ?? m.department_edit_failed(), type: "error" });
      },
    }),
  );

  return {
    saved,
    pending: save.isPending,
    clearSaved: () => setSaved(false),
    commit: (input: { target: DepartmentEditTarget; id: string; value: string }) => {
      setSaved(false);
      save.mutate(input);
    },
  };
}

function SavedTick({ onDone }: { onDone: () => void }) {
  return (
    <output
      onAnimationEnd={onDone}
      className="absolute -end-2 -top-2 grid size-5 animate-out place-items-center rounded-full bg-highlight text-highlight-foreground delay-1000 duration-500 fade-out-0 fill-mode-forwards"
    >
      <CheckIcon aria-hidden className="size-3.5" />
      <span className="sr-only">{m.department_edit_saved()}</span>
    </output>
  );
}

function EditableField({ target, id, value, multiline, className }: EditableProps) {
  const { saved, pending, clearSaved, commit } = useSaveField();

  return (
    <span className={cn("relative block", className)}>
      <EditableText
        value={value ?? ""}
        label={TARGET_LABELS[target]()}
        multiline={multiline}
        pending={pending}
        onCommit={(text) => commit({ target, id, value: text })}
      />
      {saved && <SavedTick onDone={clearSaved} />}
    </span>
  );
}

/*===== Member Name =====*/
const NAME_SLOT = "\u0000";

/**
 * A member's name as it is addressed. In edit mode only the name can be typed in: «دکتر» comes from `honorific`, and the
 * message decides which side of the name it goes.
 */
export function EditableMemberName({ member }: { member: DepartmentMember }) {
  const editing = useEditing();
  if (!editing) return personName(member);

  const [before, after] = personName({ honorific: member.honorific, name: NAME_SLOT }).split(NAME_SLOT);
  return (
    <>
      {before}
      <Editable target="member.name" id={member.id} value={member.name} className="inline-block" />
      {after}
    </>
  );
}

/*===== Member Contacts =====*/
// Each stays its link. In edit mode the link holds the text to type in, and a click there edits instead of dialling.

export function MemberPhone({ member, className }: { member: DepartmentMember; className?: string }) {
  return (
    <a href={member.phone ? `tel:${member.phone}` : undefined} dir="ltr" className={className}>
      <Editable
        target="member.phone"
        id={member.id}
        value={member.phone && formatPhone(member.phone)}
        className="inline-block"
      />
    </a>
  );
}

export function MemberEmail({ member, className }: { member: DepartmentMember; className?: string }) {
  return (
    <a href={member.email ? `mailto:${member.email}` : undefined} dir="ltr" className={className}>
      {/* An address has no spaces to wrap at, and a narrow card has to hold it while it's typed. */}
      <Editable
        target="member.email"
        id={member.id}
        value={member.email}
        className="inline-block max-w-full break-all"
      />
    </a>
  );
}

/*===== Contact Button =====*/

/**
 * A faculty card's round phone or email button in edit mode. It has no text to click on, so it opens a small popup, and
 * the card keeps its shape. As with the page's other texts, Enter or clicking away saves and Esc cancels.
 */
export function EditableContactButton({
  target,
  id,
  value,
  icon: Icon,
}: {
  target: "member.phone" | "member.email";
  id: string;
  value: string | null;
  icon: LucideIcon;
}) {
  const { saved, clearSaved, commit } = useSaveField();
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const label = TARGET_LABELS[target]();

  const saveAndClose = () => {
    const text = input.current?.value.trim() ?? "";
    if (text !== (value ?? "")) commit({ target, id, value: text });
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next, details) => {
        if (next) setOpen(true);
        else if (details.reason === "escape-key") setOpen(false);
        else saveAndClose();
      }}
    >
      <PopoverTrigger
        render={
          <Button
            variant="outline-dashed"
            size="icon-sm"
            title={value || label}
            aria-label={label}
            className="relative"
          />
        }
      >
        <Icon aria-hidden className="size-4" />
        {saved && <SavedTick onDone={clearSaved} />}
      </PopoverTrigger>
      <PopoverContent side="top">
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            saveAndClose();
          }}
        >
          <PopoverTitle>{label}</PopoverTitle>
          <Input ref={input} aria-label={label} defaultValue={value ?? ""} dir="ltr" />
        </form>
      </PopoverContent>
    </Popover>
  );
}

/*===== Choice =====*/

/**
 * A value picked from a fixed list. It shows what the page shows, with the dashed edge of a text that can be changed,
 * and opens a small popup. Choosing saves at once; Esc or clicking away keeps what's there.
 */
function EditableChoice<Value extends string>({
  target,
  id,
  value,
  options,
  className,
}: {
  target: DepartmentEditTarget;
  id: string;
  value: Value | null;
  options: readonly { value: Value; label: string }[];
  className?: string;
}) {
  const { saved, clearSaved, commit } = useSaveField();
  const [open, setOpen] = useState(false);
  const label = TARGET_LABELS[target]();
  const current = options.find((option) => option.value === value)?.label;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button variant="editable" size="inline" className={cn("relative", className)} />}
        aria-label={current ? `${label}: ${current}` : label}
      >
        {current ?? <span className="opacity-60">{label}</span>}
        <ChevronDownIcon aria-hidden />
        {saved && <SavedTick onDone={clearSaved} />}
      </PopoverTrigger>
      <PopoverContent side="top" className="w-auto min-w-48">
        <PopoverTitle>{label}</PopoverTitle>
        <div className="-mx-2 flex flex-col gap-1">
          {options.map((option) => (
            <Button
              key={option.value}
              variant="ghost"
              size="sm"
              aria-pressed={option.value === value}
              className="justify-between"
              onClick={() => {
                if (option.value !== value) commit({ target, id, value: option.value });
                setOpen(false);
              }}
            >
              {option.label}
              {option.value === value && <CheckIcon data-icon="inline-end" />}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/*===== Member Rank =====*/

/** A faculty member's rank, or the choice of it while the page is edited. */
export function EditableRank({ id, rank }: { id: string; rank: AcademicRank | null }) {
  const editing = useEditing();
  if (editing) {
    return (
      <EditableChoice
        target="member.rank"
        id={id}
        value={rank}
        options={ACADEMIC_RANKS.map((value) => ({ value, label: RANK_LABELS[value]() }))}
      />
    );
  }
  return rank && RANK_LABELS[rank]();
}
