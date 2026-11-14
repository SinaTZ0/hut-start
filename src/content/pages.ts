import type { z } from "zod";

import * as departmentEe from "#/content/department-ee";
import * as departmentEeLabs from "#/content/department-ee-labs";
import * as newStudents from "#/content/new-students";
import * as officeGraduate from "#/content/office-graduate";
import * as officeLibrary from "#/content/office-library";
import * as officePresident from "#/content/office-president";
import * as officePress from "#/content/office-press";
import * as officeRecruitment from "#/content/office-recruitment";
import * as officeVpEducation from "#/content/office-vp-education";
import * as privacy from "#/content/privacy";
import type { PageId } from "#/lib/pages";

/*===== Stored Pages =====*/
// Every page whose content is in the store, by its registry id. The server finds a page's schema here to check a write,
// and its starting document to show before the first one. A page's own route imports its file directly, never this map,
// so a page doesn't carry every other page's schema to the browser.

export type PageContent = { schema: z.ZodType; initial: unknown };

const STORED_PAGES = {
  privacy,
  "new-students": newStudents,
  "department-ee": departmentEe,
  "department-ee-labs": departmentEeLabs,
  "office-president": officePresident,
  "office-vp-education": officeVpEducation,
  "office-graduate": officeGraduate,
  "office-press": officePress,
  "office-recruitment": officeRecruitment,
  "office-library": officeLibrary,
} satisfies Partial<Record<PageId, PageContent>>;

/** The page's content declaration, or nothing for a page whose content isn't stored (or an id that isn't a page). */
export function storedPage(id: string): PageContent | undefined {
  return Object.hasOwn(STORED_PAGES, id) ? (STORED_PAGES as Record<string, PageContent>)[id] : undefined;
}

/** The ids of every stored page. */
export function storedPageIds(): string[] {
  return Object.keys(STORED_PAGES);
}
