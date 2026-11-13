import { useMutation } from "@tanstack/react-query";
import { DownloadIcon, PlusIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { useRef, useState } from "react";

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
import type { FileListTarget, FileTarget, ListTarget } from "#/orpc/edit/fields";
import { m } from "#/paraglide/messages";
import { baseLocale, getLocale } from "#/paraglide/runtime";
import { addressField, addressName, type EditAddress, itemAddress, useFileWrite, useValueWrite } from "./address";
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

/** A row's only file, in edit mode: a button that opens a popup to choose another. Choosing saves at once. */
export function EditableFile({
  target,
  id,
  label,
}: {
  target: EditAddress<FileTarget>;
  /** The row, for a per-table target. */
  id?: string;
  label: string;
}) {
  const refresh = useRefreshAfterEdit();
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const field = addressField(target);
  if (field.kind !== "file") throw new Error(`${addressName(target)} isn't a file`);

  const upload = useFileWrite({
    onSuccess: () => {
      setOpen(false);
      return refresh();
    },
    onError: showSaveFailure,
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="edit-outline" size="sm" />}>
        <UploadIcon data-icon="inline-start" />
        {label}
      </PopoverTrigger>
      <PopoverContent side="top" className="w-auto edit-popup">
        <PopoverTitle>{field.label()}</PopoverTitle>
        <FileLimits formats={field.formats} />
        <Button variant="outline" size="sm" disabled={upload.isPending} onClick={() => input.current?.click()}>
          {upload.isPending && <Spinner data-icon="inline-start" />}
          {m.edit_file_choose()}
        </Button>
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

/*===== A File in a Row's List =====*/

/**
 * One of a row's files, in edit mode: the button the page shows, opening a popup to rename it, replace it or take it off.
 * As with the texts, Enter or clicking away saves the title and Esc cancels. Replacing and taking off save at once.
 */
export function EditableFileItem({
  target,
  titleTarget,
  id,
  index,
  title,
  format,
}: {
  target: EditAddress<FileListTarget>;
  /** A per-table target's titles; a stored page's are each file's `title`. */
  titleTarget?: ListTarget;
  /** The row, for a per-table target. */
  id?: string;
  index: number;
  title: string;
  format: string;
}) {
  const refresh = useRefreshAfterEdit();
  const [open, setOpen] = useState(false);
  const titleInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const field = addressField(target);
  if (field.kind !== "fileList") throw new Error(`${addressName(target)} isn't a list of files`);

  const close = () => {
    setOpen(false);
    return refresh();
  };
  const upload = useFileWrite({ onSuccess: close, onError: showSaveFailure });
  const change = useValueWrite({ onSuccess: close, onError: showSaveFailure });
  const busy = upload.isPending || change.isPending;

  const saveTitle = () => {
    const text = titleInput.current?.value.trim() ?? "";
    if (!text || text === title) return setOpen(false);
    if (typeof target === "string") {
      if (titleTarget) change.mutate({ target: titleTarget, id, index, value: text });
    } else change.mutate({ target: itemAddress({ target, index, key: "title" }), value: text });
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next, details) => {
        if (next) setOpen(true);
        else if (details.reason === "escape-key") setOpen(false);
        else saveTitle();
      }}
    >
      <PopoverTrigger render={<Button variant="edit-outline" size="sm" />}>
        <DownloadIcon data-icon="inline-start" />
        {title}
        <span dir="ltr" className="text-xs text-muted-foreground">
          {format.toUpperCase()}
        </span>
      </PopoverTrigger>
      <PopoverContent side="top" className="w-72 edit-popup">
        <PopoverTitle>{field.label()}</PopoverTitle>
        <Input
          ref={titleInput}
          defaultValue={title}
          aria-label={m.edit_file_title()}
          placeholder={m.edit_file_title()}
          onKeyDown={(event) => {
            if (event.key === "Enter") saveTitle();
          }}
        />
        <FileLimits formats={field.formats} />
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={busy} onClick={() => fileInput.current?.click()}>
            {upload.isPending && <Spinner data-icon="inline-start" />}
            {m.edit_file_choose_new()}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={busy}
            onClick={() => change.mutate({ target, id, index, value: "" })}
          >
            {m.edit_file_remove()}
          </Button>
        </div>
        <input
          ref={fileInput}
          type="file"
          aria-label={m.edit_file_choose_new()}
          accept={fileAccept(field.formats)}
          className="sr-only"
          onChange={(event) => {
            const picked = event.target.files?.[0];
            event.target.value = "";
            if (picked && !tooBig(picked)) upload.mutate({ target, id, index, file: picked });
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
export function AddFile(props: AddFileProps) {
  const editing = useEditing();
  return editing && getLocale() === baseLocale ? <AddFileControl {...props} /> : null;
}

type AddFileProps = {
  formats: readonly FileFormat[];
  label: string;
  /** What the title box asks for: a file's title, or a whole row's. */
  titleLabel: string;
  /** A small plus beside a row's files, instead of a button with its label under a list. */
  iconOnly?: boolean;
  add: (input: { title: string; file: File }) => Promise<unknown>;
};

function AddFileControl({ formats, label, titleLabel, iconOnly = false, add }: AddFileProps) {
  const refresh = useRefreshAfterEdit();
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
      {iconOnly ? (
        <PopoverTrigger render={<Button variant="edit-outline" size="icon-sm" aria-label={label} title={label} />}>
          <PlusIcon aria-hidden />
        </PopoverTrigger>
      ) : (
        <PopoverTrigger render={<Button variant="edit-outline" size="sm" />}>
          <PlusIcon data-icon="inline-start" />
          {label}
        </PopoverTrigger>
      )}
      <PopoverContent side="top" className="w-72 edit-popup">
        <PopoverTitle>{label}</PopoverTitle>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (file && title.trim()) adding.mutate({ title, file });
          }}
        >
          <Input
            value={title}
            aria-label={titleLabel}
            placeholder={titleLabel}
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
