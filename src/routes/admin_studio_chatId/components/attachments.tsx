import { useQuery } from "@tanstack/react-query";
import { FileTextIcon, ImageIcon, XIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { fileSizeLabel } from "#/components/shared/article/content";
import { client } from "#/orpc/client";
import { ATTACHMENTS, attachmentKind, isImage, type MessageAttachment } from "#/orpc/studio/attachments";
import { m } from "#/paraglide/messages";

/*===== Attachments =====*/
// Ported from the prototype (`../sdk-page-builder/src/routes/home/attachments.tsx`): the files waiting in the
// composer, and those of sent messages.

/*------ Chip ------*/

/** A file as a chip: a square preview (an image, or an icon), its name and a line under it, and maybe a button. */
function FileChip({
  media,
  name,
  meta,
  metaTitle,
  action,
}: {
  media: ReactNode;
  name: string;
  meta: string;
  metaTitle?: string;
  action?: ReactNode;
}) {
  return (
    <span className="relative inline-flex max-w-56 min-w-0 items-center gap-2 rounded-md border bg-card py-1 ps-1 pe-2 text-caption has-[button]:pe-0.5">
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-muted text-muted-foreground [&>img]:size-full [&>img]:object-cover [&>svg]:size-4"
      >
        {media}
      </span>
      <span className="flex min-w-0 flex-col">
        <span title={name} className="min-w-0 truncate font-semibold">
          {name}
        </span>
        <span title={metaTitle} dir="auto" className="min-w-0 truncate text-muted-foreground">
          {meta}
        </span>
      </span>
      {action}
    </span>
  );
}

/*===== Checks =====*/

/** Why `file` can't be attached, or `undefined` when it can. The server checks again; this says why before sending. */
function checkFile(file: File): string | undefined {
  const kind = attachmentKind(file);
  if (kind === undefined) return m.studio_attachment_type({ name: file.name });
  if (file.size > ATTACHMENTS.maxBytes) {
    return m.studio_attachment_file_too_large({ name: file.name, max: ATTACHMENTS.maxBytes / 1_000_000 });
  }
  return undefined;
}

/*===== Image Scaling =====*/

/**
 * A copy of image `file` within the model's limits (`ATTACHMENTS.modelImageMaxSide`, `modelImageMaxBytes`), or
 * `undefined` when it is within them already; the clone gets the original. PNGs stay PNG unless that is still too
 * large; others become JPEG. A GIF is never re-encoded (its frames would go): one too large is refused by the server.
 */
export async function scaleForModel(file: File): Promise<File | undefined> {
  if (file.type === "image/gif") return undefined;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, ATTACHMENTS.modelImageMaxSide / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= ATTACHMENTS.modelImageMaxBytes) {
    bitmap.close();
    return undefined;
  }

  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let blob = await canvas.convertToBlob({
    type: file.type === "image/png" ? "image/png" : "image/jpeg",
    quality: 0.85,
  });
  if (blob.size > ATTACHMENTS.modelImageMaxBytes)
    blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.8 });
  return new File([blob], file.name, { type: blob.type });
}

/*===== Draft Attachments =====*/

/**
 * A file waiting in the composer. Images carry an object URL for their preview, revoked when the file goes.
 * `screenshot`: a part of the preview the admin selected, which goes to the model only (the bridge doesn't save it).
 */
export type DraftFile = { id: string; file: File; screenshot?: boolean; preview?: string };

/**
 * The files waiting to be sent with the next message. Previews of files removed, or left unsent when the chat closes,
 * are revoked; a sent file's preview is kept, as the message shows it until the box's events have it.
 */
export function useDraftFiles() {
  const [files, setFiles] = useState<DraftFile[]>([]);
  const [error, setError] = useState<string>();

  const latest = useRef(files);
  useEffect(() => {
    latest.current = files;
  }, [files]);
  useEffect(() => () => latest.current.forEach((entry) => entry.preview && URL.revokeObjectURL(entry.preview)), []);

  return {
    files,
    /** Why the last files couldn't be added or sent, until the next change. */
    error,
    setError,
    /** Adds what can be attached of `list`; the rest is named in `error`. */
    add: (list: FileList | File[], { screenshot }: { screenshot?: boolean } = {}) => {
      const added: DraftFile[] = [];
      const errors: string[] = [];
      for (const file of list) {
        const reason =
          files.length + added.length >= ATTACHMENTS.maxFiles
            ? m.studio_attachment_too_many({ max: ATTACHMENTS.maxFiles })
            : checkFile(file);
        if (reason) {
          if (!errors.includes(reason)) errors.push(reason);
          continue;
        }
        const preview = attachmentKind(file) === "image" ? URL.createObjectURL(file) : undefined;
        added.push({ id: crypto.randomUUID(), file, screenshot, preview });
      }
      setFiles((current) => [...current, ...added]);
      setError(errors.length > 0 ? errors.join(" ") : undefined);
    },
    remove: (id: string) => {
      const entry = files.find((candidate) => candidate.id === id);
      if (entry?.preview) URL.revokeObjectURL(entry.preview);
      setFiles((current) => current.filter((candidate) => candidate.id !== id));
      setError(undefined);
    },
    /** Takes `sent` out of the draft: they went with a message. */
    sent: (sent: DraftFile[]) => setFiles((current) => current.filter((entry) => !sent.includes(entry))),
  };
}

export type DraftFiles = ReturnType<typeof useDraftFiles>;

/** The files in the composer, each with a button that removes it. */
export function DraftAttachments({ files, onRemove }: { files: DraftFile[]; onRemove: (id: string) => void }) {
  return (
    <ul aria-label={m.studio_attached_files()} className="flex min-w-0 flex-wrap gap-2">
      {files.map(({ id, file, screenshot, preview }) => (
        <li key={id} className="min-w-0">
          <FileChip
            media={preview ? <img src={preview} alt="" /> : <FileTextIcon />}
            name={file.name}
            meta={screenshot ? m.studio_screenshot() : fileSizeLabel(file.size)}
            action={
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={m.studio_remove_file({ name: file.name })}
                onClick={() => onRemove(id)}
              >
                <XIcon />
              </Button>
            }
          />
        </li>
      ))}
    </ul>
  );
}

/*===== Message Attachments =====*/

/**
 * The files of a sent message: images as pictures (the app's copies, from `studio.attachment`), other files as chips
 * with where they were saved. An attachment with a `preview` is the composer's own, on a message the box's events
 * don't have yet.
 */
export function MessageAttachments({
  chatId,
  attachments,
}: {
  chatId: string;
  attachments: (MessageAttachment & { preview?: string })[];
}) {
  return (
    <ul aria-label={m.studio_attached_files()} className="flex min-w-0 flex-wrap gap-2">
      {attachments.map((attachment) => (
        <li key={attachment.id} className="min-w-0">
          {isImage(attachment) ? (
            <AttachedImage chatId={chatId} attachment={attachment} />
          ) : (
            <FileChip
              media={<FileTextIcon />}
              name={attachment.name}
              meta={attachment.path ?? m.studio_attachment_sending()}
              metaTitle={attachment.path}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * An attached image, fetched once and shown from an object URL (or the composer's own preview while it's sent). Never
 * revoked: a sent message's image never changes, the chat may show it again after a reconnect, and the blob is held
 * once either way.
 */
function AttachedImage({
  chatId,
  attachment,
}: {
  chatId: string;
  attachment: MessageAttachment & { preview?: string };
}) {
  const image = useQuery({
    queryKey: ["studio", "attachment", chatId, attachment.id],
    queryFn: async ({ signal }) =>
      URL.createObjectURL(await client.studio.attachment({ id: chatId, attachmentId: attachment.id }, { signal })),
    enabled: attachment.preview === undefined,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const url = attachment.preview ?? image.data;

  if (!url) {
    return (
      <FileChip
        media={<ImageIcon />}
        name={attachment.name}
        meta={image.isError ? m.studio_attachment_load_failed() : m.common_loading()}
      />
    );
  }
  return (
    // Opens the full image in a new tab: the thumbnail is cropped.
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      title={attachment.path ?? attachment.name}
      className="block rounded-md outline-ring focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <img src={url} alt={attachment.name} className="max-h-28 max-w-full rounded-md border object-cover" />
      <span className="sr-only"> {m.common_new_tab()}</span>
    </a>
  );
}
