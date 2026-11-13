import { useSuspenseQuery } from "@tanstack/react-query";
import type { z } from "zod";

import type { PublicContent } from "#/lib/content/path";
import type { PageId } from "#/lib/pages";
import { orpc } from "#/orpc/client";

/*===== Reading a Page's Content =====*/

/** A stored page's document: for its route's loader (`ensureQueryData`) and, as `reloads`, its `EditablePage`. */
export function pageContentQuery(page: PageId) {
  return orpc.page.get.queryOptions({ input: { id: page } });
}

/**
 * The page's document, typed by its schema: `usePageContent<typeof schema>("privacy")`. The server checked it against
 * that schema, on every write and on this read.
 */
export function usePageContent<Schema extends z.ZodType>(
  page: PageId,
): { content: PublicContent<z.infer<Schema>>; updatedAt: Date | null } {
  const { data } = useSuspenseQuery(pageContentQuery(page));
  return { content: data.content as PublicContent<z.infer<Schema>>, updatedAt: data.updatedAt };
}
