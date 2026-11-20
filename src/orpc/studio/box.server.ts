import type { Database } from "#/db/client.server";
import { createLogger } from "#/lib/logger.server";
import type { BoxFailure } from "#/orpc/studio/constants";
import { findPageDates } from "#/orpc/page/repository";
import { attachBox, findChat, setBoxError, type StudioChatRecord } from "#/orpc/studio/repository";
import { makeNewPage, type NewPageTarget } from "#/orpc/studio/bridge.server";
import { createBox, deleteBox, getBox, startBox, SupervisorError } from "#/orpc/studio/supervisor.server";

const log = createLogger("studio");

/*===== Making a Box =====*/

/**
 * Makes a request's box and records it: the work of `studio.make-box`. Safe to run twice, as a job's run must be: a
 * request that has a box already, or is gone, gets none. A box made for a request deleted meanwhile is removed at once.
 * A failure is recorded on the request for the admin to see and try again, never retried here: each try makes a box.
 */
export async function makeBox({ db, chatId }: { db: Database; chatId: string }): Promise<void> {
  const chat = await findChat({ db, id: chatId });
  if (!chat || chat.boxId) return;

  // Read before the copy, so a page edited while it runs counts as changed on the site and is offered at submit
  // rather than written over.
  const dates = await findPageDates({ db });
  const pageDates = Object.fromEntries(dates.map(({ pageId, updatedAt }) => [pageId, updatedAt.toISOString()]));

  let boxId: string;
  try {
    boxId = (await createBox()).id;
  } catch (error) {
    const failure: BoxFailure =
      error instanceof SupervisorError && (error.failure === "busy" || error.failure === "unreachable")
        ? error.failure
        : "failed";
    if (failure === "failed") log.error({ err: error, chatId }, "making a studio box failed");
    await setBoxError({ db, id: chatId, boxError: failure });
    return;
  }

  if (!(await attachBox({ db, id: chatId, boxId, pageDates }))) {
    log.info({ chatId, boxId }, "the request went while its box was made; removing the box");
    await deleteBox(boxId);
    return;
  }
  log.info({ chatId, boxId }, "studio box made");
}

/*===== A Copy's Page =====*/

/** What a copy request's box makes before the agent's first turn; `null` for any other request. */
export function newPageOf(chat: StudioChatRecord): NewPageTarget | null {
  if (chat.kind !== "copy" || !chat.pageId || !chat.newPagePath || !chat.newPageName) return null;
  return { like: chat.pageId, path: chat.newPagePath, name: chat.newPageName };
}

/**
 * Has the box of a copy request make its page (docs/future-plan/cms/studio-rework.md → 5): the work of
 * `studio.new-page`. A request that's gone, blocked, sent or not a copy needs nothing. The bridge does it once, however
 * often it's asked; the request's first message asks too (`sendMessage`), in case it gets there first.
 *
 * @throws while the request's box isn't made yet, or can't be reached: the job tries again.
 */
export async function makeCopiedPage({ db, chatId }: { db: Database; chatId: string }): Promise<void> {
  const chat = await findChat({ db, id: chatId });
  const target = chat && !chat.blockedAt && !chat.submittedAt ? newPageOf(chat) : null;
  if (!chat || !target) return;
  if (!chat.boxId) throw new Error(`studio request ${chatId} has no box yet`);
  // A box that stopped before the copy (the admin left the studio) is started for it.
  if ((await getBox(chat.boxId)).state === "stopped") await startBox(chat.boxId);
  await makeNewPage({ boxId: chat.boxId, target });
  log.info({ chatId, path: target.path }, "studio copy asked of the box");
}
