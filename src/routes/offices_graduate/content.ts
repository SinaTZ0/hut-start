import type { z } from "zod";

import { schema } from "#/content/office-graduate";
import { contentAt, type PublicContent } from "#/lib/content/path";
import type { FeedCategory } from "#/orpc/home-feed/constants";

/*===== The Graduate Office's Document =====*/
// Its schema is `src/content/office-graduate.ts`; these name places in it for the page's edit controls.

export const PAGE_ID = "office-graduate";

/** Whose notices the page shows: the archive's posts for graduate students. */
export const NOTICE_CATEGORY: FeedCategory = "graduate";

export const at = contentAt({ page: PAGE_ID, schema });

export type GraduateContent = PublicContent<z.infer<typeof schema>>;

export type Person = GraduateContent["people"]["staff"][number];

/** Where a person is in the document: one of the staff. */
export type PersonPath = `people.staff[id=${string}]`;
