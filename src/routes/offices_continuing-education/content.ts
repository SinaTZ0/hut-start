import type { z } from "zod";

import { schema } from "#/content/office-continuing-education";
import { contentAt, type PublicContent } from "#/lib/content/path";
import type { FeedCategory } from "#/orpc/home-feed/constants";

/*===== The Office's Document =====*/
// Its schema is `src/content/office-continuing-education.ts`; these name places in it for the page's edit controls.

export const PAGE_ID = "office-continuing-education";

/** Whose notices the page shows: the archive's posts of this category. */
export const NOTICE_CATEGORY: FeedCategory = "openEducation";

export const at = contentAt({ page: PAGE_ID, schema });

export type OfficeContent = PublicContent<z.infer<typeof schema>>;
