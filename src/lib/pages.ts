import type { SectionId } from "#/lib/university/sections";
import { m } from "#/paraglide/messages";

/*===== Page Registry =====*/
// Every page the site serves, and the facts about it that other places read: its path, its name, its group and the
// menu section it sits under. The menu, footer, sitemaps and breadcrumbs read them from here, so a page never repeats
// them and a rename lands everywhere at once (docs/frontend/pages.md). A page's body is its own business.
//
// Not listed: the admin tools, server routes, design studies, the template's notes example, sign-in, and the items
// served by one route each (an article, a built form), which are content rather than pages.

/** Pages in a group are alike: a new one starts as a copy of a sibling (docs/frontend/pages.md → Groups). */
export type PageGroup = "home" | "section" | "department" | "department-labs" | "office" | "standalone" | "app";

export type Page = {
  id: string;
  /** The plain path, without the locale prefix. */
  path: string;
  group: PageGroup;
  /** What the page is for, for developers and agents. English, never shown. */
  purpose: string;
  /** The page's name: its `<title>`, and its label in breadcrumbs and lists. */
  title: () => string;
  /** A shorter name where space is tight («برق» for «مهندسی برق»). */
  short?: () => string;
  /** The search description, for pages whose description is a message. */
  description?: () => string;
  /** The main menu section the page sits under, for its breadcrumb and the contact page's grouping. */
  section?: SectionId;
  /** Listed in `sitemap.xml`. */
  sitemap: boolean;
};

/*------ Families ------*/

/** A department's page and its labs page, which always come as a pair. */
function departmentPages<const Slug extends string>({
  slug,
  subject,
  title,
  short,
  description,
  labsDescription,
}: {
  slug: Slug;
  /** The department's subject in English, for `purpose`. */
  subject: string;
  title: () => string;
  short: () => string;
  /** Copied from its lede when it moved to the content store; editing the lede leaves it alone. */
  description: () => string;
  /** As `description`, for the labs page: the first paragraph of its labs introduction. */
  labsDescription: () => string;
}): [Page & { id: `department-${Slug}` }, Page & { id: `department-${Slug}-labs` }] {
  const path = `/departments/${slug}`;
  return [
    {
      id: `department-${slug}`,
      path,
      group: "department",
      purpose: `The ${subject} department: who runs and teaches in it, its fields and tracks, its labs and its curriculum files.`,
      title,
      short,
      description,
      section: "education",
      sitemap: true,
    },
    {
      id: `department-${slug}-labs`,
      path: `${path}/labs`,
      group: "department-labs",
      purpose: `The ${subject} department's labs: what each is for, its equipment, its supervisors and experts, its files.`,
      title: () => m.labs_title({ name: title() }),
      description: labsDescription,
      section: "research",
      sitemap: true,
    },
  ];
}

/** A university office's page. */
function officePage<const Slug extends string>({
  slug,
  title,
  description,
  section,
  purpose,
}: {
  slug: Slug;
  title: () => string;
  /** Copied from its lede when it moved to the content store; editing the lede leaves it alone. */
  description: () => string;
  section: SectionId;
  purpose: string;
}): Page & { id: `office-${Slug}` } {
  return {
    id: `office-${slug}`,
    path: `/offices/${slug}`,
    group: "office",
    purpose,
    title,
    description,
    section,
    sitemap: true,
  };
}

/*------ Pages ------*/

const PAGE_LIST = [
  {
    id: "home",
    path: "/",
    group: "home",
    purpose: "The front door: the hero, the news, notices, achievements and events, and the ways into the site.",
    title: m.site_name,
    sitemap: true,
  },

  /*------ Sections ------*/
  {
    id: "about",
    path: "/about",
    group: "section",
    purpose: "The About menu section as a page: who runs the university and how to reach it, with its news.",
    title: m.nav_about,
    description: m.section_about_lede,
    sitemap: true,
  },
  {
    id: "education",
    path: "/education",
    group: "section",
    purpose: "The Education menu section as a page: the departments, the education offices, the semester's dates.",
    title: m.nav_education,
    description: m.section_education_lede,
    sitemap: true,
  },
  {
    id: "research",
    path: "/research",
    group: "section",
    purpose: "The Research menu section as a page: the labs, the research offices, their notices.",
    title: m.nav_research,
    description: m.section_research_lede,
    sitemap: true,
  },
  {
    id: "campus-life",
    path: "/campus-life",
    group: "section",
    purpose: "The Campus Life menu section as a page: welfare, culture and support for students.",
    title: m.nav_campus_life,
    description: m.section_campus_life_lede,
    sitemap: true,
  },

  /*------ Departments ------*/
  {
    id: "departments",
    path: "/departments",
    group: "standalone",
    purpose: "The list of departments, each with its figures and a way to its page.",
    title: m.nav_education_departments,
    description: m.departments_lede,
    section: "education",
    sitemap: true,
  },
  ...departmentPages({
    slug: "ee",
    subject: "Electrical Engineering",
    title: m.site_dept_ee,
    short: m.site_dept_ee_short,
    description: m.department_description_ee,
    labsDescription: m.labs_description_ee,
  }),
  ...departmentPages({
    slug: "ce",
    subject: "Computer Engineering",
    title: m.site_dept_ce,
    short: m.site_dept_ce_short,
    description: m.department_description_ce,
    labsDescription: m.labs_description_ce,
  }),
  ...departmentPages({
    slug: "mech",
    subject: "Mechanical Engineering",
    title: m.site_dept_mech,
    short: m.site_dept_mech_short,
    description: m.department_description_mech,
    labsDescription: m.labs_description_mech,
  }),
  ...departmentPages({
    slug: "bme",
    subject: "Biomedical Engineering",
    title: m.site_dept_bme,
    short: m.site_dept_bme_short,
    description: m.department_description_bme,
    labsDescription: m.labs_description_bme,
  }),
  ...departmentPages({
    slug: "materials",
    subject: "Materials Engineering",
    title: m.site_dept_materials,
    short: m.site_dept_materials_short,
    description: m.department_description_materials,
    labsDescription: m.labs_description_materials,
  }),
  ...departmentPages({
    slug: "chem",
    subject: "Chemical Engineering",
    title: m.site_dept_chem,
    short: m.site_dept_chem_short,
    description: m.department_description_chem,
    labsDescription: m.labs_description_chem,
  }),
  ...departmentPages({
    slug: "mining",
    subject: "Mining Engineering",
    title: m.site_dept_mining,
    short: m.site_dept_mining_short,
    description: m.department_description_mining,
    labsDescription: m.labs_description_mining,
  }),
  ...departmentPages({
    slug: "bs",
    subject: "Basic Sciences",
    title: m.site_dept_bs,
    short: m.site_dept_bs_short,
    description: m.department_description_bs,
    labsDescription: m.labs_description_bs,
  }),

  /*------ Offices ------*/
  // In the seed's order (`src/db/pages/offices*.ts`); a test checks the two lists hold the same offices.
  officePage({
    slug: "president",
    title: m.office_name_president,
    description: m.office_description_president,
    section: "about",
    purpose: "The president's office: the president, the office's staff and the former presidents.",
  }),
  officePage({
    slug: "public-relations",
    description: m.office_description_public_relations,
    title: m.office_name_public_relations,
    section: "about",
    purpose: "Public relations: the university's news desk and how to reach it.",
  }),
  officePage({
    slug: "international",
    description: m.office_description_international,
    title: m.office_name_international,
    section: "about",
    purpose: "International scientific cooperation: exchanges, partner universities and international students.",
  }),
  officePage({
    slug: "shahed",
    description: m.office_description_shahed,
    title: m.office_name_shahed,
    section: "campus-life",
    purpose: "Affairs of Shahed and Isargar students: their rights, services and the office that serves them.",
  }),
  officePage({
    slug: "incubator",
    description: m.office_description_incubator,
    title: m.office_name_incubator,
    section: "research",
    purpose: "The incubator: support for student and faculty startups and how to apply.",
  }),
  officePage({
    slug: "academic-services",
    description: m.office_description_academic_services,
    title: m.office_name_academic_services,
    section: "education",
    purpose: "Academic services: registration, transcripts, certificates and the rules behind them.",
  }),
  officePage({
    slug: "graduate",
    title: m.office_name_graduate,
    section: "education",
    purpose: "Graduate studies: master's and doctoral admissions, theses and defences.",
    description: m.office_description_graduate,
  }),
  officePage({
    slug: "alumni-affairs",
    description: m.office_description_alumni_affairs,
    title: m.office_name_alumni_affairs,
    section: "education",
    purpose: "Admissions and alumni: enrolling new students and serving graduates.",
  }),
  officePage({
    slug: "sports",
    description: m.office_description_sports,
    title: m.office_name_sports,
    section: "campus-life",
    purpose: "Physical education: sports facilities, teams and classes.",
  }),
  officePage({
    slug: "online-learning",
    description: m.office_description_online_learning,
    title: m.office_name_online_learning,
    section: "education",
    purpose: "Online learning: the virtual classroom systems and help using them.",
  }),
  officePage({
    slug: "continuing-education",
    description: m.office_description_continuing_education,
    title: m.office_name_continuing_education,
    section: "education",
    purpose: "Continuing education: open and short courses for the public.",
  }),
  officePage({
    slug: "vp-education",
    title: m.office_name_vp_education,
    description: m.office_description_vp_education,
    section: "education",
    purpose: "The vice-presidency for education and research: who runs it, what it oversees, its forms.",
  }),
  officePage({
    slug: "vp-student-affairs",
    description: m.office_description_vp_student_affairs,
    title: m.office_name_vp_student_affairs,
    section: "campus-life",
    purpose: "The vice-presidency for student and cultural affairs: who runs it, what it oversees, its forms.",
  }),
  officePage({
    slug: "vp-admin",
    description: m.office_description_vp_admin,
    title: m.office_name_vp_admin,
    section: "about",
    purpose: "The vice-presidency for administration and finance: who runs it, what it oversees, its forms.",
  }),
  officePage({
    slug: "research-affairs",
    description: m.office_description_research_affairs,
    title: m.office_name_research_affairs,
    section: "research",
    purpose: "Research affairs: grants, research contracts and the forms researchers need.",
  }),
  officePage({
    slug: "recruitment",
    title: m.office_name_recruitment,
    description: m.office_description_recruitment,
    section: "about",
    purpose: "The faculty recruitment board: open positions and how to apply for a faculty post.",
  }),
  officePage({
    slug: "press",
    title: m.office_name_press,
    description: m.office_description_press,
    section: "research",
    purpose: "The university press: its books and how to publish with it.",
  }),
  officePage({
    slug: "library",
    title: m.office_name_library,
    description: m.office_description_library,
    section: "research",
    purpose: "The central library: its hours, its catalogue and digital library, its rules.",
  }),
  officePage({
    slug: "industry",
    description: m.office_description_industry,
    title: m.office_name_industry,
    section: "research",
    purpose: "Industry liaison and applied research: industry projects and working with companies.",
  }),
  officePage({
    slug: "central-lab",
    description: m.office_description_central_lab,
    title: m.office_name_central_lab,
    section: "research",
    purpose: "The central laboratory: its instruments, its tests and how to book them.",
  }),
  officePage({
    slug: "welfare",
    description: m.office_description_welfare,
    title: m.office_name_welfare,
    section: "campus-life",
    purpose: "Student welfare: loans, insurance and the other services for students.",
  }),
  officePage({
    slug: "dorms",
    description: m.office_description_dorms,
    title: m.office_name_dorms,
    section: "campus-life",
    purpose: "Student housing: the dormitories, how to get a room and the rules.",
  }),
  officePage({
    slug: "dining",
    description: m.office_description_dining,
    title: m.office_name_dining,
    section: "campus-life",
    purpose: "The dining office: the self-service restaurant, meal booking and the menu.",
  }),
  officePage({
    slug: "discipline",
    description: m.office_description_discipline,
    title: m.office_name_discipline,
    section: "campus-life",
    purpose: "The disciplinary council: its rules and how a case is handled.",
  }),
  officePage({
    slug: "associations",
    description: m.office_description_associations,
    title: m.office_name_associations,
    section: "campus-life",
    purpose: "Scientific associations: the students' subject societies and how to join one.",
  }),
  officePage({
    slug: "clubs",
    description: m.office_description_clubs,
    title: m.office_name_clubs,
    section: "campus-life",
    purpose: "Cultural clubs: the students' arts and culture groups and how to join one.",
  }),
  officePage({
    slug: "organizations",
    description: m.office_description_organizations,
    title: m.office_name_organizations,
    section: "campus-life",
    purpose: "Student organisations: the registered student bodies and their activities.",
  }),

  /*------ Standalone ------*/
  {
    id: "new-students",
    path: "/new-students",
    group: "standalone",
    purpose: "What a new student does first: enrolment steps, dates and where to get help.",
    title: m.new_students_title,
    description: m.new_students_lede,
    section: "education",
    sitemap: true,
  },
  {
    id: "contact",
    path: "/contact",
    group: "standalone",
    purpose:
      "How to reach the university: its address and numbers, where to write, and every office's phone and email.",
    title: m.nav_contact,
    description: m.contact_lede,
    section: "about",
    sitemap: true,
  },
  {
    id: "publications",
    path: "/publications",
    group: "standalone",
    purpose: "The students' publications and how to start one.",
    title: m.nav_campus_life_publications,
    description: m.publications_lede,
    section: "campus-life",
    sitemap: true,
  },
  {
    id: "alumni",
    path: "/alumni",
    group: "standalone",
    purpose: "For graduates: certificates, verification and staying in touch.",
    title: m.alumni_title,
    description: m.alumni_lede,
    sitemap: true,
  },
  {
    id: "privacy",
    path: "/privacy",
    group: "standalone",
    purpose: "What the site collects about visitors and what it does with it.",
    title: m.privacy_title,
    short: m.privacy_kicker,
    description: m.privacy_description,
    sitemap: true,
  },
  {
    id: "services",
    path: "/services",
    group: "standalone",
    purpose: "Every online system the university runs, grouped by who uses it.",
    title: m.services_title,
    description: m.services_description,
    sitemap: true,
  },
  {
    id: "payments",
    path: "/payments",
    group: "standalone",
    purpose: "How to pay the university: the accounts and what each payment is for.",
    title: m.payments_title,
    description: m.payments_description,
    sitemap: true,
  },
  {
    id: "sitemap",
    path: "/sitemap",
    group: "standalone",
    purpose: "Every page and system the menus link to, on one page.",
    title: m.nav_sitemap,
    description: m.sitemap_lede,
    sitemap: true,
  },

  /*------ Apps ------*/
  // Pages with their own data and tools, outside in-place editing (docs/future-plan/flat-pages/plan.md → rule 6).
  {
    id: "news",
    path: "/news",
    group: "app",
    purpose: "The archive of news, notices, achievements and events, filtered by kind and category.",
    title: m.news_title,
    description: m.news_description,
    sitemap: true,
  },
  {
    id: "calendar",
    path: "/calendar",
    group: "app",
    purpose: "The academic calendar: the semester's dates, with a feed to subscribe to.",
    title: m.nav_education_calendar,
    description: m.calendar_lede,
    section: "education",
    sitemap: true,
  },
  {
    id: "phonebook",
    path: "/phonebook",
    group: "app",
    purpose: "The university's phone book, searchable by unit and person.",
    title: m.nav_about_phonebook,
    description: m.phonebook_description,
    section: "about",
    sitemap: true,
  },
  {
    id: "documents",
    path: "/documents",
    group: "app",
    purpose: "The library of forms and documents to download, grouped by office.",
    title: m.service_forms,
    description: m.forms_description,
    sitemap: true,
  },
  {
    id: "feedback",
    path: "/feedback",
    group: "app",
    purpose: "The suggestions and complaints form, with a receipt and a tracking code.",
    title: m.feedback_title,
    description: m.feedback_description,
    sitemap: true,
  },
  {
    id: "consultation",
    path: "/consultation",
    group: "app",
    purpose: "The form to ask the counselling centre for an appointment.",
    title: m.consultation_title,
    description: m.consultation_description,
    section: "campus-life",
    sitemap: true,
  },
] as const satisfies readonly Page[];

/*===== Lookups =====*/

export type PageId = (typeof PAGE_LIST)[number]["id"];

export const PAGES: readonly Page[] = PAGE_LIST;

const BY_ID = new Map<string, Page>(PAGES.map((entry) => [entry.id, entry]));
const BY_PATH = new Map<string, Page>(PAGES.map((entry) => [entry.path, entry]));

/** A page by its id. Ids are checked when the code is type-checked, so this always finds one. */
export function page(id: PageId): Page {
  const entry = BY_ID.get(id);
  if (!entry) throw new Error(`No page with id "${id}"`);
  return entry;
}

/** The plain path of a page, for links: a typo in the id is a type error rather than a broken link. */
export function pageHref(id: PageId): string {
  return page(id).path;
}

/** The page at a plain path, for routes that serve a family by one slug (`/offices/$officeSlug`). */
export function pageAt(path: string): Page | undefined {
  return BY_PATH.get(path);
}

/** A group's pages, in the registry's order. */
export function pagesIn(group: PageGroup): Page[] {
  return PAGES.filter((entry) => entry.group === group);
}

/** A page's `<title>` and search description, for `pageMeta`. */
export function pageText(id: PageId): { title: string; description?: string } {
  const entry = page(id);
  return { title: entry.title(), description: entry.description?.() };
}
