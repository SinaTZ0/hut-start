import type { Database } from "#/db/client.server";
import { storedPage } from "#/content/pages";
import { createLogger } from "#/lib/logger.server";
import { PAGES, pageName } from "#/lib/pages";
import { processImage } from "#/orpc/media/processing.server";
import { findMediaByIds } from "#/orpc/media/repository";
import { storeImage } from "#/orpc/media/service";
import { contentAssets } from "#/orpc/page/mapper";
import { findPageContent } from "#/orpc/page/repository";
import { replacePage } from "#/orpc/page/service";
import { listPageMeta } from "#/orpc/page-meta/service";
import { bridgeHealth, BridgeError, closeEventStream } from "#/orpc/studio/bridge.server";
import type { ChatRefusal } from "#/orpc/studio/chat.server";
import type { SubmitChoice, SubmitReview } from "#/orpc/studio/contract";
import {
  clearWaitingPages,
  findAttachmentPhotos,
  findChat,
  insertPageCopy,
  lockChat,
  markSending,
  markSent,
  markSubmitted,
  type StudioChatRecord,
  unmarkSending,
} from "#/orpc/studio/repository";
import {
  type BoxPage,
  getBox,
  getBoxChanges,
  listBoxPages,
  stopBox,
  submitBoxCode,
  SupervisorError,
} from "#/orpc/studio/supervisor.server";

const log = createLogger("studio-submit");

/*===== Submit =====*/
// cms-plan.md → How a Submitted Change Goes Live. A request whose agent changed only stored page documents goes live
// at once: each changed document is written through the page store, checked by the page's schema, with a copy of the
// one it replaces. A page changed on the site since the request's database was copied is shown to the admin to
// choose, never written over in silence.
//
// A request that changed code sends the code to the supervisor, which checks it in the box and pushes one commit to
// `main` or opens a PR (`tools/agent-supervisor/submit.go`). Its documents may need that code, so they're kept on the
// request, waiting, and written the same way once the site runs it: the admin writes them, and a document the live
// schema refuses or would cut short is `not-live`, never written in part.

/*------ Outcomes ------*/

/**
 * Why a request can't be submitted now: what `ChatRefusal` says for a message, `undated` (its box was made before
 * submit existed, so nothing says what changed on the site meanwhile), `starting` (its box runs but its bridge
 * doesn't answer yet: it checks the code out and starts the dev server first), and `sending` (its code is being
 * checked and pushed).
 */
export type SubmitRefusal = ChatRefusal | "undated" | "starting" | "sending";

type NotFound = { kind: "not-found" };
type Refused = { kind: "refused"; failure: SubmitRefusal };

export type SubmitResult =
  | { kind: "success"; written: string[] }
  | NotFound
  | Refused
  /** The code went one of the gate's ways; `waiting` documents wait for it. */
  | { kind: "sent"; route: "commit" | "pr"; url: string; waiting: number }
  /** A page changed on the site after the review, or one the admin wasn't asked about: review again. */
  | { kind: "conflict" }
  /** The page's schema refused the request's document; nothing was written. */
  | { kind: "invalid"; name: string; message: string }
  /** A waiting document needs code the site doesn't run yet; nothing was written. */
  | { kind: "not-live"; name: string };

/** Files the admin attached, which the bridge saves in the clone: not code (a photo for a page is media). */
const UPLOADS = "public/uploads/";

/**
 * The request changed code: the files, uploads left out, what the gate decided, the new routes it wasn't for, and the
 * pages that would wait.
 */
type CodeChange = {
  kind: "code";
  files: string[];
  pr: boolean;
  sharedCode: boolean;
  otherRoutes: string[];
  changes: Change[];
};

/** Its documents are written now: from its box, or the ones that waited for its code. */
type Ready = { kind: "ready"; waiting: boolean; changes: Change[] };

/*------ What Changed ------*/

type Change = {
  pageId: string;
  /** The request's document. */
  content: unknown;
  /** The live page's date now, null when it has none stored. */
  siteUpdatedAt: Date | null;
  /** The live page changed after the request's box was made. */
  changedOnSite: boolean;
};

const sameDate = (a: Date | null, b: string | undefined) => (a?.getTime() ?? null) === (b ? Date.parse(b) : null);

/**
 * The pages the request changed: a document in its box whose date isn't the one the live page had when the box was
 * made, and which differs from the live one now. Documents of pages the site doesn't have are left out (a new page
 * is code).
 */
async function findChanges({
  db,
  dates,
  boxPages,
}: {
  db: Database;
  dates: Record<string, string>;
  boxPages: BoxPage[];
}): Promise<Change[]> {
  const changes: Change[] = [];
  for (const boxPage of boxPages) {
    if (sameDate(boxPage.updatedAt, dates[boxPage.pageId])) continue;
    const page = storedPage(boxPage.pageId);
    if (!page) {
      log.warn({ pageId: boxPage.pageId }, "a box holds a document for a page the site doesn't have; left out");
      continue;
    }
    const live = await findPageContent({ db, pageId: boxPage.pageId });
    const current = page.schema.safeParse(live?.content ?? page.initial);
    if (current.success && JSON.stringify(current.data) === JSON.stringify(boxPage.content)) continue;
    const siteUpdatedAt = live?.updatedAt ?? null;
    changes.push({
      pageId: boxPage.pageId,
      content: boxPage.content,
      siteUpdatedAt,
      changedOnSite: !sameDate(siteUpdatedAt, dates[boxPage.pageId]),
    });
  }
  return changes.toSorted((a, b) => a.pageId.localeCompare(b.pageId));
}

/** The documents waiting for the request's code, against the live pages now. */
async function findWaiting({
  db,
  dates,
  waiting,
}: {
  db: Database;
  dates: Record<string, string>;
  waiting: Record<string, unknown>;
}): Promise<Change[]> {
  const changes: Change[] = [];
  for (const [pageId, content] of Object.entries(waiting)) {
    const live = await findPageContent({ db, pageId });
    const siteUpdatedAt = live?.updatedAt ?? null;
    changes.push({ pageId, content, siteUpdatedAt, changedOnSite: !sameDate(siteUpdatedAt, dates[pageId]) });
  }
  return changes.toSorted((a, b) => a.pageId.localeCompare(b.pageId));
}

/**
 * Whether the request can be submitted now, and what it would carry: its box must be there and its agent idle, with
 * every event it logged stored. Whether code changed is the supervisor's diff of the box's branch against the commit
 * it was made from, never the box's own word (a stopped box is started for it).
 */
async function readRequest({
  db,
  chat,
}: {
  db: Database;
  chat: StudioChatRecord;
}): Promise<Refused | CodeChange | Ready> {
  if (chat.blockedAt) return { kind: "refused", failure: "blocked" };
  if (chat.sendingAt) return { kind: "refused", failure: "sending" };
  if (!chat.pageDates) return { kind: "refused", failure: chat.submittedAt ? "submitted" : "undated" };
  if (chat.submittedAt) {
    if (!chat.waitingPages) return { kind: "refused", failure: "submitted" };
    return {
      kind: "ready",
      waiting: true,
      changes: await findWaiting({ db, dates: chat.pageDates, waiting: chat.waitingPages }),
    };
  }
  if (!chat.boxId) return { kind: "refused", failure: "wrong-state" };

  let boxPages: BoxPage[];
  let code: Omit<CodeChange, "changes">;
  try {
    const box = await getBox(chat.boxId);
    if (box.state === "starting") return { kind: "refused", failure: "wrong-state" };
    if (box.state === "running") {
      const health = await bridgeHealth(chat.boxId);
      if (health.agent !== "idle" || health.lastN > chat.lastN) return { kind: "refused", failure: "turn-running" };
    }
    boxPages = await listBoxPages(chat.boxId);
    const changes = await getBoxChanges(chat.boxId);
    const files = changes.files.map((file) => file.path).filter((path) => !path.startsWith(UPLOADS));
    const own = new Set(ownRoutes(chat));
    const otherRoutes = changes.routes.filter((path) => !own.has(path));
    code = {
      kind: "code",
      files,
      pr: changes.score.pr || otherRoutes.length > 0,
      sharedCode: changes.score.sharedCode,
      otherRoutes,
    };
  } catch (error) {
    if (error instanceof BridgeError) return { kind: "refused", failure: "starting" };
    if (!(error instanceof SupervisorError)) throw error;
    if (error.failure === "not-found") return { kind: "refused", failure: "wrong-state" };
    return { kind: "refused", failure: error.failure };
  }

  const changes = await findChanges({ db, dates: chat.pageDates, boxPages });
  if (code.files.length > 0) return { ...code, changes };
  return { kind: "ready", waiting: false, changes };
}

/**
 * The routes a request may add (docs/future-plan/cms/studio-rework.md → 6): a copy's new page, and a department's labs
 * page with it (`copyTarget`). A change or something else adds none; a planned new page made the request a copy.
 */
function ownRoutes(chat: StudioChatRecord): string[] {
  if (chat.kind !== "copy" || !chat.newPagePath) return [];
  const like = PAGES.find((one) => one.id === chat.pageId);
  return like?.group === "department" ? [chat.newPagePath, `${chat.newPagePath}/labs`] : [chat.newPagePath];
}

/** The registry's entry for a changed page, which every stored page has. */
function entryOf(pageId: string) {
  const entry = PAGES.find((one) => one.id === pageId);
  if (!entry) throw new Error(`The stored page ${pageId} isn't in the registry`);
  return entry;
}

/*------ Review ------*/

/** What a submit of the request would write, for the admin to see and choose before it does. */
export async function reviewSubmit({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<NotFound | Refused | SubmitReview> {
  const chat = await findChat({ db, id });
  if (!chat) return { kind: "not-found" };
  const read = await readRequest({ db, chat });
  if (read.kind === "refused") return read;

  const overrides = new Map((await listPageMeta({ db })).map((meta) => [meta.pageId, meta]));
  const pages = read.changes.map((change) => {
    const entry = entryOf(change.pageId);
    return {
      pageId: change.pageId,
      name: pageName({ entry, overrides }),
      path: entry.path,
      changedOnSite: change.changedOnSite,
      siteUpdatedAt: change.siteUpdatedAt,
    };
  });
  if (read.kind === "code") {
    return {
      kind: "code",
      files: read.files,
      pr: read.pr,
      sharedCode: read.sharedCode,
      otherRoutes: read.otherRoutes,
      pages,
    };
  }
  return { kind: "ready", pages };
}

/*------ Submit ------*/

/** Ends the transaction without writing anything, with the outcome to report. */
class NoSubmit extends Error {
  constructor(readonly result: SubmitResult) {
    super("studio submit not written");
  }
}

/**
 * Writes the request's changed page documents to the site, all or none, and makes the request read only. A page
 * changed on the site meanwhile is written only when the admin chose the request's version (`choices`); one with no
 * choice ends the submit as `conflict`, so the admin reviews again. The box is stopped after: nothing more happens in
 * it.
 */
export async function submitRequest({
  db,
  userId,
  id,
  choices,
}: {
  db: Database;
  userId: string;
  id: string;
  choices: Record<string, SubmitChoice>;
}): Promise<SubmitResult> {
  const chat = await findChat({ db, id });
  if (!chat) return { kind: "not-found" };
  const read = await readRequest({ db, chat });
  if (read.kind === "refused") return read;
  if (read.kind === "code") return sendCode({ db, chat, changes: read.changes, otherRoutes: read.otherRoutes });
  const dates = chat.pageDates ?? {};
  // Before the transaction: the bucket is slow, and nothing is locked meanwhile.
  await bringPhotos({ db, chatId: id, userId, changes: read.changes });

  const result = await db
    .transaction(async (tx): Promise<SubmitResult> => {
      const locked = await lockChat({ db: tx, id });
      if (!locked) throw new NoSubmit({ kind: "not-found" });
      // What was read must still be what the request is: not submitted, or its pages still waiting.
      if (read.waiting ? !locked.waitingPages || locked.sendingAt : locked.submittedAt) {
        throw new NoSubmit({ kind: "refused", failure: "submitted" });
      }

      const written: string[] = [];
      for (const change of read.changes) {
        // Locked from here to the commit: the date read here is the one the write replaces.
        const live = await findPageContent({ db: tx, pageId: change.pageId, lock: true });
        if (!sameDate(live?.updatedAt ?? null, dates[change.pageId])) {
          const choice = choices[change.pageId];
          if (choice === undefined) throw new NoSubmit({ kind: "conflict" });
          if (choice === "site") continue;
        }
        if (read.waiting && !runsOnLiveCode(change)) {
          throw new NoSubmit({ kind: "not-live", name: await nameOf({ db: tx, pageId: change.pageId }) });
        }
        const outcome = await replacePage({
          db: tx,
          userId,
          pageId: change.pageId,
          content: change.content,
          beforeSave: ({ db: inWrite, current }) =>
            insertPageCopy({
              db: inWrite,
              chatId: id,
              pageId: change.pageId,
              content: current,
              updatedAt: live?.updatedAt ?? null,
            }),
        });
        if (outcome.kind === "not-found") throw new NoSubmit({ kind: "conflict" });
        if (outcome.kind === "invalid") {
          log.warn({ chatId: id, pageId: change.pageId }, "a submitted document was refused by its page's schema");
          throw new NoSubmit({
            kind: "invalid",
            name: await nameOf({ db: tx, pageId: change.pageId }),
            message: outcome.message,
          });
        }
        written.push(change.pageId);
      }
      if (read.waiting) await clearWaitingPages({ db: tx, id });
      else await markSubmitted({ db: tx, id });
      return { kind: "success", written };
    })
    .catch((error: unknown) => {
      if (error instanceof NoSubmit) return error.result;
      throw error;
    });
  if (result.kind !== "success") return result;

  log.info({ chatId: id, userId, pages: result.written, waiting: read.waiting }, "studio request submitted");
  if (!read.waiting) await endBox(chat);
  return result;
}

/*------ Photos ------*/

/**
 * Brings the photos the request's documents use to the site: each a `media` row with its variants in the site's store,
 * made again from the app's copy of the attachment (never from the box's files), under the id it had in the box, so the
 * documents need no change. Left unattached: the write attaches each to its page, and one a refused or cancelled write
 * leaves is the hourly cleanup's (docs/backend/media.md → Cleanup). A photo the site has already, the page's own or
 * one an earlier try brought, isn't made again; an id that's neither the site's nor the request's is the write's to
 * refuse.
 */
async function bringPhotos({
  db,
  chatId,
  userId,
  changes,
}: {
  db: Database;
  chatId: string;
  userId: string;
  changes: Change[];
}): Promise<void> {
  const used = new Set<string>();
  for (const change of changes) {
    const page = storedPage(change.pageId);
    const parsed = page?.schema.safeParse(change.content);
    if (!page || !parsed?.success) continue;
    for (const mediaId of contentAssets({ schema: page.schema, content: parsed.data }).mediaIds) used.add(mediaId);
  }
  if (used.size === 0) return;
  const onSite = new Set((await findMediaByIds({ db, ids: [...used] })).map((record) => record.id));
  const photos = await findAttachmentPhotos({ db, chatId, mediaIds: [...used].filter((one) => !onSite.has(one)) });
  for (const photo of photos) {
    const file = new File([new Uint8Array(photo.bytes)], photo.name);
    const processed = await processImage({ file, kind: "portrait" });
    // It was made once already, when it was sent; the write refuses the photo if it ever isn't.
    if (processed.kind === "invalid") continue;
    await storeImage({ db, kind: "portrait", mediaId: photo.mediaId, image: processed.image, userId });
    log.info({ chatId, mediaId: photo.mediaId }, "a request's photo brought to the site");
  }
}

/** Nothing more happens in a submitted request's box: its event stream ends and it stops. */
async function endBox(chat: StudioChatRecord): Promise<void> {
  closeEventStream(chat.id);
  if (chat.boxId) {
    await stopBox(chat.boxId).catch((error: unknown) =>
      log.warn({ err: error, chatId: chat.id }, "stopping the box failed"),
    );
  }
}

async function nameOf({ db, pageId }: { db: Database; pageId: string }): Promise<string> {
  const overrides = new Map((await listPageMeta({ db })).map((meta) => [meta.pageId, meta]));
  return pageName({ entry: entryOf(pageId), overrides });
}

/*------ Code ------*/

/**
 * Whether the site's code takes a waiting document whole: its schema accepts it and keeps every value. Code that
 * isn't live yet shows as a refusal, or as a schema that drops the fields the new code added.
 */
function runsOnLiveCode(change: Change): boolean {
  const page = storedPage(change.pageId);
  if (!page) return false;
  const parsed = page.schema.safeParse(change.content);
  return parsed.success && keepsAll(change.content, parsed.data);
}

/** Every value in `input` is in `output` as it was (`output` may add defaults). */
function keepsAll(input: unknown, output: unknown): boolean {
  if (Array.isArray(input)) {
    return Array.isArray(output) && input.length === output.length && input.every((v, i) => keepsAll(v, output[i]));
  }
  if (input !== null && typeof input === "object") {
    if (output === null || typeof output !== "object" || Array.isArray(output)) return false;
    const kept = output as Record<string, unknown>;
    return Object.entries(input).every(([key, value]) => keepsAll(value, kept[key]));
  }
  return Object.is(input, output);
}

/**
 * Sends the request's code: the request is read only from here, the supervisor checks and pushes it (minutes), and
 * the documents it changed are kept to wait for it. A push that fails leaves the request as it was, to submit again.
 */
async function sendCode({
  db,
  chat,
  changes,
  otherRoutes,
}: {
  db: Database;
  chat: StudioChatRecord;
  changes: Change[];
  otherRoutes: string[];
}): Promise<SubmitResult> {
  const id = chat.id;
  const boxId = chat.boxId;
  if (!boxId) return { kind: "refused", failure: "wrong-state" };
  const claimed = await db.transaction(async (tx) => {
    const locked = await lockChat({ db: tx, id });
    if (!locked || locked.submittedAt) return false;
    await markSending({ db: tx, id });
    return true;
  });
  if (!claimed) return { kind: "refused", failure: "submitted" };

  let sent;
  try {
    sent = await submitBoxCode({ id: boxId, title: chat.title, request: id, otherRoutes });
  } catch (error) {
    await unmarkSending({ db, id });
    if (!(error instanceof SupervisorError)) throw error;
    log.warn({ err: error, chatId: id }, "sending a request's code failed");
    if (error.failure === "not-found") return { kind: "refused", failure: "wrong-state" };
    return { kind: "refused", failure: error.failure };
  }

  const waiting =
    changes.length > 0 ? Object.fromEntries(changes.map((change) => [change.pageId, change.content])) : null;
  await markSent({
    db,
    id,
    code: {
      route: sent.route,
      url: sent.url,
      sha: sent.sha,
      branch: sent.branch,
      failedChecks: sent.checks.filter((check) => !check.passed).map((check) => check.name),
    },
    waitingPages: waiting,
  });
  log.info({ chatId: id, route: sent.route, sha: sent.sha, reasons: sent.reasons }, "studio request's code sent");
  await endBox(chat);
  return { kind: "sent", route: sent.route, url: sent.url, waiting: changes.length };
}
