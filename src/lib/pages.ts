import type { LocalizedText } from "#/lib/localized-text";
import type { PageMetaOverride } from "#/orpc/page-meta/contract";
import { m } from "#/paraglide/messages";
import { baseLocale, getLocale, type Locale } from "#/paraglide/runtime";

/** The main menu's four sections, each a page of its own. */
export type SectionId = "about" | "education" | "research" | "campus-life";

/*===== Page Registry =====*/
// Every page the site serves, and the facts about it that other places read: its path, its name, its group and the
// menu section it sits under. The menu, footer, sitemaps and breadcrumbs read them from here, so a page never repeats
// them and a rename lands everywhere at once (docs/frontend/pages.md). A page's body is its own business.
//
// Not listed: the admin tools, server routes, design studies, the template's notes example, sign-in, and the items
// served by one route each (an article, a built form), which are content rather than pages.

/** Pages in a group are alike: a new one starts as a copy of a sibling (docs/frontend/pages.md → Groups). */
export type PageGroup = "home" | "section" | "department" | "department-labs" | "office" | "standalone" | "app";

/**
 * A text the registry gives a page: a message, in the request's language, or in the one asked for (the metadata page
 * shows both). A message with no inputs fits as it is.
 */
export type PageText = (inputs?: Record<string, never>, options?: { locale?: Locale }) => string;

export type Page = {
  id: string;
  /** The plain path, without the locale prefix. */
  path: string;
  group: PageGroup;
  /** What the page is for, for developers and agents. English, never shown. */
  purpose: string;
  /**
   * The page's name: what the menu, the footer, the breadcrumbs, `/sitemap` and lists call it, and its `<title>` when
   * it has no search title (docs/frontend/pages.md → Names).
   */
  name: PageText;
  /** A longer name for search results and link previews, where the name alone says too little. */
  searchTitle?: PageText;
  /** A shorter name where space is tight («برق» for «مهندسی برق»). */
  short?: PageText;
  /** The search description, for pages whose description is a message. */
  description?: PageText;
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
  name,
  short,
  description,
  labsDescription,
}: {
  slug: Slug;
  /** The department's subject in English, for `purpose`. */
  subject: string;
  name: PageText;
  short: PageText;
  /** Copied from its lede when it moved to the content store; editing the lede leaves it alone. */
  description: PageText;
  /** As `description`, for the labs page: the first paragraph of its labs introduction. */
  labsDescription: PageText;
}): [Page & { id: `department-${Slug}` }, Page & { id: `department-${Slug}-labs` }] {
  const path = `/departments/${slug}`;
  return [
    {
      id: `department-${slug}`,
      path,
      group: "department",
      purpose: `The ${subject} department: who runs and teaches in it, its fields and tracks, its labs and its curriculum files.`,
      name,
      searchTitle: (_, options) => m.department_title({ name: name({}, options) }, options),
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
      name: (_, options) => m.labs_title({ name: name({}, options) }, options),
      description: labsDescription,
      section: "research",
      sitemap: true,
    },
  ];
}

/** A university office's page. */
function officePage<const Slug extends string>({
  slug,
  name,
  searchTitle,
  description,
  section,
  purpose,
}: {
  slug: Slug;
  name: PageText;
  /** Where the menu's short name says less than search needs («روابط عمومی» → «اداره روابط عمومی»). */
  searchTitle?: PageText;
  /** Copied from its lede when it moved to the content store; editing the lede leaves it alone. */
  description: PageText;
  section: SectionId;
  purpose: string;
}): Page & { id: `office-${Slug}` } {
  return {
    id: `office-${slug}`,
    path: `/offices/${slug}`,
    group: "office",
    purpose,
    name,
    searchTitle,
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
    name: m.site_name,
    // What `pageMeta` falls back to, named here so the metadata page shows it as the home page's default.
    description: m.site_description,
    sitemap: true,
  },

  /*------ Sections ------*/
  {
    id: "about",
    path: "/about",
    group: "section",
    purpose: "The About menu section as a page: who runs the university and how to reach it, with its news.",
    name: m.nav_about,
    description: m.section_about_lede,
    sitemap: true,
  },
  {
    id: "education",
    path: "/education",
    group: "section",
    purpose: "The Education menu section as a page: the departments, the education offices, the semester's dates.",
    name: m.nav_education,
    description: m.section_education_lede,
    sitemap: true,
  },
  {
    id: "research",
    path: "/research",
    group: "section",
    purpose: "The Research menu section as a page: the labs, the research offices, their notices.",
    name: m.nav_research,
    description: m.section_research_lede,
    sitemap: true,
  },
  {
    id: "campus-life",
    path: "/campus-life",
    group: "section",
    purpose: "The Campus Life menu section as a page: welfare, culture and support for students.",
    name: m.nav_campus_life,
    description: m.section_campus_life_lede,
    sitemap: true,
  },

  /*------ Departments ------*/
  {
    id: "departments",
    path: "/departments",
    group: "standalone",
    purpose: "The list of departments, each with its figures and a way to its page.",
    name: m.nav_education_departments,
    description: m.departments_lede,
    section: "education",
    sitemap: true,
  },
  ...departmentPages({
    slug: "ee",
    subject: "Electrical Engineering",
    name: m.site_dept_ee,
    short: m.site_dept_ee_short,
    description: m.department_description_ee,
    labsDescription: m.labs_description_ee,
  }),
  ...departmentPages({
    slug: "ce",
    subject: "Computer Engineering",
    name: m.site_dept_ce,
    short: m.site_dept_ce_short,
    description: m.department_description_ce,
    labsDescription: m.labs_description_ce,
  }),
  ...departmentPages({
    slug: "mech",
    subject: "Mechanical Engineering",
    name: m.site_dept_mech,
    short: m.site_dept_mech_short,
    description: m.department_description_mech,
    labsDescription: m.labs_description_mech,
  }),
  ...departmentPages({
    slug: "bme",
    subject: "Biomedical Engineering",
    name: m.site_dept_bme,
    short: m.site_dept_bme_short,
    description: m.department_description_bme,
    labsDescription: m.labs_description_bme,
  }),
  ...departmentPages({
    slug: "materials",
    subject: "Materials Engineering",
    name: m.site_dept_materials,
    short: m.site_dept_materials_short,
    description: m.department_description_materials,
    labsDescription: m.labs_description_materials,
  }),
  ...departmentPages({
    slug: "chem",
    subject: "Chemical Engineering",
    name: m.site_dept_chem,
    short: m.site_dept_chem_short,
    description: m.department_description_chem,
    labsDescription: m.labs_description_chem,
  }),
  ...departmentPages({
    slug: "mining",
    subject: "Mining Engineering",
    name: m.site_dept_mining,
    short: m.site_dept_mining_short,
    description: m.department_description_mining,
    labsDescription: m.labs_description_mining,
  }),
  ...departmentPages({
    slug: "bs",
    subject: "Basic Sciences",
    name: m.site_dept_bs,
    short: m.site_dept_bs_short,
    description: m.department_description_bs,
    labsDescription: m.labs_description_bs,
  }),

  /*------ Offices ------*/
  // In the seed's order (`src/db/pages/offices*.ts`); a test checks the two lists hold the same offices.
  officePage({
    slug: "president",
    name: m.nav_about_president,
    searchTitle: m.office_name_president,
    description: m.office_description_president,
    section: "about",
    purpose: "The president's office: the president, the office's staff and the former presidents.",
  }),
  officePage({
    slug: "public-relations",
    description: m.office_description_public_relations,
    name: m.nav_about_public_relations,
    searchTitle: m.office_name_public_relations,
    section: "about",
    purpose: "Public relations: the university's news desk and how to reach it.",
  }),
  officePage({
    slug: "international",
    description: m.office_description_international,
    name: m.nav_about_international,
    searchTitle: m.office_name_international,
    section: "about",
    purpose: "International scientific cooperation: exchanges, partner universities and international students.",
  }),
  officePage({
    slug: "shahed",
    description: m.office_description_shahed,
    name: m.office_name_shahed,
    section: "campus-life",
    purpose: "Affairs of Shahed and Isargar students: their rights, services and the office that serves them.",
  }),
  officePage({
    slug: "incubator",
    description: m.office_description_incubator,
    name: m.office_name_incubator,
    section: "research",
    purpose: "The incubator: support for student and faculty startups and how to apply.",
  }),
  officePage({
    slug: "academic-services",
    description: m.office_description_academic_services,
    name: m.nav_education_services,
    searchTitle: m.office_name_academic_services,
    section: "education",
    purpose: "Academic services: registration, transcripts, certificates and the rules behind them.",
  }),
  officePage({
    slug: "graduate",
    name: m.nav_education_graduate,
    searchTitle: m.office_name_graduate,
    section: "education",
    purpose: "Graduate studies: master's and doctoral admissions, theses and defences.",
    description: m.office_description_graduate,
  }),
  officePage({
    slug: "alumni-affairs",
    description: m.office_description_alumni_affairs,
    name: m.nav_education_admissions,
    searchTitle: m.office_name_alumni_affairs,
    section: "education",
    purpose: "Admissions and alumni: enrolling new students and serving graduates.",
  }),
  officePage({
    slug: "sports",
    description: m.office_description_sports,
    name: m.nav_campus_life_sports,
    searchTitle: m.office_name_sports,
    section: "campus-life",
    purpose: "Physical education: sports facilities, teams and classes.",
  }),
  officePage({
    slug: "online-learning",
    description: m.office_description_online_learning,
    name: m.office_name_online_learning,
    section: "education",
    purpose: "Online learning: the virtual classroom systems and help using them.",
  }),
  officePage({
    slug: "continuing-education",
    description: m.office_description_continuing_education,
    name: m.nav_education_continuing,
    searchTitle: m.office_name_continuing_education,
    section: "education",
    purpose: "Continuing education: open and short courses for the public.",
  }),
  officePage({
    slug: "vp-education",
    name: m.office_name_vp_education,
    description: m.office_description_vp_education,
    section: "education",
    purpose: "The vice-presidency for education and research: who runs it, what it oversees, its forms.",
  }),
  officePage({
    slug: "vp-student-affairs",
    description: m.office_description_vp_student_affairs,
    name: m.office_name_vp_student_affairs,
    section: "campus-life",
    purpose: "The vice-presidency for student and cultural affairs: who runs it, what it oversees, its forms.",
  }),
  officePage({
    slug: "vp-admin",
    description: m.office_description_vp_admin,
    name: m.office_name_vp_admin,
    section: "about",
    purpose: "The vice-presidency for administration and finance: who runs it, what it oversees, its forms.",
  }),
  officePage({
    slug: "research-affairs",
    description: m.office_description_research_affairs,
    name: m.nav_research_affairs,
    searchTitle: m.office_name_research_affairs,
    section: "research",
    purpose: "Research affairs: grants, research contracts and the forms researchers need.",
  }),
  officePage({
    slug: "recruitment",
    name: m.nav_about_recruitment,
    searchTitle: m.office_name_recruitment,
    description: m.office_description_recruitment,
    section: "about",
    purpose: "The faculty recruitment board: open positions and how to apply for a faculty post.",
  }),
  officePage({
    slug: "press",
    name: m.office_name_press,
    description: m.office_description_press,
    section: "research",
    purpose: "The university press: its books and how to publish with it.",
  }),
  officePage({
    slug: "library",
    name: m.office_name_library,
    description: m.office_description_library,
    section: "research",
    purpose: "The central library: its hours, its catalogue and digital library, its rules.",
  }),
  officePage({
    slug: "industry",
    description: m.office_description_industry,
    name: m.nav_research_industry,
    searchTitle: m.office_name_industry,
    section: "research",
    purpose: "Industry liaison and applied research: industry projects and working with companies.",
  }),
  officePage({
    slug: "central-lab",
    description: m.office_description_central_lab,
    name: m.office_name_central_lab,
    section: "research",
    purpose: "The central laboratory: its instruments, its tests and how to book them.",
  }),
  officePage({
    slug: "welfare",
    description: m.office_description_welfare,
    name: m.nav_campus_life_welfare_services,
    searchTitle: m.office_name_welfare,
    section: "campus-life",
    purpose: "Student welfare: loans, insurance and the other services for students.",
  }),
  officePage({
    slug: "dorms",
    description: m.office_description_dorms,
    name: m.nav_campus_life_dorms,
    searchTitle: m.office_name_dorms,
    section: "campus-life",
    purpose: "Student housing: the dormitories, how to get a room and the rules.",
  }),
  officePage({
    slug: "dining",
    description: m.office_description_dining,
    name: m.office_name_dining,
    section: "campus-life",
    purpose: "The dining office: the self-service restaurant, meal booking and the menu.",
  }),
  officePage({
    slug: "discipline",
    description: m.office_description_discipline,
    name: m.office_name_discipline,
    section: "campus-life",
    purpose: "The disciplinary council: its rules and how a case is handled.",
  }),
  officePage({
    slug: "associations",
    description: m.office_description_associations,
    name: m.office_name_associations,
    section: "campus-life",
    purpose: "Scientific associations: the students' subject societies and how to join one.",
  }),
  officePage({
    slug: "clubs",
    description: m.office_description_clubs,
    name: m.nav_campus_life_clubs,
    searchTitle: m.office_name_clubs,
    section: "campus-life",
    purpose: "Cultural clubs: the students' arts and culture groups and how to join one.",
  }),
  officePage({
    slug: "organizations",
    description: m.office_description_organizations,
    name: m.office_name_organizations,
    section: "campus-life",
    purpose: "Student organisations: the registered student bodies and their activities.",
  }),

  /*------ Standalone ------*/
  {
    id: "new-students",
    path: "/new-students",
    group: "standalone",
    purpose: "What a new student does first: enrolment steps, dates and where to get help.",
    name: m.new_students_title,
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
    name: m.nav_contact,
    description: m.contact_lede,
    section: "about",
    sitemap: true,
  },
  {
    id: "publications",
    path: "/publications",
    group: "standalone",
    purpose: "The students' publications and how to start one.",
    name: m.nav_campus_life_publications,
    description: m.publications_lede,
    section: "campus-life",
    sitemap: true,
  },
  {
    id: "alumni",
    path: "/alumni",
    group: "standalone",
    purpose: "For graduates: certificates, verification and staying in touch.",
    name: m.alumni_title,
    description: m.alumni_lede,
    sitemap: true,
  },
  {
    id: "privacy",
    path: "/privacy",
    group: "standalone",
    purpose: "What the site collects about visitors and what it does with it.",
    name: m.nav_privacy,
    searchTitle: m.privacy_title,
    short: m.privacy_kicker,
    description: m.privacy_description,
    sitemap: true,
  },
  {
    id: "services",
    path: "/services",
    group: "standalone",
    purpose: "Every online system the university runs, grouped by who uses it.",
    name: m.nav_systems,
    searchTitle: m.services_title,
    short: m.nav_systems,
    description: m.services_description,
    sitemap: true,
  },
  {
    id: "payments",
    path: "/payments",
    group: "standalone",
    purpose: "How to pay the university: the accounts and what each payment is for.",
    name: m.payments_title,
    description: m.payments_description,
    sitemap: true,
  },
  {
    id: "sitemap",
    path: "/sitemap",
    group: "standalone",
    purpose: "Every page and system the menus link to, on one page.",
    name: m.nav_sitemap,
    description: m.sitemap_lede,
    sitemap: true,
  },

  /*------ Apps ------*/
  // Pages with their own data and tools, outside in-place editing (docs/frontend/pages.md → The Rules).
  {
    id: "news",
    path: "/news",
    group: "app",
    purpose: "The archive of news, notices, achievements and events, filtered by kind and category.",
    name: m.news_title,
    description: m.news_description,
    sitemap: true,
  },
  {
    id: "calendar",
    path: "/calendar",
    group: "app",
    purpose: "The academic calendar: the semester's dates, with a feed to subscribe to.",
    name: m.nav_education_calendar,
    description: m.calendar_lede,
    section: "education",
    sitemap: true,
  },
  {
    id: "phonebook",
    path: "/phonebook",
    group: "app",
    purpose: "The university's phone book, searchable by unit and person.",
    name: m.nav_about_phonebook,
    description: m.phonebook_description,
    section: "about",
    sitemap: true,
  },
  {
    id: "documents",
    path: "/documents",
    group: "app",
    purpose: "The library of forms and documents to download, grouped by office.",
    name: m.service_forms,
    description: m.forms_description,
    sitemap: true,
  },
  {
    id: "feedback",
    path: "/feedback",
    group: "app",
    purpose: "The suggestions and complaints form, with a receipt and a tracking code.",
    name: m.nav_suggestions,
    searchTitle: m.feedback_title,
    description: m.feedback_description,
    sitemap: true,
  },
  {
    id: "consultation",
    path: "/consultation",
    group: "app",
    purpose: "The form to ask the counselling centre for an appointment.",
    name: m.nav_campus_life_counseling,
    searchTitle: m.consultation_title,
    description: m.consultation_description,
    section: "campus-life",
    sitemap: true,
  },
  {
    id: "track",
    path: "/track",
    group: "app",
    purpose: "Where a visitor enters a feedback or consultation tracking code to see its state and the admin's answer.",
    name: m.track_name,
    searchTitle: m.track_title,
    description: m.track_description,
    sitemap: true,
  },
] as const satisfies readonly Page[];

/*===== Lookups =====*/

export type PageId = (typeof PAGE_LIST)[number]["id"];

export const PAGES: readonly Page[] = PAGE_LIST;

const BY_ID = new Map<string, Page>(PAGES.map((entry) => [entry.id, entry]));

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

/** A group's pages, in the registry's order. */
export function pagesIn(group: PageGroup): Page[] {
  return PAGES.filter((entry) => entry.group === group);
}

/*===== Names and Search Text =====*/
// What the admin chose on the metadata page (`pageMeta.list`, docs/frontend/pages.md → What the Admin Chooses) wins
// over the registry's; anything the admin left alone is the registry's. Callers pass what they've loaded: a route's
// `head` and the components read it through `#/lib/page-names`.

/** The admin's choices, by page id. Empty when there are none, or before they've loaded. */
export type PageOverrides = ReadonlyMap<string, PageMetaOverride>;

export const NO_OVERRIDES: PageOverrides = new Map();

/** The admin's text in `locale`, or its Persian where it has no translation, as `localize` reads stored text. */
function chosen(text: LocalizedText | null | undefined, locale: Locale): string | undefined {
  return text ? text[locale] || text[baseLocale] : undefined;
}

/** What everything that names the page calls it. `locale` is the request's unless given. */
export function pageName({
  entry,
  overrides,
  locale = getLocale(),
}: {
  entry: Page;
  overrides: PageOverrides;
  locale?: Locale;
}): string {
  return chosen(overrides.get(entry.id)?.name, locale) ?? entry.name({}, { locale });
}

/**
 * A page's `<title>`, search description and link preview, for `pageMeta`. The admin's choices come first, so a name
 * the admin gave a page reaches search even where the registry has a search title of its own; the admin page's preview
 * shows it before it's saved, by passing the form's values as `overrides`.
 */
export function resolvePageText({
  id,
  overrides,
  locale = getLocale(),
}: {
  id: PageId;
  overrides: PageOverrides;
  locale?: Locale;
}): {
  title: string;
  description?: string;
  image?: { url: string; alt: string };
} {
  const entry = page(id);
  const own = overrides.get(id);
  const inLocale = { locale };
  const title =
    chosen(own?.searchTitle, locale) ??
    chosen(own?.name, locale) ??
    entry.searchTitle?.({}, inLocale) ??
    entry.name({}, inLocale);
  const description = chosen(own?.description, locale) ?? entry.description?.({}, inLocale);
  const image = own?.image
    ? { url: own.image.url, alt: chosen(own.image.alt, locale) ?? pageName({ entry, overrides, locale }) }
    : undefined;
  return { title, description, ...(image && { image }) };
}
