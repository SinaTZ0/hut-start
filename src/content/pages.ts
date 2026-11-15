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
import * as officePublicRelations from "#/content/office-public-relations";
import * as officeInternational from "#/content/office-international";
import * as officeShahed from "#/content/office-shahed";
import * as officeIncubator from "#/content/office-incubator";
import * as officeAcademicServices from "#/content/office-academic-services";
import * as officeAlumniAffairs from "#/content/office-alumni-affairs";
import * as officeSports from "#/content/office-sports";
import * as officeOnlineLearning from "#/content/office-online-learning";
import * as officeContinuingEducation from "#/content/office-continuing-education";
import * as officeVpStudentAffairs from "#/content/office-vp-student-affairs";
import * as officeVpAdmin from "#/content/office-vp-admin";
import * as officeResearchAffairs from "#/content/office-research-affairs";
import * as officeIndustry from "#/content/office-industry";
import * as officeCentralLab from "#/content/office-central-lab";
import * as officeWelfare from "#/content/office-welfare";
import * as officeDorms from "#/content/office-dorms";
import * as officeDining from "#/content/office-dining";
import * as officeDiscipline from "#/content/office-discipline";
import * as officeAssociations from "#/content/office-associations";
import * as officeClubs from "#/content/office-clubs";
import * as officeOrganizations from "#/content/office-organizations";
import * as privacy from "#/content/privacy";
import * as alumni from "#/content/alumni";
import * as publications from "#/content/publications";
import * as about from "#/content/about";
import * as education from "#/content/education";
import * as research from "#/content/research";
import * as campusLife from "#/content/campus-life";
import * as departments from "#/content/departments";
import * as contact from "#/content/contact";
import * as services from "#/content/services";
import * as payments from "#/content/payments";
import * as sitemap from "#/content/sitemap";
import * as phonebook from "#/content/phonebook";
import * as documents from "#/content/documents";
import * as news from "#/content/news";
import * as calendar from "#/content/calendar";
import * as feedback from "#/content/feedback";
import * as consultation from "#/content/consultation";
import * as track from "#/content/track";
import * as home from "#/content/home";
import type { PageId } from "#/lib/pages";

/*===== Stored Pages =====*/
// Every page whose content is in the store, by its registry id. The server finds a page's schema here to check a write,
// and its starting document to show before the first one. A page's own route imports its file directly, never this map,
// so a page doesn't carry every other page's schema to the browser.

export type PageContent = { schema: z.ZodType; initial: unknown };

const STORED_PAGES = {
  privacy,
  alumni,
  publications,
  about,
  education,
  research,
  "campus-life": campusLife,
  departments,
  contact,
  services,
  payments,
  sitemap,
  phonebook,
  documents,
  news,
  calendar,
  feedback,
  consultation,
  track,
  home,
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
  "office-public-relations": officePublicRelations,
  "office-international": officeInternational,
  "office-shahed": officeShahed,
  "office-incubator": officeIncubator,
  "office-academic-services": officeAcademicServices,
  "office-alumni-affairs": officeAlumniAffairs,
  "office-sports": officeSports,
  "office-online-learning": officeOnlineLearning,
  "office-continuing-education": officeContinuingEducation,
  "office-vp-student-affairs": officeVpStudentAffairs,
  "office-vp-admin": officeVpAdmin,
  "office-research-affairs": officeResearchAffairs,
  "office-industry": officeIndustry,
  "office-central-lab": officeCentralLab,
  "office-welfare": officeWelfare,
  "office-dorms": officeDorms,
  "office-dining": officeDining,
  "office-discipline": officeDiscipline,
  "office-associations": officeAssociations,
  "office-clubs": officeClubs,
  "office-organizations": officeOrganizations,
} satisfies Partial<Record<PageId, PageContent>>;

/** The page's content declaration, or nothing for a page whose content isn't stored (or an id that isn't a page). */
export function storedPage(id: string): PageContent | undefined {
  return Object.hasOwn(STORED_PAGES, id) ? (STORED_PAGES as Record<string, PageContent>)[id] : undefined;
}

/** The ids of every stored page. */
export function storedPageIds(): string[] {
  return Object.keys(STORED_PAGES);
}
