import type { Database } from "#/db/client.server";
import type { Parsed } from "#/lib/content/field";
import type { LocalizedText } from "#/lib/localized-text";
import { createLogger } from "#/lib/logger.server";
import { PAGES } from "#/lib/pages";
import { mediaUrl } from "#/lib/storage.server";
import { attachMedia, discardMedia, releaseMedia } from "#/orpc/media/service";
import { PAGE_META_LIMITS, type PageMetaText } from "#/orpc/page-meta/constants";
import type { PageMetaOverride, SetPageMetaInput } from "#/orpc/page-meta/contract";
import {
  deletePageMeta,
  findAllPageMeta,
  lockPageMeta,
  type PageMetaValues,
  upsertPageMeta,
} from "#/orpc/page-meta/repository";
import { cleanText } from "#/orpc/page/values";
import { m } from "#/paraglide/messages";

const log = createLogger("page-meta");

/*===== Page Metadata =====*/
// The admin's choices over the registry's name, search title, description and preview image
// (docs/frontend/pages.md → What the Admin Chooses). Only pages the registry lists, and never written by editing a
// page.

/** The link preview is an article's kind of photo, so a shared page and a shared article look alike. */
const IMAGE_KIND = "article";
const IMAGE_VARIANT = "full";

/*===== List =====*/

/** Every page's choices. Rows of a page the registry no longer lists are left out, so a removed page's choices sit unused. */
export async function listPageMeta({ db }: { db: Database }): Promise<PageMetaOverride[]> {
  const rows = await findAllPageMeta({ db });
  const listed = new Set(PAGES.map((entry) => entry.id));
  return rows
    .filter(({ meta }) => listed.has(meta.pageId))
    .map(({ meta, image }) => ({
      pageId: meta.pageId,
      name: meta.name,
      searchTitle: meta.searchTitle,
      description: meta.description,
      image: image
        ? {
            mediaId: image.id,
            url: mediaUrl({ kind: IMAGE_KIND, mediaId: image.id, variant: IMAGE_VARIANT }),
            width: image.width,
            height: image.height,
            alt: meta.imageAlt,
          }
        : null,
      updatedAt: meta.updatedAt,
    }));
}

/*===== Set =====*/

type SetPageMetaResult = { kind: "ok" } | { kind: "not-found" } | { kind: "invalid"; fields: Record<string, string> };

/**
 * The stored text for what the admin typed. Empty in both languages means the registry's; a translation needs its
 * Persian, which every other language falls back to.
 */
function typedText({
  typed,
  limit,
}: {
  typed: { fa: string; en?: string } | null;
  limit: PageMetaText;
}): Parsed<LocalizedText | null> {
  if (!typed) return { kind: "ok", value: null };
  const fa = cleanText({ value: typed.fa });
  const en = cleanText({ value: typed.en ?? "" });
  if (!fa) return en ? { kind: "invalid", message: m.edit_required() } : { kind: "ok", value: null };

  const { max } = PAGE_META_LIMITS[limit];
  if (fa.length > max || en.length > max) return { kind: "invalid", message: m.edit_too_long({ max }) };
  return { kind: "ok", value: en ? { fa, en } : { fa } };
}

/**
 * Replaces a page's choices with `input`'s. A new image is claimed in the same transaction as the row, and one it
 * replaces is let go, then its files deleted once that commits (docs/backend/media.md). With nothing left to choose,
 * the row is removed and the page is back to the registry's.
 *
 * @returns `not-found` for a page the registry doesn't list; `invalid` with the refused fields, by the input's names.
 * @throws When the database fails.
 */
export async function setPageMeta({
  db,
  userId,
  input,
}: {
  db: Database;
  userId: string;
  input: SetPageMetaInput;
}): Promise<SetPageMetaResult> {
  const { page: pageId } = input;
  if (!PAGES.some((entry) => entry.id === pageId)) return { kind: "not-found" };

  /*------ The Texts ------*/
  const fields: Record<string, string> = {};
  const read = (field: string, parsed: Parsed<LocalizedText | null>): LocalizedText | null => {
    if (parsed.kind === "ok") return parsed.value;
    fields[field] = parsed.message;
    return null;
  };
  const name = read("name", typedText({ typed: input.name, limit: "name" }));
  const searchTitle = read("searchTitle", typedText({ typed: input.searchTitle, limit: "searchTitle" }));
  const description = read("description", typedText({ typed: input.description, limit: "description" }));
  const imageAlt = read("image.alt", typedText({ typed: input.image?.alt ?? null, limit: "imageAlt" }));
  if (Object.keys(fields).length > 0) return { kind: "invalid", fields };

  const values: PageMetaValues = {
    name,
    searchTitle,
    description,
    imageMediaId: input.image?.mediaId ?? null,
    imageAlt: input.image ? imageAlt : null,
  };

  /*------ The Row and Its Image ------*/
  const outcome = await db.transaction(async (tx): Promise<SetPageMetaResult & { released?: string }> => {
    const current = await lockPageMeta({ db: tx, pageId });
    const before = current?.imageMediaId ?? null;

    if (values.imageMediaId && values.imageMediaId !== before) {
      const attached = await attachMedia({ db: tx, mediaId: values.imageMediaId, kind: IMAGE_KIND, userId });
      if (attached.kind === "invalid")
        return { kind: "invalid", fields: { image: m.page_meta_error_image_unusable() } };
    }

    if (Object.values(values).every((value) => value === null)) {
      if (current) await deletePageMeta({ db: tx, pageId });
    } else {
      await upsertPageMeta({ db: tx, pageId, values });
    }

    if (before && before !== values.imageMediaId) {
      await releaseMedia({ db: tx, mediaId: before });
      return { kind: "ok", released: before };
    }
    return { kind: "ok" };
  });

  if (outcome.kind !== "ok") return outcome;
  if (outcome.released) await discardMedia({ db, mediaId: outcome.released });

  const chosen = Object.entries(values).flatMap(([key, value]) => (value === null ? [] : [key]));
  log.info({ userId, pageId, chosen }, "page metadata saved");
  return { kind: "ok" };
}
