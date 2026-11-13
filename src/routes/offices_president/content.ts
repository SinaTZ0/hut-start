import type { z } from "zod";

import { schema } from "#/content/office-president";
import { contentAt, type PublicContent } from "#/lib/content/path";
import type { FeedCategory } from "#/orpc/home-feed/constants";

/*===== The President's Office's Document =====*/
// Its schema is `src/content/office-president.ts`; these name places in it for the page's edit controls.

export const PAGE_ID = "office-president";

/** Whose notices the page shows: the archive's posts about the university as a whole. */
export const NOTICE_CATEGORY: FeedCategory = "university";

export const at = contentAt({ page: PAGE_ID, schema });

export type PresidentContent = PublicContent<z.infer<typeof schema>>;

export type Person = NonNullable<PresidentContent["head"]>;

export type FormerPerson = PresidentContent["former"]["people"][number];

export type FormerPath = `former.people[id=${string}]`;

/** Where a person is in the document: the head, one of the staff, or a former president. */
export type PersonPath = "head" | `people.staff[id=${string}]` | FormerPath;
