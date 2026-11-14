import { randomUUID } from "node:crypto";

import { z } from "zod";

import { storedPage, storedPageIds, type PageContent } from "#/content/pages";
import type { Database } from "#/db/client.server";
import { type ContentField, FILE_TITLE_MAX_LENGTH, FIRST_FILE_TITLE, type Parsed } from "#/lib/content/field";
import {
  blankValue,
  describePath,
  isItem,
  locate,
  type PathSegment,
  parsePath,
  rowShape,
  type SchemaNode,
  slotValue,
} from "#/lib/content/path";
import type { LocalizedText } from "#/lib/localized-text";
import { PAGES } from "#/lib/pages";
import { createLogger } from "#/lib/logger.server";
import { discardFile, storeFile } from "#/lib/stored-file.server";
import { toPublicMedia } from "#/orpc/media/mapper";
import { findMediaByIds } from "#/orpc/media/repository";
import { attachMedia, discardMedia, releaseMedia } from "#/orpc/media/service";
import { contentAssets, toPublicContent } from "#/orpc/page/mapper";
import { findPageContent, findPageDates, lockPageContent, savePageContent } from "#/orpc/page/repository";
import { cleanText, nextText, parseChoice, parseText } from "#/orpc/page/values";
import { m } from "#/paraglide/messages";
import { baseLocale, type Locale } from "#/paraglide/runtime";

const log = createLogger("page");

/*===== Reading =====*/

/**
 * A page's document as the page reads it (`toPublicContent`), and when it was last edited. A page never edited shows its
 * starting document, with no date.
 *
 * @returns Nothing for an id that isn't a stored page.
 * @throws When the stored document doesn't match the page's schema: something wrote it outside the store, and showing
 * it anyway could show anything.
 */
export async function getPage({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<{ content: unknown; updatedAt: Date | null } | undefined> {
  const page = storedPage(id);
  if (!page) return undefined;

  const row = await findPageContent({ db, pageId: id });
  const checked = page.schema.safeParse(row?.content ?? page.initial);
  if (!checked.success) {
    throw new Error(`The ${id} page's document doesn't match its schema: ${z.prettifyError(checked.error)}`);
  }

  const { mediaIds } = contentAssets({ schema: page.schema, content: checked.data });
  const media = await findMediaByIds({ db, ids: [...mediaIds] });
  return {
    content: toPublicContent({
      schema: page.schema,
      content: checked.data,
      media: new Map(media.map((record) => [record.id, toPublicMedia(record)])),
    }),
    updatedAt: row?.updatedAt ?? null,
  };
}

/** When each edited page last changed, by registry id, for `sitemap.xml`. */
/**
 * Every stored page in a registry group, each as `getPage` returns it. A page reading another's document trusts only
 * what it checks: the other page may differ from its siblings.
 */
export async function listPages({
  db,
  group,
}: {
  db: Database;
  group: string;
}): Promise<{ pageId: string; content: unknown; updatedAt: Date | null }[]> {
  const ids = storedPageIds().filter((id) => PAGES.some((entry) => entry.id === id && entry.group === group));
  const pages = await Promise.all(ids.map(async (pageId) => ({ pageId, page: await getPage({ db, id: pageId }) })));
  return pages.flatMap(({ pageId, page }) => (page ? [{ pageId, ...page }] : []));
}

export async function listPageDates({ db }: { db: Database }): Promise<{ pageId: string; updatedAt: Date }[]> {
  return findPageDates({ db });
}

/*===== Writing =====*/
// Every write goes through `writePage`: lock the row, change a copy of the document, check the whole copy against the
// page's schema, then save. The schema check is what keeps a write to what the page declared, whoever sends it.

export type PageEditResult = { kind: "success" } | { kind: "not-found" } | { kind: "invalid"; message: string };

type Change = { kind: "ok" } | { kind: "not-found" } | { kind: "invalid"; message: string };

const OK: Change = { kind: "ok" };

/**
 * Ends a write without saving. Thrown, so the transaction rolls back whatever it did on the way: the starting document
 * stored for a page's first edit, a photo already attached.
 */
class NoWrite extends Error {
  constructor(readonly result: PageEditResult) {
    super("page edit not written");
  }
}

/** Only a forged request or a page out of step with its schema gets this: the page sends what it shows. */
function refused(): { kind: "invalid"; message: string } {
  return { kind: "invalid", message: m.edit_failed() };
}

/**
 * Applies `change` to a copy of the page's document and saves it if the result matches the schema. Photos the document
 * takes on are attached to it; photos and stored files it lets go of are deleted once the write is committed.
 * An unchanged document writes nothing, so «last updated» stays.
 */
async function writePage({
  db,
  userId,
  pageId,
  page,
  change,
  what,
}: {
  db: Database;
  userId: string;
  pageId: string;
  page: PageContent;
  change: (document: unknown) => Change;
  /** For the log: what was asked. */
  what: Record<string, unknown>;
}): Promise<PageEditResult> {
  let dropped = { mediaIds: [] as string[], files: [] as string[] };

  const result = await db
    .transaction(async (tx): Promise<PageEditResult> => {
      const current = await lockPageContent({ db: tx, pageId, initial: page.initial });
      const document = structuredClone(current);

      const changed = change(document);
      if (changed.kind !== "ok") throw new NoWrite(changed);
      if (JSON.stringify(document) === JSON.stringify(current)) throw new NoWrite({ kind: "success" });

      const checked = page.schema.safeParse(document);
      if (!checked.success) {
        log.warn({ pageId, ...what, issues: checked.error.issues }, "page edit refused by the page's schema");
        throw new NoWrite(refused());
      }

      const before = contentAssets({ schema: page.schema, content: current });
      const after = contentAssets({ schema: page.schema, content: checked.data });
      for (const mediaId of after.mediaIds) {
        if (before.mediaIds.has(mediaId)) continue;
        const attached = await attachMedia({ db: tx, mediaId, kind: "portrait", userId });
        if (attached.kind === "invalid") throw new NoWrite({ kind: "invalid", message: m.edit_photo_unusable() });
      }
      const releasedMedia = [...before.mediaIds].filter((mediaId) => !after.mediaIds.has(mediaId));
      for (const mediaId of releasedMedia) await releaseMedia({ db: tx, mediaId });

      await savePageContent({ db: tx, pageId, content: checked.data });
      dropped = { mediaIds: releasedMedia, files: [...before.files].filter((file) => !after.files.has(file)) };
      log.info({ userId, pageId, ...what }, "page edited");
      return { kind: "success" };
    })
    .catch((error: unknown) => {
      if (error instanceof NoWrite) return error.result;
      throw error;
    });

  if (result.kind === "success") {
    for (const mediaId of dropped.mediaIds) await discardMedia({ db, mediaId });
    for (const file of dropped.files) await discardFile(file);
  }
  return result;
}

/** The page and what the path names in its schema, or why there's nothing to edit there. */
function findTarget({
  pageId,
  path,
}: {
  pageId: string;
  path: string;
}):
  | { kind: "ok"; page: PageContent; segments: PathSegment[]; node: SchemaNode; list: SchemaNode | undefined }
  | { kind: "not-found" }
  | { kind: "invalid"; message: string } {
  const page = storedPage(pageId);
  if (!page) return { kind: "not-found" };
  const segments = parsePath(path);
  const found = segments && describePath({ schema: page.schema, segments });
  return segments && found ? { kind: "ok", page, segments, ...found } : refused();
}

/*------ Set a Value ------*/

/** What can be said about a typed value before anything is locked. */
function parseTyped({ field, value }: { field: ContentField; value: string }): Parsed<string | number | null> {
  switch (field.kind) {
    case "text":
    case "textList":
      return parseText({ field, value });
    case "value":
      return field.parse(value);
    case "choice":
      return parseChoice({ field, value });
    case "reference":
      return { kind: "ok", value: value || null };
    case "photo":
      if (!value) return { kind: "ok", value: null };
      return z.uuid().safeParse(value).success ? { kind: "ok", value } : refused();
    default:
      return refused();
  }
}

const SETTABLE = new Set<ContentField["kind"]>(["text", "value", "choice", "reference", "photo"]);

/**
 * Changes one value on a page: a text (in `locale`), a value, a choice, a reference, a photo (an upload's id, or empty
 * to take it off), one text of a list (one past the last adds one; emptying one in Persian takes it off), or, with an
 * empty value, one file of a list (takes it off).
 *
 * @returns `invalid` with a message for the admin, or `not-found` for a page or row that isn't there.
 */
export async function setPageValue({
  db,
  userId,
  locale,
  page: pageId,
  path,
  value,
}: {
  db: Database;
  userId: string;
  locale: Locale;
  page: string;
  path: string;
  value: string;
}): Promise<PageEditResult> {
  const target = findTarget({ pageId, path });
  if (target.kind !== "ok") return target;
  const { page, segments, node, list } = target;

  /*------ A value of its own ------*/
  if (node.field && SETTABLE.has(node.field.kind)) {
    const field = node.field;
    const parsed = parseTyped({ field, value });
    if (parsed.kind === "invalid") return parsed;
    if (parsed.value === null && !node.nullable && field.kind !== "text") {
      return { kind: "invalid", message: m.edit_required() };
    }

    return writePage({
      db,
      userId,
      pageId,
      page,
      what: { path, locale },
      change: (document) => {
        const slot = locate({ document, segments });
        if (!slot || (Array.isArray(slot.holder) && slot.key === slot.holder.length)) return { kind: "not-found" };
        if (field.kind !== "text") {
          (slot.holder as Record<string | number, unknown>)[slot.key] = parsed.value;
          return OK;
        }
        const next = nextText({
          current: slotValue(slot) as LocalizedText | null,
          locale,
          value: parsed.value as string,
          required: !node.nullable,
        });
        if (next.kind === "invalid") return next;
        (slot.holder as Record<string | number, unknown>)[slot.key] = next.value;
        return OK;
      },
    });
  }

  /*------ One text of a list ------*/
  if (list?.field?.kind === "textList") {
    const parsed = parseText({ field: list.field, value });
    if (parsed.kind === "invalid") return parsed;
    const typed = parsed.value;

    return writePage({
      db,
      userId,
      pageId,
      page,
      what: { path, locale },
      change: (document) => {
        const slot = locate({ document, segments });
        if (!slot || !Array.isArray(slot.holder) || typeof slot.key !== "number") return { kind: "not-found" };
        const items = slot.holder;
        const index = slot.key;
        if (index === items.length) {
          if (!typed) return OK;
          if (locale !== baseLocale) return { kind: "invalid", message: m.edit_persian_first() };
          items.push({ [baseLocale]: typed });
          return OK;
        }
        if (!typed && locale === baseLocale) {
          items.splice(index, 1);
          return OK;
        }
        const next = nextText({ current: items[index] as LocalizedText, locale, value: typed, required: true });
        if (next.kind === "invalid") return next;
        items[index] = next.value;
        return OK;
      },
    });
  }

  /*------ Taking a file off a list ------*/
  if (list?.field?.kind === "fileList" && !value) {
    return removePageItem({ db, userId, page: pageId, path });
  }

  return refused();
}

/*------ Add a Row ------*/

/**
 * Adds a row at the end of a list the page lets admins add to, with the values typed for it. Texts are Persian, the
 * text every language falls back to; the rest of the row starts empty. A row with one file, or one list of files, can
 * come with its file: uploaded first, as `putPageFile` does, and deleted again if the row isn't added.
 *
 * @param values By the row's keys. Only texts, values and choices can be given.
 * @param file Fills the row's file, or starts its list of files with this one, titled `FIRST_FILE_TITLE`.
 * @returns The new row's id on success.
 * @throws When the bucket or the database fails.
 */
export async function addPageRow({
  db,
  userId,
  locale,
  page: pageId,
  path,
  values,
  file,
}: {
  db: Database;
  userId: string;
  locale: Locale;
  page: string;
  path: string;
  values: Record<string, string>;
  file?: File;
}): Promise<PageEditResult & { id?: string }> {
  const target = findTarget({ pageId, path });
  if (target.kind !== "ok") return target;
  const { page, segments, node } = target;
  if (node.field?.kind !== "rows" || !node.field.add) return refused();
  if (locale !== baseLocale) return { kind: "invalid", message: m.edit_persian_first() };

  /*------ The new row ------*/
  const shape = rowShape(node);
  if (!shape) return refused();
  const id = randomUUID();
  const row: Record<string, unknown> = { id };
  for (const key of Object.keys(values)) if (!Object.hasOwn(shape, key) || key === "id") return refused();
  const fileParts = Object.entries(shape).filter(([, part]) => ["file", "fileList"].includes(part.field?.kind ?? ""));
  const filePart = fileParts.length === 1 ? fileParts[0] : undefined;
  if (file && (!filePart || Object.hasOwn(values, filePart[0]))) return refused();
  for (const [key, part] of Object.entries(shape)) {
    if (key === "id" || (file && key === filePart?.[0])) continue;
    const typed = values[key];
    if (typed === undefined || typed.trim() === "") {
      const blank = blankValue(part);
      if (!blank) return { kind: "invalid", message: m.edit_required() };
      row[key] = blank.value;
      continue;
    }
    const field = part.field;
    if (!field || !["text", "value", "choice"].includes(field.kind)) return refused();
    const parsed = parseTyped({ field, value: typed });
    if (parsed.kind === "invalid") return parsed;
    row[key] = field.kind === "text" ? { [baseLocale]: parsed.value } : parsed.value;
  }

  /*------ Its file ------*/
  let stored: string | undefined;
  if (file && filePart) {
    const [key, part] = filePart;
    const field = part.field as Extract<ContentField, { kind: "file" | "fileList" }>;
    const kept = await storeFile({ file, formats: field.formats });
    if (kept.kind === "invalid") return kept;
    stored = kept.key;
    const placed = { url: kept.key, format: kept.format };
    row[key] = field.kind === "file" ? placed : [{ title: FIRST_FILE_TITLE, ...placed }];
  }

  const result = await writePage({
    db,
    userId,
    pageId,
    page,
    what: { path, added: id, ...(stored && { file: stored }) },
    change: (document) => {
      const slot = locate({ document, segments });
      const items = slot && slotValue(slot);
      if (!Array.isArray(items)) return { kind: "not-found" };
      items.push(row);
      return OK;
    },
  }).catch(async (error: unknown) => {
    if (stored) await discardFile(stored);
    throw error;
  });

  if (result.kind !== "success" && stored) await discardFile(stored);
  return result.kind === "success" ? { ...result, id } : result;
}

/*------ Remove an Item ------*/

/**
 * Takes a row off a list the page lets admins remove from, or one text or file off a list of them. Photos and files the
 * row held are deleted with it.
 */
export async function removePageItem({
  db,
  userId,
  page: pageId,
  path,
}: {
  db: Database;
  userId: string;
  page: string;
  path: string;
}): Promise<PageEditResult> {
  const target = findTarget({ pageId, path });
  if (target.kind !== "ok") return target;
  const { page, segments, list } = target;
  const field = list?.field;
  const removable =
    field && (field.kind === "textList" || field.kind === "fileList" || (field.kind === "rows" && field.remove));
  if (!removable) return refused();

  return writePage({
    db,
    userId,
    pageId,
    page,
    what: { path, removed: true },
    change: (document) => {
      const slot = locate({ document, segments });
      if (!slot || !Array.isArray(slot.holder) || typeof slot.key !== "number" || slot.key >= slot.holder.length) {
        return { kind: "not-found" };
      }
      slot.holder.splice(slot.key, 1);
      return OK;
    },
  });
}

/*------ Put a File ------*/

/**
 * Puts a new file in a file's place or in a list of files, and deletes the one it replaces once that's saved. The upload
 * comes first, so the row isn't locked over the network, and it's deleted again if the page can't take it.
 *
 * @param path A file, or one file of a list. One past a list's last file adds one, which needs `title`.
 * @param title A new file's title, in Persian, the text every language falls back to.
 * @throws When the bucket or the database fails.
 */
export async function putPageFile({
  db,
  userId,
  locale,
  page: pageId,
  path,
  title,
  file,
}: {
  db: Database;
  userId: string;
  locale: Locale;
  page: string;
  path: string;
  title?: string;
  file: File;
}): Promise<PageEditResult> {
  const target = findTarget({ pageId, path });
  if (target.kind !== "ok") return target;
  const { page, segments, node, list } = target;
  const field = node.field?.kind === "file" ? node.field : list?.field?.kind === "fileList" ? list.field : undefined;
  if (!field) return refused();

  const cleanedTitle = title === undefined ? undefined : cleanText({ value: title });
  if (cleanedTitle !== undefined) {
    if (locale !== baseLocale) return { kind: "invalid", message: m.edit_persian_first() };
    if (!cleanedTitle) return { kind: "invalid", message: m.edit_required() };
    if (cleanedTitle.length > FILE_TITLE_MAX_LENGTH) {
      return { kind: "invalid", message: m.edit_too_long({ max: FILE_TITLE_MAX_LENGTH }) };
    }
  }

  const stored = await storeFile({ file, formats: field.formats });
  if (stored.kind === "invalid") return stored;
  const placed = { url: stored.key, format: stored.format };

  const result = await writePage({
    db,
    userId,
    pageId,
    page,
    what: { path, file: stored.key },
    change: (document) => {
      const slot = locate({ document, segments });
      if (!slot) return { kind: "not-found" };
      const holder = slot.holder as Record<string | number, unknown>;
      if (field.kind === "file") {
        holder[slot.key] = placed;
        return OK;
      }
      const last = segments.at(-1);
      if (!last || !isItem(last) || !Array.isArray(slot.holder) || typeof slot.key !== "number") return refused();
      if (slot.key === slot.holder.length) {
        if (!cleanedTitle || "id" in last) return refused();
        slot.holder.push({ title: { [baseLocale]: cleanedTitle }, ...placed });
        return OK;
      }
      holder[slot.key] = { ...(holder[slot.key] as object), ...placed };
      return OK;
    },
  }).catch(async (error: unknown) => {
    await discardFile(stored.key);
    throw error;
  });

  if (result.kind !== "success") await discardFile(stored.key);
  return result;
}
