import { useMutation } from "@tanstack/react-query";
import { CameraIcon, CheckIcon, ChevronDownIcon, type LucideIcon, PlusIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { Input } from "#/components/primitive/input/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "#/components/primitive/popover/popover";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { toast } from "#/components/primitive/toast/toast";
import { describeApiFailure } from "#/lib/api-error";
import { personName } from "#/lib/university/people";
import { formatPhone } from "#/lib/university/phone";
import { cn } from "#/lib/utils";
import { orpc } from "#/orpc/client";
import { MEDIA_ACCEPTED_TYPES } from "#/orpc/media/constants";
import type { Honorific } from "#/orpc/department/constants";
import type { ChoiceTarget, ListTarget, PhotoTarget, ReferenceTarget, TypedTarget } from "#/orpc/edit/fields";
import { m } from "#/paraglide/messages";
import { baseLocale, getLocale } from "#/paraglide/runtime";
import { addressField, addressName, type EditAddress, useValueWrite } from "./address";
import { useEditing, useRefreshAfterEdit } from "./edit-mode";
import { EditableText } from "./editable-text";

/*===== Editable Values =====*/
// The controls a page puts around its values. Which control is decided by what the page shows: text on screen is typed
// in place, and a value with no text of its own opens a small popup. Outside edit mode each is only the value, so
// visitors get the same page as ever. What a value may hold is declared once, in its field: a page's content schema
// (`src/lib/content/field.ts`), or a per-table field (`src/orpc/edit/`) on the pages not moved to the store yet. Each
// control takes either as `target` (`address.ts`); a per-table one also takes its row's `id`.

/*------ Saving ------*/

function useSaveField() {
  const refresh = useRefreshAfterEdit();
  const [saved, setSaved] = useState(false);
  const save = useValueWrite({
    // Returned, so `isPending` lasts until the page has the new value and the typed text can give way to it.
    onSuccess: () => {
      setSaved(true);
      return refresh();
    },
    onError: (error) => {
      const { message } = describeApiFailure({ error, fallback: m.edit_failed() });
      toast.add({ title: message ?? m.edit_failed(), type: "error" });
    },
  });

  return {
    saved,
    pending: save.isPending,
    clearSaved: () => setSaved(false),
    commit: (input: { target: EditAddress; id?: string; value: string; index?: number }) => {
      setSaved(false);
      save.mutate(input);
    },
  };
}

function SavedTick({ onDone }: { onDone: () => void }) {
  return (
    <output
      onAnimationEnd={onDone}
      className="absolute -end-2 -top-2 grid size-5 animate-out place-items-center rounded-full bg-edit text-edit-foreground delay-1000 duration-500 fade-out-0 fill-mode-forwards"
    >
      <CheckIcon aria-hidden className="size-3.5" />
      <span className="sr-only">{m.edit_saved()}</span>
    </output>
  );
}

/*===== In Place =====*/

type EditableProps = {
  target: EditAddress<TypedTarget>;
  /** The row the value is on, for a per-table target. */
  id?: string;
  value: string | null;
  /** Sits in the text around it with `inline-block`; a block of its own otherwise. */
  className?: string;
};

/** A value shown as text, typed in place. */
export function Editable(props: EditableProps) {
  const editing = useEditing();
  return editing ? <EditableField {...props} /> : props.value;
}

function EditableField({ target, id, value, className }: EditableProps) {
  const { saved, pending, clearSaved, commit } = useSaveField();
  const field = addressField(target);

  return (
    <span className={cn("relative block", className)}>
      <EditableText
        value={value ?? ""}
        label={field.label()}
        multiline={field.kind === "text" && field.multiline}
        pending={pending}
        onCommit={(text) => commit({ target, id, value: text })}
      />
      {saved && <SavedTick onDone={clearSaved} />}
    </span>
  );
}

/*===== List of Texts =====*/

/** One text in a list, typed in place. Emptying it takes it off the list, in Persian; in another language, its translation. */
export function EditableListItem({
  target,
  id,
  index,
  value,
  className,
}: {
  target: EditAddress<ListTarget>;
  id?: string;
  index: number;
  value: string;
  className?: string;
}) {
  const editing = useEditing();
  return editing ? <ListItemField target={target} id={id} index={index} value={value} className={className} /> : value;
}

function ListItemField({
  target,
  id,
  index,
  value,
  className,
}: {
  target: EditAddress<ListTarget>;
  id?: string;
  index: number;
  value: string;
  className?: string;
}) {
  const { saved, pending, clearSaved, commit } = useSaveField();

  return (
    <span className={cn("relative block", className)}>
      <EditableText
        value={value}
        label={addressField(target).label()}
        pending={pending}
        onCommit={(text) => commit({ target, id, index, value: text })}
      />
      {saved && <SavedTick onDone={clearSaved} />}
    </span>
  );
}

/**
 * A button that becomes a new text to type at the end of a list. Leaving it empty adds nothing. Only in edit mode and on
 * the Persian page, because a new item needs the text every language falls back to.
 */
export function AddListItem({
  target,
  id,
  count,
  className,
}: {
  target: EditAddress<ListTarget>;
  id?: string;
  count: number;
  className?: string;
}) {
  const editing = useEditing();
  return editing && getLocale() === baseLocale ? (
    <AddListItemControl target={target} id={id} count={count} className={className} />
  ) : null;
}

function AddListItemControl({
  target,
  id,
  count,
  className,
}: {
  target: EditAddress<ListTarget>;
  id?: string;
  count: number;
  className?: string;
}) {
  const refresh = useRefreshAfterEdit();
  const [adding, setAdding] = useState(false);
  const field = addressField(target);
  const add = useValueWrite({
    onSuccess: refresh,
    onError: (error) => {
      const { message } = describeApiFailure({ error, fallback: m.edit_failed() });
      toast.add({ title: message ?? m.edit_failed(), type: "error" });
    },
    onSettled: () => setAdding(false),
  });

  if (!adding) {
    return (
      <Button variant="edit-outline" size="sm" className={className} onClick={() => setAdding(true)}>
        <PlusIcon data-icon="inline-start" />
        {field.kind === "textList" && field.addLabel?.()}
      </Button>
    );
  }

  return (
    <EditableText
      value=""
      label={field.label()}
      focusOnMount
      pending={add.isPending}
      className={className}
      onCommit={(text) => add.mutate({ target, id, index: count, value: text })}
      onLeaveUnchanged={() => setAdding(false)}
    />
  );
}

/*===== Phone and Email =====*/
// Each stays its link. In edit mode the link holds the text to type in, and a click there edits instead of dialling.

export function EditablePhone({
  target,
  id,
  value,
  className,
}: {
  target: EditAddress<TypedTarget>;
  id?: string;
  /** The stored digits. */
  value: string | null;
  className?: string;
}) {
  return (
    <a href={value ? `tel:${value}` : undefined} dir="ltr" className={className}>
      <Editable target={target} id={id} value={value && formatPhone(value)} className="inline-block" />
    </a>
  );
}

export function EditableEmail({
  target,
  id,
  value,
  className,
}: {
  target: EditAddress<TypedTarget>;
  id?: string;
  value: string | null;
  className?: string;
}) {
  return (
    <a href={value ? `mailto:${value}` : undefined} dir="ltr" className={className}>
      {/* An address has no spaces to wrap at, and a narrow card has to hold it while it's typed. */}
      <Editable target={target} id={id} value={value} className="inline-block max-w-full break-all" />
    </a>
  );
}

/*===== Person's Name =====*/

/**
 * A person's name as it is addressed. In edit mode the name is typed in place and the title before it, «دکتر», is
 * chosen: it's a fixed choice stored apart, and the English page's message doesn't always show it.
 */
export function EditablePersonName({
  target,
  honorificTarget,
  id,
  person,
}: {
  target: EditAddress<TypedTarget>;
  honorificTarget: EditAddress<ChoiceTarget>;
  id?: string;
  person: { honorific: Honorific | null; name: string };
}) {
  const editing = useEditing();
  if (!editing) return personName(person);

  return (
    <>
      <EditableChoice target={honorificTarget} id={id} value={person.honorific} className="me-1.5" />
      <Editable target={target} id={id} value={person.name} className="inline-block" />
    </>
  );
}

/*===== In a Popup =====*/

/**
 * A value the page shows only as an icon button, in edit mode. It has no text to click on, so it opens a small popup,
 * and the page keeps its shape. As with the texts, Enter or clicking away saves and Esc cancels.
 */
export function EditableInPopup({
  target,
  id,
  value,
  icon: Icon,
}: {
  target: EditAddress<TypedTarget>;
  id?: string;
  value: string | null;
  icon: LucideIcon;
}) {
  const { saved, clearSaved, commit } = useSaveField();
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const label = addressField(target).label();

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
            variant="edit-outline"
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
      <PopoverContent side="top" className="edit-popup">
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

/*===== Photo =====*/

/**
 * A button in the corner of a photo while the page is edited, with a popup to upload a new one or take it off. Replacing
 * or removing deletes the old file. Sits in a `relative` frame.
 */
export function EditablePhoto({
  target,
  id,
  hasPhoto,
}: {
  target: EditAddress<PhotoTarget>;
  id?: string;
  hasPhoto: boolean;
}) {
  const editing = useEditing();
  return editing ? <PhotoControl target={target} id={id} hasPhoto={hasPhoto} /> : null;
}

function PhotoControl({ target, id, hasPhoto }: { target: EditAddress<PhotoTarget>; id?: string; hasPhoto: boolean }) {
  const { saved, pending, clearSaved, commit } = useSaveField();
  const [open, setOpen] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const label = addressField(target).label();
  const upload = useMutation(
    orpc.media.upload.mutationOptions({
      onSuccess: (media) => {
        commit({ target, id, value: media.id });
        setOpen(false);
      },
      onError: (error) => {
        const { message, fields } = describeApiFailure({ error, fallback: m.edit_failed() });
        toast.add({ title: fields.file ?? message ?? m.edit_failed(), type: "error" });
      },
    }),
  );
  const busy = upload.isPending || pending;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="edit"
            size="icon-xs"
            aria-label={label}
            title={label}
            className="absolute start-1 bottom-1 z-10"
          />
        }
      >
        {busy ? <Spinner /> : <CameraIcon aria-hidden />}
        {saved && <SavedTick onDone={clearSaved} />}
      </PopoverTrigger>
      <PopoverContent side="top" className="w-auto edit-popup">
        <PopoverTitle>{label}</PopoverTitle>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={busy} onClick={() => file.current?.click()}>
            {m.edit_photo_choose()}
          </Button>
          {hasPhoto && (
            <Button
              variant="destructive"
              size="sm"
              disabled={busy}
              onClick={() => {
                commit({ target, id, value: "" });
                setOpen(false);
              }}
            >
              {m.edit_photo_remove()}
            </Button>
          )}
        </div>
        <input
          ref={file}
          type="file"
          aria-label={label}
          accept={MEDIA_ACCEPTED_TYPES}
          className="sr-only"
          onChange={(event) => {
            const picked = event.target.files?.[0];
            event.target.value = "";
            if (picked) upload.mutate({ kind: "portrait", file: picked });
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

/*===== Choice =====*/

/**
 * A value picked from its field's fixed list. It shows the value's own label, with the dashed edge of a text that can be
 * changed, and opens a small popup. Choosing saves at once; Esc or clicking away keeps what's there.
 */
export function EditableChoice({
  target,
  id,
  value,
  className,
}: {
  target: EditAddress<ChoiceTarget>;
  id?: string;
  value: string | null;
  className?: string;
}) {
  const editing = useEditing();
  const field = addressField(target);
  if (field.kind !== "choice") throw new Error(`${addressName(target)} isn't a choice`);
  const current = field.options.find((option) => option.value === value)?.label();

  return editing ? (
    <ChoiceControl
      target={target}
      id={id}
      value={value}
      current={current}
      label={field.label()}
      options={[
        ...field.options.map((option) => ({ value: option.value, label: option.label() })),
        ...(field.noneLabel ? [{ value: "", label: field.noneLabel() }] : []),
      ]}
      className={className}
    />
  ) : (
    current
  );
}

/**
 * Another row picked from a list the page supplies. It keeps what the page shows there (`children`), and only in edit
 * mode does that become a popup.
 */
export function EditableReference({
  target,
  id,
  value,
  options,
  children,
}: {
  target: EditAddress<ReferenceTarget>;
  id?: string;
  value: string | null;
  options: { value: string; label: string }[];
  children: string;
}) {
  const editing = useEditing();
  return editing ? (
    <ChoiceControl
      target={target}
      id={id}
      value={value}
      current={children}
      label={addressField(target).label()}
      options={options}
    />
  ) : (
    children
  );
}

function ChoiceControl({
  target,
  id,
  value,
  current,
  label,
  options,
  className,
}: {
  target: EditAddress;
  id?: string;
  value: string | null;
  current: string | undefined;
  label: string;
  options: { value: string; label: string }[];
  className?: string;
}) {
  const { saved, clearSaved, commit } = useSaveField();
  const [open, setOpen] = useState(false);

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
      <PopoverContent side="top" className="w-auto min-w-48 edit-popup">
        <PopoverTitle>{label}</PopoverTitle>
        <div className="-mx-2 flex flex-col gap-1">
          {options.map((option) => {
            const chosen = option.value === (value ?? "");
            return (
              <Button
                key={option.value}
                variant="ghost"
                size="sm"
                aria-pressed={chosen}
                className="justify-between"
                onClick={() => {
                  if (!chosen) commit({ target, id, value: option.value });
                  setOpen(false);
                }}
              >
                {option.label}
                {chosen && <CheckIcon data-icon="inline-end" className="text-edit" />}
              </Button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
