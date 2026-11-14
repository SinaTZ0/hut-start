import type { z } from "zod";

import { schema } from "#/content/office-vp-student-affairs";
import { contentAt, type PublicContent } from "#/lib/content/path";
import type { FeedCategory } from "#/orpc/home-feed/constants";

/*===== The Office's Document =====*/
// Its schema is `src/content/office-vp-student-affairs.ts`; these name places in it for the page's edit controls.

export const PAGE_ID = "office-vp-student-affairs";

/** Whose notices the page shows: the archive's posts of this category. */
export const NOTICE_CATEGORY: FeedCategory = "student";

export const at = contentAt({ page: PAGE_ID, schema });

export type OfficeContent = PublicContent<z.infer<typeof schema>>;

export type Person = NonNullable<OfficeContent["head"]>;

/** Where a person is in the document: the head beside the intro, or one of the staff. */
export type PersonPath = "head" | `people.staff[id=${string}]`;

export type CardList = OfficeContent["lists"][number];
