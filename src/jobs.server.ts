import { env } from "#/env.server";
import type { RegisteredJob } from "#/lib/jobs.server";
import { discardFileJob } from "#/lib/stored-file.server";
import { publishDueArticlesJob } from "#/orpc/article-draft/jobs.server";
import { syncHomeFeedJob } from "#/orpc/home-feed/jobs.server";
import { cleanupMediaJob, discardMediaJob } from "#/orpc/media/jobs.server";
import { makeBoxJob, newPageJob } from "#/orpc/studio/jobs.server";

/*===== Jobs =====*/
/**
 * Every job the app runs (docs/backend/jobs.md). A job that isn't listed here can still be queued, but nothing runs
 * it: add each new one. One left out is also taken off the schedule.
 */
export const jobs: RegisteredJob[] = [
  discardMediaJob,
  cleanupMediaJob,
  discardFileJob,
  publishDueArticlesJob,
  makeBoxJob,
  newPageJob,
  // Left out with `HOME_FEED_SYNC_MINUTES=0` (the browser tests), so nothing here reads hut.ac.ir.
  ...(env.HOME_FEED_SYNC_MINUTES > 0 ? [syncHomeFeedJob] : []),
];
