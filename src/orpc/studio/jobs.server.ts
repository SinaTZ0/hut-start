import { z } from "zod";

import { db as appDb } from "#/db/client.server";
import { defineJob } from "#/lib/jobs.server";
import { makeBox, makeCopiedPage } from "#/orpc/studio/box.server";

/*===== Studio Jobs =====*/

/**
 * Makes a request's box, which takes 25–35 s, so the request that asks for it returns at once and the list shows it
 * being made. Never retried: each try makes a box, and a failure is recorded for the admin to try again
 * (`makeBox`).
 */
export const makeBoxJob = defineJob({
  name: "studio.make-box",
  schema: z.object({ chatId: z.guid() }),
  retryLimit: 0,
  run: ({ chatId }) => makeBox({ db: appDb, chatId }),
});

/**
 * Has a copy request's box make its page before the agent's first turn (`makeCopiedPage`). Its box may still be being
 * made: the run then fails and is tried again, with pg-boss's backoff (2 s doubling, about 8 minutes in all).
 */
export const newPageJob = defineJob({
  name: "studio.new-page",
  schema: z.object({ chatId: z.guid() }),
  retryLimit: 8,
  run: ({ chatId }) => makeCopiedPage({ db: appDb, chatId }),
});
