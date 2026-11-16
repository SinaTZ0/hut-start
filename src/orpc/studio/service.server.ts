import { storedPage } from "#/content/pages";
import type { Database } from "#/db/client.server";
import { PAGES } from "#/lib/pages";
import { BOX_FAILURES, type BoxFailure, type BoxState, MAKE_GIVE_UP_MS } from "#/orpc/studio/constants";
import type { StudioOverview, StudioRequest } from "#/orpc/studio/contract";
import { closeEventStream, ensureEventStream, forgetBridge } from "#/orpc/studio/bridge.server";
import { makeBoxJob } from "#/orpc/studio/jobs.server";
import {
  deleteChat,
  findChat,
  findChats,
  findChatsWithBoxes,
  findUnusedChat,
  insertChat,
  renameChat,
  setBoxError,
  setChatPage,
  type StudioChatRecord,
} from "#/orpc/studio/repository";
import {
  deleteBox,
  listBoxes,
  startBox,
  stopBox,
  type SupervisorBox,
  SupervisorError,
  type SupervisorFailure,
  supervisorConfigured,
} from "#/orpc/studio/supervisor.server";

/*===== Outcomes =====*/
type NotFound = { kind: "not-found" };
/** The supervisor couldn't do it (`SupervisorFailure`), or the box's state doesn't allow it (`wrong-state`). */
type Refused = { kind: "refused"; failure: Exclude<SupervisorFailure, "not-found"> | "wrong-state" };
type Done = { kind: "success" };

/*===== Box State =====*/

/**
 * What the studio shows of a request's box. The box's own state comes from the supervisor (`boxes`, null when it
 * didn't answer); the request only knows whether one was made.
 */
function boxStateOf({
  chat,
  boxes,
  now,
}: {
  chat: StudioChatRecord;
  boxes: Map<string, SupervisorBox> | null;
  now: number;
}): { state: BoxState; failure?: BoxFailure } {
  if (!chat.boxId) {
    const failure = BOX_FAILURES.find((known) => known === chat.boxError);
    if (failure) return { state: "failed", failure };
    // A run lost when the app stopped leaves nothing to record its end.
    if (now - chat.updatedAt.getTime() > MAKE_GIVE_UP_MS) return { state: "failed", failure: "failed" };
    return { state: "making" };
  }
  if (!boxes) return { state: "unknown" };
  const box = boxes.get(chat.boxId);
  return { state: box ? box.state : "gone" };
}

function toRequest({
  chat,
  boxes,
  now,
}: {
  chat: StudioChatRecord;
  boxes: Map<string, SupervisorBox> | null;
  now: number;
}): StudioRequest {
  return {
    id: chat.id,
    title: chat.title,
    createdAt: chat.createdAt,
    boxId: chat.boxId,
    blocked: chat.blockedAt !== null,
    previewUrl: (chat.boxId && boxes?.get(chat.boxId)?.previewUrl) || null,
    submittedAt: chat.submittedAt,
    sending: chat.sendingAt !== null,
    code: chat.code ? { route: chat.code.route, url: chat.code.url } : null,
    pagesWaiting: chat.waitingPages !== null,
    pagePath: (chat.pageId && PAGES.find((entry) => entry.id === chat.pageId)?.path) || null,
    ...boxStateOf({ chat, boxes, now }),
  };
}

/** The supervisor's boxes by id; null when it isn't set up or didn't answer. */
async function readBoxes(): Promise<Map<string, SupervisorBox> | null> {
  if (!supervisorConfigured()) return null;
  try {
    return new Map((await listBoxes()).map((box) => [box.id, box]));
  } catch (error) {
    if (error instanceof SupervisorError) return null;
    throw error;
  }
}

/*===== Reads =====*/

/** Every request, the newest first, each with its box's state, and whether the studio can reach its boxes. */
export async function listRequests({ db }: { db: Database }): Promise<StudioOverview> {
  const [chats, boxes] = await Promise.all([findChats({ db }), readBoxes()]);
  const now = Date.now();
  return {
    configured: supervisorConfigured(),
    reachable: boxes !== null,
    requests: chats.map((chat) => toRequest({ chat, boxes, now })),
  };
}

/*===== Changes =====*/

/** A failure the supervisor reported, as the outcome the procedure maps. */
function refusal(error: unknown): Refused | NotFound {
  if (!(error instanceof SupervisorError)) throw error;
  // The request exists, so a box the supervisor doesn't know was deleted: nothing to act on.
  if (error.failure === "not-found") return { kind: "refused", failure: "wrong-state" };
  return { kind: "refused", failure: error.failure };
}

/**
 * A new request, its box made in the background (`studio.make-box`). The newest one never written in is opened again
 * instead, as the prototype does, so New request clicked twice doesn't pile up empty requests and boxes; unless its
 * box is gone.
 */
export async function createRequest({
  db,
  userId,
  pageId: asked,
}: {
  db: Database;
  userId: string;
  /** A stored page to open it on, for that page's content only; any other id opens a plain request. */
  pageId?: string;
}): Promise<{ kind: "success"; id: string } | Refused> {
  if (!supervisorConfigured()) return { kind: "refused", failure: "unconfigured" };
  const pageId = asked && storedPage(asked) ? asked : null;
  const unused = await findUnusedChat({ db });
  if (unused && boxStateOf({ chat: unused, boxes: await readBoxes(), now: Date.now() }).state !== "gone") {
    if (unused.pageId !== pageId) await setChatPage({ db, id: unused.id, pageId });
    return { kind: "success", id: unused.id };
  }
  // The job exists the moment the row does: a crash between the two can't leave a request no box will come for.
  const chat = await db.transaction(async (tx) => {
    const inserted = await insertChat({ db: tx, userId, pageId });
    await makeBoxJob.enqueue({ data: { chatId: inserted.id }, db: tx });
    return inserted;
  });
  return { kind: "success", id: chat.id };
}

/**
 * Starts a request's stopped box, or, when making its box failed, tries again. A box that runs is left as it is.
 */
export async function startRequest({ db, id }: { db: Database; id: string }): Promise<Done | Refused | NotFound> {
  const chat = await findChat({ db, id });
  if (!chat) return { kind: "not-found" };

  const { state } = boxStateOf({ chat, boxes: null, now: Date.now() });
  if (state === "failed") {
    await db.transaction(async (tx) => {
      await setBoxError({ db: tx, id, boxError: null });
      await makeBoxJob.enqueue({ data: { chatId: id }, db: tx });
    });
    return { kind: "success" };
  }
  if (!chat.boxId) return { kind: "refused", failure: "wrong-state" };

  try {
    await startBox(chat.boxId);
  } catch (error) {
    return refusal(error);
  }
  // The page watching it reads the box's events again; with nobody watching, the stream lets go once it's idle.
  if (!chat.blockedAt) ensureEventStream({ chatId: id, boxId: chat.boxId });
  return { kind: "success" };
}

export async function stopRequest({ db, id }: { db: Database; id: string }): Promise<Done | Refused | NotFound> {
  const chat = await findChat({ db, id });
  if (!chat) return { kind: "not-found" };
  if (!chat.boxId) return { kind: "refused", failure: "wrong-state" };

  try {
    await stopBox(chat.boxId);
  } catch (error) {
    return refusal(error);
  }
  closeEventStream(id);
  return { kind: "success" };
}

/**
 * Deletes a request and its box with the box's database. The box goes first: if the supervisor can't be reached the
 * request stays, so no box is left that nothing points at. One still being made is removed when it's done (`makeBox`).
 */
export async function removeRequest({ db, id }: { db: Database; id: string }): Promise<Done | Refused | NotFound> {
  const chat = await findChat({ db, id });
  if (!chat) return { kind: "not-found" };

  closeEventStream(id);
  if (chat.boxId) {
    try {
      await deleteBox(chat.boxId);
    } catch (error) {
      return refusal(error);
    }
    forgetBridge(chat.boxId);
  }
  await deleteChat({ db, id });
  return { kind: "success" };
}

export async function renameRequest({
  db,
  id,
  title,
}: {
  db: Database;
  id: string;
  title: string;
}): Promise<Done | NotFound> {
  return (await renameChat({ db, id, title })) ? { kind: "success" } : { kind: "not-found" };
}

/*===== After a Restart =====*/

/**
 * Reads the events of every box that runs, once, when the app starts: a turn that ran on while the app was down is
 * stored before its box stops and is deleted. Each stream lets go once its agent is idle and nobody watches.
 */
export async function resumeEventStreams({ db }: { db: Database }): Promise<void> {
  const boxes = await readBoxes();
  if (!boxes) return;
  for (const chat of await findChatsWithBoxes({ db })) {
    if (chat.boxId && boxes.get(chat.boxId)?.state === "running") {
      ensureEventStream({ chatId: chat.id, boxId: chat.boxId });
    }
  }
}
