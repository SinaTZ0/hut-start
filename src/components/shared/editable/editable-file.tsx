import { DownloadIcon, UploadIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { FieldError } from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "#/components/primitive/popover/popover";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { toast } from "#/components/primitive/toast/toast";
import { describeApiFailure } from "#/lib/api-error";
import { fileAccept, FILE_MAX_BYTES, type FileFormat, fileFormatNames } from "#/lib/stored-file";
import { m } from "#/paraglide/messages";
import { addressField, addressName, type EditAddress, itemAddress, useFileWrite, useValueWrite } from "./address";
import { useRefreshAfterEdit } from "./edit-mode";

/*===== Editable Files =====*/
// The controls for downloadable files. A file has no text of its own to click on, so each works from a small popup, and
// what's on the page stays where it is. A file can be renamed or replaced, never added or taken off: that changes the
// page's shape, which is the agent's work. How files are stored and checked is in docs/backend/media.md → Files.

function showSaveFailure(error: unknown) {
  const { message } = describeApiFailure({ error, fallback: m.edit_file_failed() });
  toast.add({ title: message ?? m.edit_file_failed(), type: "error" });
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
export function EditableFile({ target, label }: { target: EditAddress; label: string }) {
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
            if (picked && !tooBig(picked)) upload.mutate({ target, file: picked });
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

/*===== A File in a Row's List =====*/

/**
 * One of a row's files, in edit mode: the button the page shows, opening a popup to rename it or replace it. As with the
 * texts, Enter or clicking away saves the title and Esc cancels. Replacing saves at once. The popup closes once a save
 * succeeds: a refused title stays in its box with the reason under it.
 */
export function EditableFileItem({
  target,
  index,
  title,
  format,
}: {
  target: EditAddress;
  index: number;
  title: string;
  format: string;
}) {
  const refresh = useRefreshAfterEdit();
  const [open, setOpen] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const field = addressField(target);
  if (field.kind !== "fileList") throw new Error(`${addressName(target)} isn't a list of files`);

  const close = () => {
    setRefused(null);
    setOpen(false);
  };
  const closeAndRefresh = () => {
    close();
    return refresh();
  };
  const upload = useFileWrite({ onSuccess: closeAndRefresh, onError: showSaveFailure });
  const change = useValueWrite({
    onSuccess: closeAndRefresh,
    onError: (error) => {
      setRefused(describeApiFailure({ error, fallback: m.edit_file_failed() }).message ?? m.edit_file_failed());
      titleInput.current?.focus();
    },
  });
  const busy = upload.isPending || change.isPending;

  const saveTitle = () => {
    if (busy) return;
    const text = titleInput.current?.value.trim() ?? "";
    if (!text || text === title) return close();
    setRefused(null);
    change.mutate({ target: itemAddress({ target, index, key: "title" }), value: text });
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next, details) => {
        if (next) setOpen(true);
        else if (details.reason === "escape-key") close();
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
          aria-invalid={refused !== null}
          readOnly={change.isPending}
          placeholder={m.edit_file_title()}
          onKeyDown={(event) => {
            if (event.key === "Enter") saveTitle();
          }}
        />
        <FieldError>{refused}</FieldError>
        <FileLimits formats={field.formats} />
        <Button variant="outline" size="sm" disabled={busy} onClick={() => fileInput.current?.click()}>
          {upload.isPending && <Spinner data-icon="inline-start" />}
          {m.edit_file_choose_new()}
        </Button>
        <input
          ref={fileInput}
          type="file"
          aria-label={m.edit_file_choose_new()}
          accept={fileAccept(field.formats)}
          className="sr-only"
          onChange={(event) => {
            const picked = event.target.files?.[0];
            event.target.value = "";
            if (picked && !tooBig(picked)) upload.mutate({ target, index, file: picked });
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
