/*===== Stored Files =====*/
// Browser-safe values shared by the upload controls and the server. See docs/backend/media.md → Files.

export const FILE_FORMATS = ["pdf", "doc", "docx", "zip", "rar"] as const;

export type FileFormat = (typeof FILE_FORMATS)[number];

export const FILE_MAX_BYTES = 20 * 1024 * 1024;

/** Each upload holds a whole file in memory on its way to the bucket, so it gets a far lower limit than the API's. */
export const FILE_UPLOAD_RATE_LIMIT = { name: "file-upload", limit: 20, windowMs: 60_000 };

/** For the file input's `accept`. The server checks the file's real bytes, never this. */
export function fileAccept(formats: readonly FileFormat[]): string {
  return formats.map((format) => `.${format}`).join(",");
}

/** The formats as an admin reads them: «PDF, DOC, DOCX». They're their own names in every language. */
export function fileFormatNames(formats: readonly FileFormat[]): string {
  return formats.map((format) => format.toUpperCase()).join(", ");
}
