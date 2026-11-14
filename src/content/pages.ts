import type { z } from "zod";

import * as departmentEe from "#/content/department-ee";
import * as departmentEeLabs from "#/content/department-ee-labs";
import * as departmentCe from "#/content/department-ce";
import * as departmentCeLabs from "#/content/department-ce-labs";
import * as departmentMech from "#/content/department-mech";
import * as departmentMechLabs from "#/content/department-mech-labs";
import * as departmentBme from "#/content/department-bme";
import * as departmentBmeLabs from "#/content/department-bme-labs";
import * as departmentMaterials from "#/content/department-materials";
import * as departmentMaterialsLabs from "#/content/department-materials-labs";
import * as departmentChem from "#/content/department-chem";
import * as departmentChemLabs from "#/content/department-chem-labs";
import * as departmentMining from "#/content/department-mining";
import * as departmentMiningLabs from "#/content/department-mining-labs";
import * as departmentBs from "#/content/department-bs";
import * as departmentBsLabs from "#/content/department-bs-labs";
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
  "department-ce": departmentCe,
  "department-ce-labs": departmentCeLabs,
  "department-mech": departmentMech,
  "department-mech-labs": departmentMechLabs,
  "department-bme": departmentBme,
  "department-bme-labs": departmentBmeLabs,
  "department-materials": departmentMaterials,
  "department-materials-labs": departmentMaterialsLabs,
  "department-chem": departmentChem,
  "department-chem-labs": departmentChemLabs,
  "department-mining": departmentMining,
  "department-mining-labs": departmentMiningLabs,
  "department-bs": departmentBs,
  "department-bs-labs": departmentBsLabs,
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
