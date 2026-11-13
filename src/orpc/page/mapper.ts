import type { z } from "zod";

import { mapContent } from "#/lib/content/path";
import { type LocalizedText, localize } from "#/lib/localized-text";
import { fileUrl } from "#/lib/stored-file.server";
import type { Media } from "#/orpc/media/contract";

/*===== Files and Photos in a Document =====*/

type StoredFile = { url: string; format: string };
type ListedFile = StoredFile & { title: LocalizedText };

/** The photos (media ids) and files (url values) a document uses, so a write can tell which it took on or let go. */
export function contentAssets({ schema, content }: { schema: z.ZodType; content: unknown }): {
  mediaIds: Set<string>;
  files: Set<string>;
} {
  const mediaIds = new Set<string>();
  const files = new Set<string>();
  mapContent({
    schema,
    value: content,
    visit: ({ field, value }) => {
      if (field.kind === "photo") mediaIds.add(value as string);
      else if (field.kind === "file") files.add((value as StoredFile).url);
      else if (field.kind === "fileList") for (const item of value as ListedFile[]) files.add(item.url);
      return undefined;
    },
  });
  return { mediaIds, files };
}

/*===== Public Document =====*/

/**
 * A stored document as the page reads it: each text in the request's language (`localize`), each photo its public
 * variants, each file a url a browser can fetch. A photo whose media row is gone shows as none.
 */
export function toPublicContent({
  schema,
  content,
  media,
}: {
  schema: z.ZodType;
  content: unknown;
  media: Map<string, Media>;
}): unknown {
  return mapContent({
    schema,
    value: content,
    visit: ({ field, value }) => {
      switch (field.kind) {
        case "text":
          return { value: localize(value as LocalizedText) };
        case "textList":
          return { value: (value as LocalizedText[]).map(localize) };
        case "photo":
          return { value: media.get(value as string) ?? null };
        case "file": {
          const file = value as StoredFile;
          return { value: { ...file, url: fileUrl(file.url) } };
        }
        case "fileList":
          return {
            value: (value as ListedFile[]).map((file) => ({
              ...file,
              title: localize(file.title),
              url: fileUrl(file.url),
            })),
          };
        default:
          return undefined;
      }
    },
  });
}
