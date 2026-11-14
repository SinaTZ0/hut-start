import { z } from "zod";

import { env } from "#/env.server";
import { defineJob } from "#/lib/jobs.server";
import { runArchiveSync, runHomeFeedSync } from "#/orpc/home-feed/sync.server";

/*===== Home Feed Jobs =====*/
/** The cron line for "every `minutes`", which the env check limits to a part of an hour. */
function everyMinutes(minutes: number): string {
  return minutes === 60 ? "0 * * * *" : `*/${minutes} * * * *`;
}

/**
 * Reads the old homepage, then the archive's listings, every `HOME_FEED_SYNC_MINUTES` until the cutover
 * (docs/backend/home-feed.md). Only listed in `src/jobs.server.ts` while that isn't 0, so a server with it off (the
 * browser tests) never reads hut.ac.ir.
 */
export const syncHomeFeedJob = defineJob({
  name: "home-feed.sync",
  schema: z.object({}),
  cron: everyMinutes(env.HOME_FEED_SYNC_MINUTES || 30),
  // The next run reads the same pages; the last good feed stays meanwhile.
  retryLimit: 0,
  // The archive's backlog is read a few pages at a time, so a run is short; a stuck one is let go before the next.
  expireInSeconds: 20 * 60,
  run: async () => {
    // The archive is read even when the homepage's run crashed: they're different pages of the old site.
    try {
      await runHomeFeedSync();
    } finally {
      await runArchiveSync();
    }
  },
});
