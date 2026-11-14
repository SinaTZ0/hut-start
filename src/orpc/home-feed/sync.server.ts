import { db } from "#/db/client.server";
import { createLogger } from "#/lib/logger.server";
import type { SyncSummary } from "#/orpc/home-feed/contract";
import { syncFeedArchive, syncHomeFeed, type ArchiveSyncSummary } from "#/orpc/home-feed/service";
import { fetchSourcePage, measureSource } from "#/orpc/home-feed/source.server";

const log = createLogger("home-feed");

/*===== Run =====*/
let inFlight: Promise<SyncSummary | null> | null = null;

/**
 * One sync of the home feed from the old site, logged. A call while a run is going joins it instead of starting
 * another, so the scheduled job (`jobs.server.ts`) and a manual trigger in one process never read the old site twice
 * at once.
 *
 * @returns The run's summary, or null when the old homepage couldn't be read (logged and reported as an error).
 */
export function runHomeFeedSync({ refresh = false }: { refresh?: boolean } = {}): Promise<SyncSummary | null> {
  inFlight ??= (async () => {
    try {
      const result = await syncHomeFeed({ db, fetchPage: fetchSourcePage, measure: measureSource, refresh });
      if (result.kind === "source-failed") {
        log.error({ err: result.error }, "home feed sync failed; the last good feed stays");
        return null;
      }
      log.info(result.summary, "synced the home feed");
      return result.summary;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

let archiveInFlight: Promise<ArchiveSyncSummary> | null = null;

/**
 * One timed update of the archive: the listings' newest posts, then a few article pages of the backlog
 * (`syncFeedArchive`). Joined like the homepage's run; a failed listing page is logged and read again next time.
 */
export function runArchiveSync(): Promise<ArchiveSyncSummary> {
  archiveInFlight ??= (async () => {
    try {
      const summary = await syncFeedArchive({ db, fetchPage: fetchSourcePage, measure: measureSource });
      if (summary.failedPages > 0) log.warn(summary, "some archive listing pages couldn't be read");
      else log.info(summary, "synced the archive");
      return summary;
    } finally {
      archiveInFlight = null;
    }
  })();
  return archiveInFlight;
}
