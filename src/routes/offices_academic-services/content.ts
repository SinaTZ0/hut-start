import type { z } from "zod";

import { schema } from "#/content/office-academic-services";
import { contentAt, type PublicContent } from "#/lib/content/path";
import type { FeedCategory } from "#/orpc/home-feed/constants";

/*===== The Office's Document =====*/
// Its schema is `src/content/office-academic-services.ts`; these name places in it for the page's edit controls.

export const PAGE_ID = "office-academic-services";

/** Whose notices the page shows: the archive's posts of this category. */
export const NOTICE_CATEGORY: FeedCategory = "education";

export const at = contentAt({ page: PAGE_ID, schema });

export type OfficeContent = PublicContent<z.infer<typeof schema>>;

export type Person = OfficeContent["people"]["staff"][number];

/** Where a person is in the document: one of the staff. */
export type PersonPath = `people.staff[id=${string}]`;
