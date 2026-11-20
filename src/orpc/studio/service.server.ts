import type { Database } from "#/db/client.server";
import { copyTarget } from "#/lib/new-page/target";
import { type Page, PAGES, pageName } from "#/lib/pages";
import { localize } from "#/lib/localized-text";
import { listPageMeta } from "#/orpc/page-meta/service";
import { BOX_FAILURES, type BoxFailure, type BoxState, MAKE_GIVE_UP_MS } from "#/orpc/studio/constants";
import type { StudioOverview, StudioRequest } from "#/orpc/studio/contract";
import { closeEventStream, ensureEventStream, forgetBridge } from "#/orpc/studio/bridge.server";
import { type ChatRefusal, sendMessage } from "#/orpc/studio/chat.server";
import { makeBoxJob, newPageJob } from "#/orpc/studio/jobs.server";
import { lastPlan } from "#/orpc/studio/plan";
import {
  agreeToPlan,
  type ChatChoice,
  chooseChat,
  deleteChat,
  findChat,
  findChatMakingPage,
  findChats,
  findChatsWithBoxes,
  findEvents,
  findUnusedChat,
  insertChat,
  NO_CHOICE,
  renameChat,
  resetChatChoice,
  setBoxError,
  type StudioChatRecord,
} from "#/orpc/studio/repository";
import { TITLE_MAX_LENGTH } from "#/orpc/studio/constants";
import { m } from "#/paraglide/messages";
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
type Invalid = { kind: "invalid"; fields: Record<string, string> };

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
    kind: chat.kind,
    pagePath: (chat.pageId && PAGES.find((entry) => entry.id === chat.pageId)?.path) || null,
    newPage: chat.newPagePath && chat.newPageName ? { path: chat.newPagePath, name: chat.newPageName } : null,
    planAgreed: chat.planAgreedAt !== null,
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
 * box is gone. From the list it has no choice yet, so the studio asks what it's for; opened on a page (the button
 * beside Edit) it changes that page.
 */
export async function createRequest({
  db,
  userId,
  pageId: asked,
}: {
  db: Database;
  userId: string;
  /** A registry page to change; any other id opens a request with no choice yet. */
  pageId?: string;
}): Promise<{ kind: "success"; id: string } | Refused> {
  if (!supervisorConfigured()) return { kind: "refused", failure: "unconfigured" };
  const choice: ChatChoice =
    asked && PAGES.some((entry) => entry.id === asked) ? { ...NO_CHOICE, kind: "change", pageId: asked } : NO_CHOICE;
  const unused = await findUnusedChat({ db });
  if (unused && boxStateOf({ chat: unused, boxes: await readBoxes(), now: Date.now() }).state !== "gone") {
    await resetChatChoice({ db, id: unused.id, choice });
    return { kind: "success", id: unused.id };
  }
  // The job exists the moment the row does: a crash between the two can't leave a request no box will come for.
  const chat = await db.transaction(async (tx) => {
    const inserted = await insertChat({ db: tx, userId, choice });
    await makeBoxJob.enqueue({ data: { chatId: inserted.id }, db: tx });
    return inserted;
  });
  return { kind: "success", id: chat.id };
}

/** What a new request is for, as the admin chose it before the chat. */
export type RequestChoice =
  | { kind: "change"; pageId: string }
  | { kind: "copy"; pageId: string; path: string; name: { fa: string; en: string } }
  | { kind: "free" };

/** A title at most `TITLE_MAX_LENGTH` long. */
function clip(title: string): string {
  return title.length > TITLE_MAX_LENGTH ? `${title.slice(0, TITLE_MAX_LENGTH - 1)}…` : title;
}

/**
 * Stores what a new request is for (docs/future-plan/cms/studio-rework.md → 4), and names a change or a copy after its
 * page. A copy's address that isn't its group's shape, or that a registry page, the site's own routes or another
 * request's copy has, is refused on `path`; a copy of a page that isn't copied, on `pageId`. A copy's page is then made
 * in its box (`studio.new-page`, step 5). Refused once the request is chosen or written in.
 */
export async function chooseRequest({
  db,
  id,
  choice,
}: {
  db: Database;
  id: string;
  choice: RequestChoice;
}): Promise<Done | NotFound | Refused | Invalid> {
  const chat = await findChat({ db, id });
  if (!chat) return { kind: "not-found" };
  if (chat.kind !== null || chat.title !== "" || chat.lastN > 0) return { kind: "refused", failure: "wrong-state" };
  if (choice.kind === "free") {
    const chosen = await chooseChat({ db, id, choice: { ...NO_CHOICE, kind: "free" }, title: "" });
    return chosen ? { kind: "success" } : { kind: "refused", failure: "wrong-state" };
  }

  const entry = PAGES.find((candidate) => candidate.id === choice.pageId);
  if (!entry) return { kind: "invalid", fields: { pageId: m.studio_new_error_page() } };
  const overrides = new Map((await listPageMeta({ db })).map((meta) => [meta.pageId, meta]));
  const name = pageName({ entry, overrides });
  if (choice.kind === "change") {
    const chosen = await chooseChat({
      db,
      id,
      choice: { ...NO_CHOICE, kind: "change", pageId: entry.id },
      title: clip(m.studio_new_title_change({ name })),
    });
    return chosen ? { kind: "success" } : { kind: "refused", failure: "wrong-state" };
  }

  /*------ Copy ------*/
  const problem = await copyProblem({ db, id, like: entry, path: choice.path });
  if (problem) return { kind: "invalid", fields: { [problem.field]: problem.message } };
  // The box makes the page before the agent's first turn (`studio.new-page`); the job exists the moment the choice does.
  const chosen = await db.transaction(async (tx) => {
    const stored = await chooseChat({
      db: tx,
      id,
      choice: { kind: "copy", pageId: entry.id, newPagePath: choice.path, newPageName: choice.name },
      title: clip(m.studio_new_title_copy({ name: localize(choice.name) })),
    });
    if (stored) await newPageJob.enqueue({ data: { chatId: id }, db: tx });
    return stored;
  });
  return chosen ? { kind: "success" } : { kind: "refused", failure: "wrong-state" };
}

/**
 * Why a copy of `like` can't go at `path`, on the field the form shows it at: not a page that's copied (`pageId`), not
 * its group's shape, a registry page's or the site's own address, or one another request's copy has (`path`). Null when
 * it can go there.
 */
async function copyProblem({
  db,
  id,
  like,
  path,
}: {
  db: Database;
  id: string;
  like: Page;
  path: string;
}): Promise<{ field: "pageId" | "path"; message: string } | null> {
  const target = copyTarget({ like, path });
  if (target.kind === "not-copyable") return { field: "pageId", message: m.studio_new_error_not_copyable() };
  if (target.kind === "shape") return { field: "path", message: m.studio_new_error_shape({ prefix: target.prefix }) };
  if (target.kind === "taken") {
    const owner = PAGES.find((candidate) => candidate.id === target.pageId);
    const overrides = new Map((await listPageMeta({ db })).map((meta) => [meta.pageId, meta]));
    const ownerName = owner ? pageName({ entry: owner, overrides }) : target.pageId;
    return { field: "path", message: m.studio_new_error_taken({ name: ownerName }) };
  }
  if (target.kind === "reserved") return { field: "path", message: m.studio_new_error_reserved() };
  if (await findChatMakingPage({ db, path, except: id })) {
    return { field: "path", message: m.studio_new_error_other_request() };
  }
  return null;
}

/*------ Something Else's Plan ------*/

/**
 * The admin agrees to the agent's plan for something else (docs/future-plan/cms/studio-rework.md → 6): the newest plan
 * in the request's stored events, never the browser's copy. A plan with a new page makes the request a copy of that page
 * at that address, checked as the studio's Copy is, and its page is made in the box as a copy's is
 * (`studio.new-page`); one without is only marked agreed. Then the agreement goes to the agent as the admin's message,
 * so it builds.
 *
 * `invalid`: no plan to agree to, or its new page can't go where it says (the admin asks the agent for another).
 */
export async function agreePlan({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<Done | NotFound | { kind: "refused"; failure: ChatRefusal } | { kind: "invalid"; message: string }> {
  const chat = await findChat({ db, id });
  if (!chat) return { kind: "not-found" };
  if (chat.blockedAt) return { kind: "refused", failure: "blocked" };
  if (chat.submittedAt) return { kind: "refused", failure: "submitted" };
  if (chat.kind !== "free" || chat.planAgreedAt || !chat.boxId) return { kind: "refused", failure: "wrong-state" };
  const plan = lastPlan({ events: await findEvents({ db, chatId: id, after: 0 }), sessionId: chat.boxId });
  if (!plan) return { kind: "invalid", message: m.studio_plan_error_none() };

  let choice: ChatChoice | null = null;
  if (plan.newPage) {
    const { like: likeId, path, name } = plan.newPage;
    const like = PAGES.find((candidate) => candidate.id === likeId);
    if (!like) return { kind: "invalid", message: m.studio_new_error_page() };
    const problem = await copyProblem({ db, id, like, path });
    if (problem) return { kind: "invalid", message: problem.message };
    choice = { kind: "copy", pageId: like.id, newPagePath: path, newPageName: name };
  }
  const agreed = await db.transaction(async (tx) => {
    const stored = await agreeToPlan({ db: tx, id, choice });
    if (stored && choice) await newPageJob.enqueue({ data: { chatId: id }, db: tx });
    return stored;
  });
  if (!agreed) return { kind: "refused", failure: "wrong-state" };

  const sent = await sendMessage({ db, id, text: m.studio_plan_agreed_message(), files: [] });
  if (sent.kind === "refused") return sent;
  return { kind: "success" };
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
