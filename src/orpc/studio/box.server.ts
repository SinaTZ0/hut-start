import type { Database } from "#/db/client.server";
import { createLogger } from "#/lib/logger.server";
import type { BoxFailure } from "#/orpc/studio/constants";
import { findPageDates } from "#/orpc/page/repository";
import { attachBox, findChat, setBoxError } from "#/orpc/studio/repository";
import { createBox, deleteBox, SupervisorError } from "#/orpc/studio/supervisor.server";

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
