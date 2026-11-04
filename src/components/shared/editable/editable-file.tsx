import { useMutation } from "@tanstack/react-query";
import { type LucideIcon, PlusIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { useId, useRef, useState } from "react";

import { Button } from "#/components/primitive/button/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/primitive/dialog/dialog";
import { Input } from "#/components/primitive/input/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "#/components/primitive/popover/popover";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { toast } from "#/components/primitive/toast/toast";
import { describeApiFailure } from "#/lib/api-error";
import { fileAccept, FILE_MAX_BYTES, type FileFormat, fileFormatNames } from "#/lib/stored-file";
import { orpc } from "#/orpc/client";
import { editFieldOf, type FileTarget } from "#/orpc/edit/fields";
import { m } from "#/paraglide/messages";
import { baseLocale, getLocale } from "#/paraglide/runtime";
import { useEditing, useRefreshAfterEdit } from "./edit-mode";

/*===== Editable Files =====*/
// The controls for downloadable files. A file has no text of its own to click on, so each works from a small popup, and
// what's on the page stays where it is. How files are stored and checked is in docs/backend/media.md → Files.

function showFailure({ error, fallback }: { error: unknown; fallback: string }) {
  const { message } = describeApiFailure({ error, fallback });
  toast.add({ title: message ?? fallback, type: "error" });
}

function showSaveFailure(error: unknown) {
  showFailure({ error, fallback: m.edit_file_failed() });
}

/** A file that's too big would be cut off by the proxy with no message of ours, so it's stopped here too. */
function tooBig(file: File): boolean {
  if (file.size <= FILE_MAX_BYTES) return false;
  toast.add({ title: m.edit_file_too_big({ max: FILE_MAX_BYTES / 1024 / 1024 }), type: "error" });
  return true;
}

function FileLimits({ formats }: { formats: readonly FileFormat[] }) {
  return (
    <p className="text-body-sm text-muted-foreground">
      {m.edit_file_limits({ formats: fileFormatNames(formats), max: FILE_MAX_BYTES / 1024 / 1024 })}
    </p>
  );
}

/*===== Change a File =====*/

/**
 * A row's file, in edit mode: a button that opens a popup to choose another. Choosing saves at once, and the old file is
 * deleted. A file the row can do without can also be taken off, and a missing one still shows its button.
 */
export function EditableFile({
  target,
  id,
  hasFile,
  label,
  icon: Icon = UploadIcon,
}: {
  target: FileTarget;
  id: string;
  hasFile: boolean;
  label: string;
  icon?: LucideIcon;
}) {
  const refresh = useRefreshAfterEdit();
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const field = editFieldOf(target);
  if (field.kind !== "file") throw new Error(`${target} isn't a file`);

  const close = () => {
    setOpen(false);
    return refresh();
  };
  const upload = useMutation(orpc.edit.file.mutationOptions({ onSuccess: close, onError: showSaveFailure }));
  const clear = useMutation(orpc.edit.field.mutationOptions({ onSuccess: close, onError: showSaveFailure }));
  const busy = upload.isPending || clear.isPending;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="edit-outline" size="sm" />}>
        {hasFile ? <Icon data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
        {label}
      </PopoverTrigger>
      <PopoverContent side="top" className="w-auto edit-popup">
        <PopoverTitle>{field.label()}</PopoverTitle>
        <FileLimits formats={field.formats} />
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
            {upload.isPending && <Spinner data-icon="inline-start" />}
            {m.edit_file_choose()}
          </Button>
          {hasFile && !field.required && (
            <Button
              variant="destructive"
              size="sm"
              disabled={busy}
              onClick={() => clear.mutate({ target, id, value: "" })}
            >
              {m.edit_file_remove()}
            </Button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          aria-label={field.label()}
          accept={fileAccept(field.formats)}
          className="sr-only"
          onChange={(event) => {
            const picked = event.target.files?.[0];
            event.target.value = "";
            if (picked && !tooBig(picked)) upload.mutate({ target, id, file: picked });
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

/*===== Add a File =====*/

/**
 * A button for a new file row at the end of a list, with a popup for its title and its file. Only on the Persian page: a
 * new row needs the text every language falls back to. `add` is the feature's own write.
 */
export function AddFile({
  formats,
  add,
}: {
  formats: readonly FileFormat[];
  add: (input: { title: string; file: File }) => Promise<unknown>;
}) {
  const editing = useEditing();
  return editing && getLocale() === baseLocale ? <AddFileControl formats={formats} add={add} /> : null;
}

function AddFileControl({
  formats,
  add,
}: {
  formats: readonly FileFormat[];
  add: (input: { title: string; file: File }) => Promise<unknown>;
}) {
  const refresh = useRefreshAfterEdit();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const adding = useMutation({
    mutationFn: add,
    onSuccess: () => {
      setOpen(false);
      setTitle("");
      setFile(null);
      return refresh();
    },
    onError: (error) => showFailure({ error, fallback: m.edit_file_add_failed() }),
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="edit-outline" size="sm" />}>
        <PlusIcon data-icon="inline-start" />
        {m.edit_file_add()}
      </PopoverTrigger>
      <PopoverContent side="top" className="w-72 edit-popup">
        <PopoverTitle>{m.edit_file_add()}</PopoverTitle>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (file && title.trim()) adding.mutate({ title, file });
          }}
        >
          <Input
            id={titleId}
            value={title}
            aria-label={m.edit_file_title()}
            placeholder={m.edit_file_title()}
            onChange={(event) => setTitle(event.target.value)}
          />
          <FileLimits formats={formats} />
          <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
            <UploadIcon data-icon="inline-start" />
            <span className="truncate">{file ? file.name : m.edit_file_choose()}</span>
          </Button>
          <input
            ref={input}
            type="file"
            aria-label={m.edit_file_choose()}
            accept={fileAccept(formats)}
            className="sr-only"
            onChange={(event) => {
              const picked = event.target.files?.[0];
              event.target.value = "";
              if (picked && !tooBig(picked)) setFile(picked);
            }}
          />
          <Button type="submit" variant="edit" size="sm" disabled={!file || !title.trim() || adding.isPending}>
            {adding.isPending && <Spinner data-icon="inline-start" />}
            {m.edit_file_add_confirm()}
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}

/*===== Remove a File =====*/

/**
 * Asks first: there's no undo, and the file itself goes. `remove` is the feature's own write, and `details` says what
 * else goes with the row, where more does.
 */
export function RemoveFile({
  name,
  details,
  remove,
}: {
  name: string;
  details?: string;
  remove: () => Promise<unknown>;
}) {
  const refresh = useRefreshAfterEdit();
  const [open, setOpen] = useState(false);
  const removing = useMutation({
    mutationFn: remove,
    onSuccess: refresh,
    onError: (error) => {
      showFailure({ error, fallback: m.edit_file_remove_failed() });
      setOpen(false);
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="edit" size="icon-sm" aria-label={m.edit_file_remove_label({ name })} />}>
        <Trash2Icon />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{m.edit_file_remove_title({ name })}</DialogTitle>
          <DialogDescription>{details ?? m.edit_file_remove_details()}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>{m.edit_file_remove_cancel()}</DialogClose>
          <Button variant="destructive" disabled={removing.isPending} onClick={() => removing.mutate()}>
            {m.edit_file_remove_confirm()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
