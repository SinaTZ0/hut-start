import type { z } from "zod";

import { schema } from "#/content/office-central-lab";
import { contentAt, type PublicContent } from "#/lib/content/path";

/*===== The Office's Document =====*/
// Its schema is `src/content/office-central-lab.ts`; these name places in it for the page's edit controls.

export const PAGE_ID = "office-central-lab";

export const at = contentAt({ page: PAGE_ID, schema });

export type OfficeContent = PublicContent<z.infer<typeof schema>>;

export type Person = NonNullable<OfficeContent["head"]>;

/** Where a person is in the document: the head beside the intro, or one of the staff. */
export type PersonPath = "head" | `people.staff[id=${string}]`;

export type CardList = OfficeContent["lists"][number];
