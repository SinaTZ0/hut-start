import type { z } from "zod";

import { schema } from "#/content/office-vp-education";
import { contentAt, type PublicContent } from "#/lib/content/path";
import type { FeedCategory } from "#/orpc/home-feed/constants";

/*===== The Vice-Presidency's Document =====*/
// Its schema is `src/content/office-vp-education.ts`; these name places in it for the page's edit controls.

export const PAGE_ID = "office-vp-education";

/** Whose notices the page shows: the archive's posts on education. */
export const NOTICE_CATEGORY: FeedCategory = "education";

export const at = contentAt({ page: PAGE_ID, schema });

export type VpEducationContent = PublicContent<z.infer<typeof schema>>;

export type Person = NonNullable<VpEducationContent["head"]>;

export type CardList = VpEducationContent["lists"][number];

/** Where a person is in the document: the head beside the intro, or one of the staff. */
export type PersonPath = "head" | `people.staff[id=${string}]`;
