import type { z } from "zod";

import { schema } from "#/content/office-press";
import { contentAt, type PublicContent } from "#/lib/content/path";

/*===== The Press's Document =====*/
// Its schema is `src/content/office-press.ts`; these name places in it for the page's edit controls.

export const PAGE_ID = "office-press";

export const at = contentAt({ page: PAGE_ID, schema });

export type PressContent = PublicContent<z.infer<typeof schema>>;

export type Person = NonNullable<PressContent["head"]>;

export type Shelf = PressContent["shelves"][number];

export type CardList = PressContent["lists"][number];
