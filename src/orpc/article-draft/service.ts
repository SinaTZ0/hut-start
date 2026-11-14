import { randomBytes } from "node:crypto";

import type { Database } from "#/db/client.server";
import { createLogger } from "#/lib/logger.server";
import { mediaKey } from "#/lib/storage.server";
import { FILE_FORMATS } from "#/lib/stored-file";
import { discardFile, storeFile } from "#/lib/stored-file.server";
import type { UserRole } from "#/lib/user-constants";
import { fromJalali, todayInTehran } from "#/lib/university/semester";
import { EMPTY_CONTENT, KIND_CATEGORY } from "#/orpc/article-draft/content";
import type { ArticleDraft, ArticleDraftRow, ArticleFile, ArticlePhoto } from "#/orpc/article-draft/contract";
import { draftState, toArticleDraft, toArticleDraftRow } from "#/orpc/article-draft/mapper";
import {
  deleteDraftAssets,
  deleteDraftRow,
  deleteLiveArticle,
  findDraft,
  findDraftAssets,
  findDraftIdByPage,
  findDrafts,
  findDueDraftIds,
  insertDraft,
  insertDraftAsset,
  insertLiveArticle,
  lockDraft,
  saveDraftContent,
  updateDraft,
  updateLiveArticle,
  type ArticleDraftAssetRecord,
  type ArticleDraftRecord,
  type LiveArticleValues,
} from "#/orpc/article-draft/repository";
import { keepAllowed, parsePublishable, usedAssetKeys, type PublishableContent } from "#/orpc/article-draft/validation";
import type { Article } from "#/orpc/home-feed/contract";
import { generalImageForArticle } from "#/orpc/general-image/service";
import { drawnArticle } from "#/orpc/home-feed/service";
import { dropSlidesWithoutPhoto } from "#/orpc/hero-slide/service";
import { getMediaVariantSize, MEDIA_VARIANTS } from "#/orpc/media/constants";
import { attachMedia, discardMedia, releaseMedia, uploadMedia } from "#/orpc/media/service";

const log = createLogger("article-draft");

/*===== Outcomes =====*/
type NotFound = { kind: "not-found" };
/** The draft has moved on since the page loaded it, or isn't in a state the action applies to. */
type Conflict = { kind: "conflict" };
type Done = { kind: "success"; draft: ArticleDraft };

/*===== Read =====*/
export async function listDrafts({ db }: { db: Database }): Promise<ArticleDraftRow[]> {
  return (await findDrafts({ db })).map(toArticleDraftRow);
}

export async function getDraft({ db, id }: { db: Database; id: string }): Promise<Done | NotFound> {
  const draft = await findDraft({ db, id });
  return draft ? { kind: "success", draft: toArticleDraft(draft) } : { kind: "not-found" };
}

/** The draft as it now stands, read after its transaction has ended. */
async function freshDraft({ db, id }: { db: Database; id: string }): Promise<Done> {
  const draft = await findDraft({ db, id });
  if (!draft) throw new Error(`Article draft ${id} is gone right after being changed`);
  return { kind: "success", draft: toArticleDraft(draft) };
}

export async function findDraftForPage({
  db,
  pageId,
}: {
  db: Database;
  pageId: string;
}): Promise<{ id: string } | null> {
  return (await findDraftIdByPage({ db, pageId })) ?? null;
}

/*===== Preview =====*/
const VISITORS_SEE = { draft: "nothing", scheduled: "nothing", changed: "older", published: "this" } as const;

/**
 * The saved working copy as the page would show it if it went out now (rule 5): cleaned as a publish cleans it, as far as
 * it can be yet, and dated today unless it's already live. It goes through the public page's own code, as an unsaved row.
 */
export async function previewDraft({ db, id }: { db: Database; id: string }): Promise<
  | {
      kind: "success";
      article: Article | null;
      visitorsSee: (typeof VISITORS_SEE)[keyof typeof VISITORS_SEE];
    }
  | NotFound
> {
  const draft = await findDraft({ db, id });
  if (!draft) return { kind: "not-found" };

  const state = draftState(draft);
  const parsed = parsePublishable(draft.content);
  const content = parsed.ok ? parsed.content : draft.content;
  const visitorsSee = draft.feedArticleId && state === "scheduled" ? "older" : VISITORS_SEE[state];

  const { kind } = content;
  if (!kind || !(KIND_CATEGORY[kind] ?? content.category)) return { kind: "success", article: null, visitorsSee };

  const article = await drawnArticle({
    db,
    article: {
      ...(await liveValues({ db, content: { ...content, kind } })),
      // The live row's own, so the three shown under it don't include it.
      id: draft.feedArticleId ?? draft.id,
      url: null,
      sourceAssetId: null,
      pageId: draft.pageId,
      topics: [],
      publishedOn: draft.publishedOn ?? todayInIran(),
      enrichedAt: null,
      createdAt: draft.createdAt,
      updatedAt: draft.updatedAt,
    },
  });
  return { kind: "success", article, visitorsSee };
}

/*===== Create =====*/
/** A new address: a letter first, so it can't be one of the old site's, and 40 random bits, so it can't be guessed. */
function newPageId(): string {
  return `a${randomBytes(5).toString("hex")}`;
}

export async function createDraft({ db, userId }: { db: Database; userId: string }): Promise<ArticleDraft> {
  const draft = await insertDraft({ db, values: { pageId: newPageId(), content: EMPTY_CONTENT } });
  log.info({ userId, draftId: draft.id, pageId: draft.pageId }, "article draft created");
  return toArticleDraft({ ...draft, publishedOn: null });
}

/*===== Save =====*/
/** Saves the working copy. Visitors see none of it until it's published (rule 4). */
export async function saveDraft({
  db,
  id,
  version,
  content,
}: {
  db: Database;
  id: string;
  version: number;
  content: ArticleDraft["content"];
}): Promise<{ kind: "success"; version: number; state: ArticleDraft["state"]; updatedAt: Date } | NotFound | Conflict> {
  const draft = await findDraft({ db, id });
  if (!draft) return { kind: "not-found" };
  if (draft.version !== version) return { kind: "conflict" };

  const assets = await findDraftAssets({ db, draftId: id });
  const saved = await saveDraftContent({
    db,
    id,
    version,
    content: keepAllowed({ content, assetKeys: new Set(assets.map((asset) => asset.key)) }),
  });
  if (!saved) return { kind: "conflict" };

  return { kind: "success", version: saved.version, state: draftState(saved), updatedAt: saved.updatedAt };
}

/*===== Files =====*/
/**
 * Lets go of files inside the transaction that stops using them, so a photo whose delete then fails is left to the media
 * cleanup instead of being forgotten.
 */
async function releaseAssets({ db, assets }: { db: Database; assets: ArticleDraftAssetRecord[] }): Promise<void> {
  for (const asset of assets) {
    if (asset.mediaId) await releaseMedia({ db, mediaId: asset.mediaId });
  }
}

/** An upload the working copy can't take: what's wrong, for the admin. */
type Refused = { kind: "invalid"; message: string };

/**
 * Stores a photo and records it on the working copy, so a save keeps it and a publish or delete can let it go. The body and
 * cover show `full`, so that's the size they hold.
 *
 * @returns `not-found` when the draft is gone, also if it was deleted during the upload, which takes the photo with it.
 * @throws When the bucket or the database fails.
 */
export async function uploadDraftPhoto({
  db,
  user,
  id,
  file,
}: {
  db: Database;
  user: { id: string; role: UserRole };
  id: string;
  file: File;
}): Promise<{ kind: "success"; photo: ArticlePhoto } | NotFound | Refused> {
  if (!(await findDraft({ db, id }))) return { kind: "not-found" };

  const uploaded = await uploadMedia({ db, user, kind: "article", file });
  if (uploaded.kind === "forbidden") throw new Error("An admin was refused an article photo");
  if (uploaded.kind === "invalid") return { kind: "invalid", message: uploaded.fields.file ?? "" };

  const { media } = uploaded;
  const key = mediaKey({ kind: "article", mediaId: media.id, variant: "full" });
  const recorded = await db.transaction(async (tx) => {
    if (!(await lockDraft({ db: tx, id }))) return false;
    const attached = await attachMedia({ db: tx, mediaId: media.id, kind: "article", userId: user.id });
    if (attached.kind !== "ok") throw new Error(`Could not attach article photo ${media.id}`);
    await insertDraftAsset({ db: tx, values: { draftId: id, key, mediaId: media.id } });
    return true;
  });
  if (!recorded) {
    await discardMedia({ db, mediaId: media.id });
    return { kind: "not-found" };
  }

  const { width, height } = getMediaVariantSize({
    spec: MEDIA_VARIANTS.article.full,
    mediaWidth: media.width,
    mediaHeight: media.height,
  });
  return { kind: "success", photo: { src: key, width, height } };
}

/**
 * Stores a downloadable file and records it on the working copy.
 *
 * @returns `not-found` when the draft is gone, also if it was deleted during the upload, which takes the file with it.
 * @throws When the bucket or the database fails.
 */
export async function uploadDraftFile({
  db,
  id,
  file,
}: {
  db: Database;
  id: string;
  file: File;
}): Promise<{ kind: "success"; file: ArticleFile } | NotFound | Refused> {
  if (!(await findDraft({ db, id }))) return { kind: "not-found" };

  const stored = await storeFile({ file, formats: FILE_FORMATS });
  if (stored.kind === "invalid") return stored;

  const recorded = await db.transaction(async (tx) => {
    if (!(await lockDraft({ db: tx, id }))) return false;
    await insertDraftAsset({ db: tx, values: { draftId: id, key: stored.key, mediaId: null } });
    return true;
  });
  if (!recorded) {
    await discardFile(stored.key);
    return { kind: "not-found" };
  }

  const label = file.name.replace(/\.[^.]+$/, "");
  return { kind: "success", file: { href: stored.key, label, ext: stored.format, size: file.size } };
}

/** Deletes released files, once the transaction has committed. A failure is logged by each, and nothing is undone. */
async function discardAssets({ db, assets }: { db: Database; assets: ArticleDraftAssetRecord[] }): Promise<void> {
  for (const asset of assets) {
    if (asset.mediaId) await discardMedia({ db, mediaId: asset.mediaId });
    else await discardFile(asset.key);
  }
}

/*===== Publish =====*/
/** Today's date in Iran, whatever the server's clock zone: the date an article shows is the day it went live there. */
function todayInIran(): string {
  return fromJalali(todayInTehran()).toISOString().slice(0, 10);
}

/**
 * What the live row holds for this content. Without a cover it takes a general picture, the one picked or the first
 * (`generalImageForArticle`), locked until `db`'s transaction ends.
 */
async function liveValues({ db, content }: { db: Database; content: PublishableContent }): Promise<LiveArticleValues> {
  const { kind, category, title, summary, cover, body, en, source } = content;
  const image = cover
    ? { imageUrl: cover.src, imageWidth: cover.width, imageHeight: cover.height, generalImageId: null }
    : await generalImageForArticle({ db, chosen: content.generalImage ?? null });
  return {
    kind,
    category: KIND_CATEGORY[kind] ?? category,
    title: { fa: title, ...(en ? { en: en.title } : {}) },
    summary: { fa: summary, ...(en ? { en: en.summary } : {}) },
    ...image,
    body,
    bodyEn: en?.body ?? null,
    source: source || null,
  };
}

/**
 * Puts a locked working copy on the site, inside the caller's transaction. The working copy takes the cleaned text, so it
 * matches what went live.
 *
 * @returns The files it no longer uses, for `finishPublish` to delete once the transaction has committed (rule 7).
 */
async function goLive({
  db,
  draft,
  content,
  now,
}: {
  db: Database;
  draft: ArticleDraftRecord;
  content: PublishableContent;
  now: Date;
}) {
  /*------ The Live Row ------*/
  const values = await liveValues({ db, content });
  let feedArticleId = draft.feedArticleId;
  // Only an article that was live already can be a slide of the hero's carousel.
  let heroSlideDropped = false;
  if (feedArticleId) {
    await updateLiveArticle({ db, id: feedArticleId, values, now });
    heroSlideDropped = (await dropSlidesWithoutPhoto({ db, articleId: feedArticleId, article: values })) > 0;
  } else {
    feedArticleId = await insertLiveArticle({ db, pageId: draft.pageId, publishedOn: todayInIran(), values });
  }

  /*------ The Working Copy ------*/
  await updateDraft({
    db,
    id: draft.id,
    values: {
      content,
      liveContent: content,
      publishAt: null,
      publishMissedAt: null,
      feedArticleId,
      version: draft.version + 1,
    },
  });

  /*------ Unused Files ------*/
  const used = usedAssetKeys(content);
  const unused = (await findDraftAssets({ db, draftId: draft.id })).filter((asset) => !used.has(asset.key));
  await releaseAssets({ db, assets: unused });
  await deleteDraftAssets({ db, ids: unused.map((asset) => asset.id) });

  return { kind: "success", unused, feedArticleId, pageId: draft.pageId, heroSlideDropped } as const;
}

/** After the commit: deletes what `goLive` left unused, and records who sent it out. */
async function finishPublish({
  db,
  id,
  by,
  outcome,
}: {
  db: Database;
  id: string;
  by: string;
  outcome: Awaited<ReturnType<typeof goLive>>;
}): Promise<void> {
  await discardAssets({ db, assets: outcome.unused });
  // The log stands in for an article's history until there's one (the plan's Left Out).
  log.info(
    {
      by,
      draftId: id,
      pageId: outcome.pageId,
      feedArticleId: outcome.feedArticleId,
      filesRemoved: outcome.unused.length,
      heroSlideDropped: outcome.heroSlideDropped,
    },
    "article published",
  );
}

/**
 * Puts the saved working copy on the site, in one transaction, then deletes the files it no longer uses (rule 7).
 *
 * @param version The version the admin was looking at, so what goes out is what they saw.
 * @returns `invalid` with what's still missing as field messages. `heroSlideDropped` when the article was a slide of the
 * hero's carousel and its photo is gone from it, which takes the slide out (the plan's hero table).
 */
export async function publishDraft({
  db,
  userId,
  id,
  version,
  now = new Date(),
}: {
  db: Database;
  userId: string;
  id: string;
  version: number;
  now?: Date;
}): Promise<
  (Done & { heroSlideDropped: boolean }) | NotFound | Conflict | { kind: "invalid"; fields: Record<string, string> }
> {
  const outcome = await db.transaction(async (tx) => {
    const draft = await lockDraft({ db: tx, id });
    if (!draft) return { kind: "not-found" } as const;
    if (draft.version !== version) return { kind: "conflict" } as const;

    const parsed = parsePublishable(draft.content);
    if (!parsed.ok) return { kind: "invalid", fields: parsed.fields } as const;

    return goLive({ db: tx, draft, content: parsed.content, now });
  });

  if (outcome.kind !== "success") return outcome;

  await finishPublish({ db, id, by: userId, outcome });
  return { ...(await freshDraft({ db, id })), heroSlideDropped: outcome.heroSlideDropped };
}

/*===== Schedule =====*/
/**
 * Sets when the saved working copy goes live by itself, or moves that time.
 *
 * @returns `invalid` with what's still missing as field messages, and `past` when the time has already gone. An article
 * whose text is already what's live has nothing to send out, which only another tab can have brought about: `conflict`.
 */
export async function scheduleDraft({
  db,
  userId,
  id,
  version,
  publishAt,
  now = new Date(),
}: {
  db: Database;
  userId: string;
  id: string;
  version: number;
  publishAt: Date;
  now?: Date;
}): Promise<Done | NotFound | Conflict | { kind: "past" } | { kind: "invalid"; fields: Record<string, string> }> {
  if (publishAt <= now) return { kind: "past" };

  const outcome = await db.transaction(async (tx) => {
    const draft = await lockDraft({ db: tx, id });
    if (!draft) return { kind: "not-found" } as const;
    if (draft.version !== version || draftState(draft) === "published") return { kind: "conflict" } as const;

    const parsed = parsePublishable(draft.content);
    if (!parsed.ok) return { kind: "invalid", fields: parsed.fields } as const;

    await updateDraft({ db: tx, id, values: { publishAt, publishMissedAt: null, version: draft.version + 1 } });
    return { kind: "success" } as const;
  });

  if (outcome.kind !== "success") return outcome;
  log.info({ userId, draftId: id, publishAt }, "article scheduled");
  return freshDraft({ db, id });
}

/** Stops it going live by itself. It goes back to the state it had: a draft, or live with changes waiting. */
export async function cancelSchedule({
  db,
  userId,
  id,
  version,
}: {
  db: Database;
  userId: string;
  id: string;
  version: number;
}): Promise<Done | NotFound | Conflict> {
  const outcome = await db.transaction(async (tx) => {
    const draft = await lockDraft({ db: tx, id });
    if (!draft) return { kind: "not-found" } as const;
    if (draft.version !== version || !draft.publishAt) return { kind: "conflict" } as const;

    await updateDraft({ db: tx, id, values: { publishAt: null, version: draft.version + 1 } });
    return { kind: "success" } as const;
  });

  if (outcome.kind !== "success") return outcome;
  log.info({ userId, draftId: id }, "article's schedule cancelled");
  return freshDraft({ db, id });
}

/**
 * Sends out one article if its time has come. The check is made on the locked row, so an article is only ever sent once,
 * and one cancelled, moved or published by hand since the timer looked is left alone.
 *
 * One that no longer has what publishing asks for ends its schedule here and is reported: the list and its page show the
 * problem, and it's the admin who sends it out once it's fixed. Both move its version on, so a tab still open on it can't
 * save over what happened.
 */
async function publishIfDue({
  db,
  id,
  now,
}: {
  db: Database;
  id: string;
  now: Date;
}): Promise<"published" | "missed" | "left"> {
  const outcome = await db.transaction(async (tx) => {
    const draft = await lockDraft({ db: tx, id });
    if (!draft?.publishAt || draft.publishAt > now) return { kind: "left" } as const;

    const parsed = parsePublishable(draft.content);
    if (parsed.ok) return goLive({ db: tx, draft, content: parsed.content, now });

    await updateDraft({
      db: tx,
      id,
      values: { publishAt: null, publishMissedAt: draft.publishAt, version: draft.version + 1 },
    });
    return { kind: "missed", pageId: draft.pageId, missing: Object.keys(parsed.fields) } as const;
  });

  if (outcome.kind === "left") return "left";
  if (outcome.kind === "missed") {
    const { pageId, missing } = outcome;
    // With an error, which is what sends a log line on to the error viewer.
    const err = new Error("A scheduled article no longer has what publishing asks for");
    log.error({ err, draftId: id, pageId, missing }, "scheduled article didn't go live");
    return "missed";
  }

  await finishPublish({ db, id, by: "schedule", outcome });
  return "published";
}

/**
 * Sends out every article whose time has come. One that fails is logged and tried again on the next run, and doesn't hold
 * up the others.
 */
export async function publishDueDrafts({ db, now = new Date() }: { db: Database; now?: Date }): Promise<{
  published: number;
  missed: number;
}> {
  const counts = { published: 0, missed: 0 };
  for (const id of await findDueDraftIds({ db, now })) {
    try {
      const result = await publishIfDue({ db, id, now });
      if (result !== "left") counts[result] += 1;
    } catch (error) {
      log.error({ err: error, draftId: id }, "scheduled article failed to publish");
    }
  }
  return counts;
}

/*===== Unpublish =====*/
/** Takes it off the site and leaves it a draft, keeping its text, its files and its address. */
export async function unpublishDraft({
  db,
  userId,
  id,
}: {
  db: Database;
  userId: string;
  id: string;
}): Promise<Done | NotFound | Conflict> {
  const outcome = await db.transaction(async (tx) => {
    const draft = await lockDraft({ db: tx, id });
    if (!draft) return { kind: "not-found" } as const;
    if (!draft.feedArticleId) return { kind: "conflict" } as const;

    await deleteLiveArticle({ db: tx, id: draft.feedArticleId });
    // A schedule goes too: an article taken off the site shouldn't come back by itself.
    await updateDraft({
      db: tx,
      id,
      values: { feedArticleId: null, liveContent: null, publishAt: null, publishMissedAt: null },
    });
    return { kind: "success", pageId: draft.pageId } as const;
  });

  if (outcome.kind !== "success") return outcome;
  log.info({ userId, draftId: id, pageId: outcome.pageId }, "article unpublished");
  return freshDraft({ db, id });
}

/*===== Discard =====*/
/** Puts back what's on the site. The files of the discarded edits stay until the next publish (rule 7). */
export async function discardChanges({
  db,
  userId,
  id,
  version,
}: {
  db: Database;
  userId: string;
  id: string;
  version: number;
}): Promise<Done | NotFound | Conflict> {
  const outcome = await db.transaction(async (tx) => {
    const draft = await lockDraft({ db: tx, id });
    if (!draft) return { kind: "not-found" } as const;
    if (draft.version !== version || !draft.liveContent) return { kind: "conflict" } as const;

    await updateDraft({
      db: tx,
      id,
      values: { content: draft.liveContent, publishAt: null, publishMissedAt: null, version: draft.version + 1 },
    });
    return { kind: "success" } as const;
  });

  if (outcome.kind !== "success") return outcome;
  log.info({ userId, draftId: id }, "article draft's changes discarded");
  return freshDraft({ db, id });
}

/*===== Delete =====*/
/** Deletes a draft and its files for good. Only an article that isn't on the site, or about to be. */
export async function deleteDraft({
  db,
  userId,
  id,
}: {
  db: Database;
  userId: string;
  id: string;
}): Promise<{ kind: "success" } | NotFound | Conflict> {
  const outcome = await db.transaction(async (tx) => {
    const draft = await lockDraft({ db: tx, id });
    if (!draft) return { kind: "not-found" } as const;
    if (draft.feedArticleId || draft.publishAt) return { kind: "conflict" } as const;

    const assets = await findDraftAssets({ db: tx, draftId: id });
    await releaseAssets({ db: tx, assets });
    await deleteDraftRow({ db: tx, id });
    return { kind: "success", assets, pageId: draft.pageId } as const;
  });

  if (outcome.kind !== "success") return outcome;
  await discardAssets({ db, assets: outcome.assets });
  log.info({ userId, draftId: id, pageId: outcome.pageId }, "article draft deleted");
  return { kind: "success" };
}
