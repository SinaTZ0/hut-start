import { z } from "zod";

import { db } from "#/db/client.server";
import { defineJob } from "#/lib/jobs.server";
import { createLogger } from "#/lib/logger.server";
import { publishDueDrafts } from "#/orpc/article-draft/service";

const log = createLogger("article-schedule");

/*===== Article Jobs =====*/
/**
 * Sends out the scheduled articles whose time has come, every minute (docs/frontend/article-editor.md → Scheduling).
 * What's due is read from the database each time, so an article whose time passed while the server was down goes out
 * when it's back. The schedule fires once however many app processes run, and the draft's row lock still lets only one
 * run send an article out.
 */
export const publishDueArticlesJob = defineJob({
  name: "article.publish-due",
  schema: z.object({}),
  cron: "* * * * *",
  // The next minute looks again, and an article that failed is tried then.
  retryLimit: 0,
  // Every minute: the runs are logged only when they publish something.
  quiet: true,
  run: async () => {
    const { published, missed } = await publishDueDrafts({ db });
    if (published > 0 || missed > 0) log.info({ published, missed }, "scheduled articles handled");
  },
});
