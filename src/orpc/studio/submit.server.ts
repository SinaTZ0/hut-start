import type { Database } from "#/db/client.server";
import { storedPage } from "#/content/pages";
import { createLogger } from "#/lib/logger.server";
import { PAGES, pageName } from "#/lib/pages";
import { findPageContent } from "#/orpc/page/repository";
import { replacePage } from "#/orpc/page/service";
import { listPageMeta } from "#/orpc/page-meta/service";
import { bridgeHealth, BridgeError, closeEventStream } from "#/orpc/studio/bridge.server";
import type { ChatRefusal } from "#/orpc/studio/chat.server";
import type { SubmitChoice, SubmitReview } from "#/orpc/studio/contract";
import { findChat, insertPageCopy, lockChat, markSubmitted, type StudioChatRecord } from "#/orpc/studio/repository";
import {
  type BoxPage,
  getBox,
  getBoxChanges,
  listBoxPages,
  stopBox,
  SupervisorError,
} from "#/orpc/studio/supervisor.server";

const log = createLogger("studio-submit");

/*===== Submit, Content Only =====*/
// A request whose agent changed only stored page documents goes live at once: each changed document is written
// through the page store, checked by the page's schema, with a copy of the one it replaces (cms-plan.md → How a
// Submitted Change Goes Live, 1). A page changed on the site since the request's database was copied is shown to the
// admin to choose, never written over in silence. Code goes another way (slice 5); until then a request that changed
// code can't be submitted.

/*------ Outcomes ------*/

/**
 * Why a request can't be submitted now: what `ChatRefusal` says for a message, `undated` (its box was made before
 * submit existed, so nothing says what changed on the site meanwhile), and `starting` (its box runs but its bridge
 * doesn't answer yet: it checks the code out and starts the dev server first).
 */
export type SubmitRefusal = ChatRefusal | "undated" | "starting";

type NotFound = { kind: "not-found" };
type Refused = { kind: "refused"; failure: SubmitRefusal };

export type SubmitResult =
  | { kind: "success"; written: string[] }
  | NotFound
  | Refused
  /** The request changed code: the files, uploads left out, and what the gate decided. */
  | CodeChange
  /** A page changed on the site after the review, or one the admin wasn't asked about: review again. */
  | { kind: "conflict" }
  /** The page's schema refused the request's document; nothing was written. */
  | { kind: "invalid"; name: string; message: string };

/** Files the admin attached, which the bridge saves in the clone: not code (slice 6 makes them media). */
const UPLOADS = "public/uploads/";

type CodeChange = { kind: "code"; files: string[]; pr: boolean; sharedCode: boolean };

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
}): Promise<Refused | CodeChange | { kind: "ready"; changes: Change[] }> {
  if (chat.blockedAt) return { kind: "refused", failure: "blocked" };
  if (chat.submittedAt) return { kind: "refused", failure: "submitted" };
  if (!chat.boxId) return { kind: "refused", failure: "wrong-state" };
  if (!chat.pageDates) return { kind: "refused", failure: "undated" };

  let boxPages: BoxPage[];
  let code: CodeChange;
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
    code = { kind: "code", files, pr: changes.score.pr, sharedCode: changes.score.sharedCode };
  } catch (error) {
    if (error instanceof BridgeError) return { kind: "refused", failure: "starting" };
    if (!(error instanceof SupervisorError)) throw error;
    if (error.failure === "not-found") return { kind: "refused", failure: "wrong-state" };
    return { kind: "refused", failure: error.failure };
  }

  if (code.files.length > 0) return code;
  return { kind: "ready", changes: await findChanges({ db, dates: chat.pageDates, boxPages }) };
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
  if (read.kind !== "ready") return read;

  const overrides = new Map((await listPageMeta({ db })).map((meta) => [meta.pageId, meta]));
  return {
    kind: "ready",
    pages: read.changes.map((change) => {
      const entry = entryOf(change.pageId);
      return {
        pageId: change.pageId,
        name: pageName({ entry, overrides }),
        path: entry.path,
        changedOnSite: change.changedOnSite,
        siteUpdatedAt: change.siteUpdatedAt,
      };
    }),
  };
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
  if (read.kind !== "ready") return read;
  const dates = chat.pageDates ?? {};

  const result = await db
    .transaction(async (tx): Promise<SubmitResult> => {
      const locked = await lockChat({ db: tx, id });
      if (!locked) throw new NoSubmit({ kind: "not-found" });
      if (locked.submittedAt) throw new NoSubmit({ kind: "refused", failure: "submitted" });

      const written: string[] = [];
      for (const change of read.changes) {
        // Locked from here to the commit: the date read here is the one the write replaces.
        const live = await findPageContent({ db: tx, pageId: change.pageId, lock: true });
        if (!sameDate(live?.updatedAt ?? null, dates[change.pageId])) {
          const choice = choices[change.pageId];
          if (choice === undefined) throw new NoSubmit({ kind: "conflict" });
          if (choice === "site") continue;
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
          const overrides = new Map((await listPageMeta({ db: tx })).map((meta) => [meta.pageId, meta]));
          log.warn({ chatId: id, pageId: change.pageId }, "a submitted document was refused by its page's schema");
          throw new NoSubmit({
            kind: "invalid",
            name: pageName({ entry: entryOf(change.pageId), overrides }),
            message: outcome.message,
          });
        }
        written.push(change.pageId);
      }
      await markSubmitted({ db: tx, id });
      return { kind: "success", written };
    })
    .catch((error: unknown) => {
      if (error instanceof NoSubmit) return error.result;
      throw error;
    });
  if (result.kind !== "success") return result;

  log.info({ chatId: id, userId, pages: result.written }, "studio request submitted");
  closeEventStream(id);
  if (chat.boxId) {
    await stopBox(chat.boxId).catch((error: unknown) =>
      log.warn({ err: error, chatId: id }, "stopping the box failed"),
    );
  }
  return result;
}
