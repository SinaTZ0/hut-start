import type { z } from "zod";

import { schema } from "#/content/office-international";
import { contentAt, type PublicContent } from "#/lib/content/path";

/*===== The Office's Document =====*/
// Its schema is `src/content/office-international.ts`; these name places in it for the page's edit controls.

export const PAGE_ID = "office-international";

export const at = contentAt({ page: PAGE_ID, schema });

export type OfficeContent = PublicContent<z.infer<typeof schema>>;

export type Person = NonNullable<OfficeContent["head"]>;

/** Where a person is in the document: the head beside the intro, or one of the staff. */
export type PersonPath = "head" | `people.staff[id=${string}]`;
