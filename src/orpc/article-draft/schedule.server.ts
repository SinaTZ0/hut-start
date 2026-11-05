import { db } from "#/db/client.server";
import { createLogger } from "#/lib/logger.server";
import { publishDueDrafts } from "#/orpc/article-draft/service";

const log = createLogger("article-schedule");

/*===== Schedule =====*/
const RUN_INTERVAL_MS = 60 * 1000;

// Vite re-evaluates server modules on every change in development; the flag lives on `globalThis` so each edit doesn't
// start another timer.
const STARTED = Symbol.for("app.articleSchedule.started");
const state = globalThis as typeof globalThis & { [STARTED]?: boolean };

let running = false;

/** One look at what's due. Skipped while the previous one is still going, e.g. when the bucket is slow. */
async function runSchedule(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const { published, missed } = await publishDueDrafts({ db });
    if (published > 0 || missed > 0) log.info({ published, missed }, "scheduled articles handled");
  } catch (error) {
    log.error({ err: error }, "article schedule run failed");
  } finally {
    running = false;
  }
}

/**
 * Sends out scheduled articles once a minute, inside the app's process, like the media cleanup. What's due is read from the
 * database each time, so an article whose time passed while the server was down goes out when it's back. With several
 * processes, as during a deploy's swap, each looks, and the row's lock lets only one send an article out.
 *
 * Timers are `unref`ed and never keep the process alive.
 */
export function startArticleSchedule(): void {
  if (state[STARTED]) return;
  state[STARTED] = true;

  setInterval(() => void runSchedule(), RUN_INTERVAL_MS).unref();
}
