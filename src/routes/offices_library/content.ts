import type { z } from "zod";

import { schema } from "#/content/office-library";
import { contentAt, type PublicContent } from "#/lib/content/path";

/*===== The Library's Document =====*/
// Its schema is `src/content/office-library.ts`; these name places in it for the page's edit controls.

export const PAGE_ID = "office-library";

export const at = contentAt({ page: PAGE_ID, schema });

export type LibraryContent = PublicContent<z.infer<typeof schema>>;

export type Person = NonNullable<LibraryContent["head"]>;

/** Where a person is in the document: the head beside the intro, or one of the staff. */
export type PersonPath = "head" | `people.staff[id=${string}]`;
