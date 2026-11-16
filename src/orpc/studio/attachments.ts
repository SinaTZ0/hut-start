/*===== Attachments =====*/
// What a studio message can carry, ported from the prototype (`../sdk-page-builder/src/chat/attachments.ts`).
// Browser-safe: the composer checks these before sending, the server again on receipt.
//
// The admin's files are saved in the box's clone (`public/uploads/`, by the bridge), so the agent can read them; images
// also go to the model, so it sees them. The app keeps its own copy of each (`studio_attachment`), so the chat shows
// them whatever the box's state.

export const ATTACHMENTS = {
  maxFiles: 5,
  /** One file at most, as the admin attached it. */
  maxBytes: 10_000_000,
  /**
   * A message's files at most, scaled copies included: under the server's 22 MB request cap (`deploy/Caddyfile`), and
   * the bridge's.
   */
  maxMessageBytes: 20_000_000,
  /** The images the model reads, by MIME type (DeepSeek's). */
  imageTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"],
  /**
   * DeepSeek's limits for one image: the browser sends a scaled-down copy for the model when the original is larger,
   * and the original is saved as it is.
   */
  modelImageMaxBytes: 4_718_592,
  modelImageMaxSide: 2000,
  /** Other files, by extension (the browser's type for them varies): text the agent reads. */
  fileExtensions: [".txt", ".md", ".html", ".htm", ".css", ".json", ".csv", ".xml", ".yaml", ".yml", ".svg"],
} as const;

/** What a file is sent as: an image the model sees, or a file it reads from the clone; `undefined`: not taken. */
export function attachmentKind(file: { name: string; type: string }): "image" | "file" | undefined {
  if ((ATTACHMENTS.imageTypes as readonly string[]).includes(file.type)) return "image";
  const name = file.name.toLowerCase();
  if (ATTACHMENTS.fileExtensions.some((extension) => name.endsWith(extension))) return "file";
  return undefined;
}

/** What the file input accepts: the types `attachmentKind()` takes. */
export const ACCEPT = [...ATTACHMENTS.imageTypes, ...ATTACHMENTS.fileExtensions].join(",");

/** An attachment's id: 12 lowercase letters and digits, what the bridge's `turn.attachments` event names it by. */
export const ATTACHMENT_ID_PATTERN = /^[a-z0-9]{12}$/;

/** An attachment as the chat shows it (the bridge's `turn.attachments` event). */
export type MessageAttachment = {
  id: string;
  name: string;
  mimeType: string;
  /** Where it was saved in the clone. */
  path?: string;
};

/** Whether the chat can show it as a picture. */
export const isImage = (attachment: { mimeType: string }) =>
  (ATTACHMENTS.imageTypes as readonly string[]).includes(attachment.mimeType);
