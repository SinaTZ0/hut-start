import { randomUUID } from "node:crypto";

import { z } from "zod";

import type { Database } from "#/db/client.server";
import { defineJob } from "#/lib/jobs.server";
import { deleteObjects, objectUrl, putObject } from "#/lib/storage.server";
import { FILE_MAX_BYTES, type FileFormat, fileFormatNames } from "#/lib/stored-file";
import { m } from "#/paraglide/messages";

/*===== Stored Files =====*/
// A downloadable file in our bucket. A row's url column holds its key (`file/<id>.pdf`) or, until it's moved, a link to
// another site. Upload and save are one request, so there's no table: nothing waits for a form to be saved.

const STORED_FILE_KEY = /^file\/[0-9a-f-]{36}\.[a-z]+$/;

export function isStoredFile(value: string): boolean {
  return STORED_FILE_KEY.test(value);
}

/** Where a browser gets what a row's url column holds. */
export function fileUrl(value: string): string {
  return isStoredFile(value) ? objectUrl(value) : value;
}

/*===== The Real Format =====*/
const CONTENT_TYPES: Record<FileFormat, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  zip: "application/zip",
  rar: "application/vnd.rar",
};

const startsWith = (bytes: Buffer, signature: number[]) => signature.every((byte, place) => bytes[place] === byte);

/**
 * The file's format from its first bytes. `.doc` shares its bytes with Excel and PowerPoint files, and `.docx` with zip,
 * Excel and PowerPoint ones, so for those the name says which it claims to be, and anything else is refused.
 */
function detectFormat({ bytes, name }: { bytes: Buffer; name: string }): FileFormat | null {
  const extension = name.split(".").pop()?.toLowerCase();

  // A PDF reader accepts its mark anywhere in the first kilobyte, and some of the university's files have bytes before it.
  if (bytes.subarray(0, 1024).includes("%PDF-")) return "pdf";
  if (startsWith(bytes, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07])) return "rar";
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return extension === "doc" ? "doc" : null;
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    return extension === "docx" || extension === "zip" ? extension : null;
  }
  return null;
}

/** `attachment`, so a browser saves the file instead of showing it on our domain, under the name it came with. */
function downloadHeader(name: string): string {
  const shortName = [...name].slice(-120).join("");
  const encoded = encodeURIComponent(shortName).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`);
  return `attachment; filename*=UTF-8''${encoded}`;
}

/*===== Store =====*/
export type StoredFile = { kind: "ok"; key: string; format: FileFormat } | { kind: "invalid"; message: string };

/**
 * Checks a file and puts it in the bucket. The key is new each time, so a URL never changes content and caches forever.
 *
 * @returns `invalid` with a message for the admin, when it's too big or not one of `formats`.
 * @throws When the bucket fails.
 */
export async function storeFile({
  file,
  formats,
}: {
  file: File;
  formats: readonly FileFormat[];
}): Promise<StoredFile> {
  if (file.size > FILE_MAX_BYTES) {
    return { kind: "invalid", message: m.edit_file_too_big({ max: FILE_MAX_BYTES / 1024 / 1024 }) };
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const format = detectFormat({ bytes, name: file.name });
  if (!format || !formats.includes(format)) {
    return { kind: "invalid", message: m.edit_file_unusable({ formats: fileFormatNames(formats) }) };
  }

  const key = `file/${randomUUID()}.${format}`;
  await putObject({
    key,
    body: bytes,
    contentType: CONTENT_TYPES[format],
    contentDisposition: downloadHeader(file.name),
  });
  return { kind: "ok", key, format };
}

/*===== Release =====*/
/**
 * Deletes a stored file nothing points to any more. Queued by `releaseFile`, so the request never waits on the bucket,
 * and a bucket that's down is retried (docs/backend/jobs.md). Deleting a key that's already gone is a no-op.
 */
export const discardFileJob = defineJob({
  name: "file.discard",
  schema: z.object({ key: z.string().regex(STORED_FILE_KEY) }),
  run: ({ key }) => deleteObjects({ keys: [key] }),
});

/**
 * Lets go of a file its row no longer points to: queues its deletion. Call it with the transaction that changes the row,
 * so the file is deleted only if that change commits; without one (an upload that was never saved) it's queued at once.
 * `file` is what the row's url column held, and a link to another site is left alone.
 */
export async function releaseFile({ db, file }: { db: Database; file: string }): Promise<void> {
  if (!isStoredFile(file)) return;
  await discardFileJob.enqueue({ data: { key: file }, db });
}
