import { z } from "zod";

import { storedPage, storedPageIds, type PageContent } from "#/content/pages";
import type { Database } from "#/db/client.server";
import type { ContentField, Parsed } from "#/lib/content/field";
import { describePath, locate, type PathSegment, parsePath, type SchemaNode, slotValue } from "#/lib/content/path";
import type { LocalizedText } from "#/lib/localized-text";
import { PAGES } from "#/lib/pages";
import { createLogger } from "#/lib/logger.server";
import { releaseFile, storeFile } from "#/lib/stored-file.server";
import { toPublicMedia } from "#/orpc/media/mapper";
import { findMediaByIds } from "#/orpc/media/repository";
import { releaseMedia } from "#/orpc/media/jobs.server";
import { attachMedia } from "#/orpc/media/service";
import { contentAssets, toPublicContent } from "#/orpc/page/mapper";
import { findPageContent, findPageDates, lockPageContent, savePageContent } from "#/orpc/page/repository";
import { nextText, parseChoice, parseText } from "#/orpc/page/values";
import { m } from "#/paraglide/messages";
import type { Locale } from "#/paraglide/runtime";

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
//
// A write changes what's there and never the document's shape: no row, list item or file is added or taken off from a
// page. Those are structural changes, made by the Create/Edit agent (docs/frontend/page-content.md → The Rules).

export type PageEditResult = { kind: "success" } | { kind: "not-found" } | { kind: "invalid"; message: string };

/** `document` in place of the one changed in place: a whole new document (`replacePage`). */
type Change = { kind: "ok"; document?: unknown } | { kind: "not-found" } | { kind: "invalid"; message: string };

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
 * takes on are attached to it; photos and stored files it lets go of are released in the same transaction, which queues
 * their deletion.
 * An unchanged document writes nothing, so «last updated» stays.
 */
async function writePage({
  db,
  userId,
  pageId,
  page,
  change,
  what,
  beforeSave,
}: {
  db: Database;
  userId: string;
  pageId: string;
  page: PageContent;
  change: (document: unknown) => Change;
  /** For the log: what was asked. */
  what: Record<string, unknown>;
  /** Runs in the write's transaction once the document is checked, with the one it replaces. */
  beforeSave?: (options: { db: Database; current: unknown }) => Promise<void>;
}): Promise<PageEditResult> {
  return db
    .transaction(async (tx): Promise<PageEditResult> => {
      const stored = await lockPageContent({ db: tx, pageId, initial: page.initial });
      // A document stored before the page added a defaulted value gains it here too, so that value can be edited.
      const current: unknown = page.schema.parse(stored);
      const copy = structuredClone(current);
      const changed = change(copy);
      if (changed.kind !== "ok") throw new NoWrite(changed);
      const document = "document" in changed ? changed.document : copy;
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
      for (const mediaId of before.mediaIds) {
        if (!after.mediaIds.has(mediaId)) await releaseMedia({ db: tx, mediaId });
      }
      for (const file of before.files) {
        if (!after.files.has(file)) await releaseFile({ db: tx, file });
      }

      await beforeSave?.({ db: tx, current });
      await savePageContent({ db: tx, pageId, content: checked.data });
      log.info({ userId, pageId, ...what }, "page edited");
      return { kind: "success" };
    })
    .catch((error: unknown) => {
      if (error instanceof NoWrite) return error.result;
      throw error;
    });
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

/*------ Replace a Document ------*/

/**
 * Writes a whole document in place of the page's: a studio request's submit, where the agent changed the page's
 * shape (a row added, a section) in its own copy of the site. Checked against the page's schema like any edit; photos
 * and files are taken on and let go of the same way.
 *
 * @param beforeSave Runs in the write's transaction with the document it replaces, before it's saved.
 * @returns `not-found` for a page that isn't stored, `invalid` when the schema refuses the document.
 */
export async function replacePage({
  db,
  userId,
  pageId,
  content,
  beforeSave,
}: {
  db: Database;
  userId: string;
  pageId: string;
  content: unknown;
  beforeSave?: (options: { db: Database; current: unknown }) => Promise<void>;
}): Promise<PageEditResult> {
  const page = storedPage(pageId);
  if (!page) return { kind: "not-found" };
  return writePage({
    db,
    userId,
    pageId,
    page,
    what: { replaced: true },
    change: () => ({ kind: "ok", document: structuredClone(content) }),
    beforeSave,
  });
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
 * to take it off), or one text of a list. A list's text can't be emptied in Persian, since that would take it off the
 * list; emptying a translation brings the Persian back.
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
        if (index >= items.length) return { kind: "not-found" };
        const next = nextText({ current: items[index] as LocalizedText, locale, value: typed, required: true });
        if (next.kind === "invalid") return next;
        items[index] = next.value;
        return OK;
      },
    });
  }

  return refused();
}

/*------ Put a File ------*/

/**
 * Puts a new file in place of a file, or of one file of a list, and deletes the one it replaces once that's saved: the
 * fix for a wrong or outdated file. The upload comes first, so the row isn't locked over the network, and it's deleted
 * again if the page can't take it.
 *
 * @param path A file, or one file of a list (`files[1]`), which keeps its title.
 * @throws When the bucket or the database fails.
 */
export async function putPageFile({
  db,
  userId,
  page: pageId,
  path,
  file,
}: {
  db: Database;
  userId: string;
  page: string;
  path: string;
  file: File;
}): Promise<PageEditResult> {
  const target = findTarget({ pageId, path });
  if (target.kind !== "ok") return target;
  const { page, segments, node, list } = target;
  const field = node.field?.kind === "file" ? node.field : list?.field?.kind === "fileList" ? list.field : undefined;
  if (!field) return refused();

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
      if (!Array.isArray(slot.holder) || typeof slot.key !== "number") return refused();
      if (slot.key >= slot.holder.length) return { kind: "not-found" };
      holder[slot.key] = { ...(holder[slot.key] as object), ...placed };
      return OK;
    },
  }).catch(async (error: unknown) => {
    // The write failed, most likely with the database, which queueing needs too. The write's error is the one to
    // report; all a failed queueing leaves behind is a file nothing points to.
    await releaseFile({ db, file: stored.key }).catch(() => undefined);
    throw error;
  });

  if (result.kind !== "success") await releaseFile({ db, file: stored.key });
  return result;
}
