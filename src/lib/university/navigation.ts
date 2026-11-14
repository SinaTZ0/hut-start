import { type Page, page, type PageId, pageHref, pagesIn } from "#/lib/pages";
import { m } from "#/paraglide/messages";

/*===== Navigation =====*/
// The university's site map, as the header and footer show it. Labels are message functions, called in render
// (docs/frontend/i18n.md). Pages this app serves are plain paths; the rest still point at the old site or a unit's own
// subdomain.
// Departments, services and contact details are shared with the home page.

/**
 * A link with its label as a message function. A link that names a whole page carries the page, and is shown by the
 * page's name (`usePageNames().link`), so a page the admin renames is renamed in the menu too; `label` is then the
 * registry's name, for places that can't read the admin's choices.
 */
export type NavLink = { label: () => string; href: string; page?: Page };

/** A link to a whole page, named as the page is. A link to part of a page, or under another meaning, keeps its own words. */
function pageLink(id: PageId): NavLink {
  return linkTo(page(id));
}

function linkTo(entry: Page): NavLink {
  return { label: entry.name, href: entry.path, page: entry };
}

export type NavGroup = { title: () => string; href?: string; links: NavLink[] };

/** A top-level menu section. One with no groups is a plain link; the others open a panel of grouped links. */
export type NavSection = {
  id: string;
  /** The section's own page, which names it in the menu. */
  page: Page;
  summary: () => string;
  href: string;
  groups: NavGroup[];
};

/*------ Departments ------*/

/** The university's list of departments. */
export const DEPARTMENTS_HREF = pageHref("departments");

/**
 * `page` names it (the department's subject, «مهندسی برق», through `usePageNames`), `short` is the word that tells it
 * apart («برق»), which stays the registry's.
 */
export type Department = { id: string; page: Page; short: () => string; href: string; labHref: string };

/** The departments, in the registry's order (`src/lib/pages.ts`). */
export const DEPARTMENTS: Department[] = pagesIn("department").map((entry) => ({
  id: entry.path.slice(`${DEPARTMENTS_HREF}/`.length),
  page: entry,
  short: entry.short ?? entry.name,
  href: entry.path,
  labHref: `${entry.path}/labs`,
}));

/*------ Shared Links ------*/

export const CONTACT_LINK: NavLink = pageLink("contact");
const PHONEBOOK_LINK: NavLink = pageLink("phonebook");
const RECRUITMENT_LINK: NavLink = pageLink("office-recruitment");

/** The university portal's sign-in, in the utility bar. */
export const PORTAL_HREF = "https://hut.ac.ir/c/portal/login?p_l_id=13";

/*------ Main Menu ------*/

export const NAV_SECTIONS: NavSection[] = [
  {
    id: "about",
    page: page("about"),
    summary: m.nav_about_summary,
    href: pageHref("about"),
    groups: [
      {
        title: m.nav_about_intro,
        links: [
          { label: m.nav_about_university, href: pageHref("about") },
          { label: m.nav_about_faculty, href: DEPARTMENTS_HREF },
          { label: m.nav_about_presidents, href: `${pageHref("office-president")}#office-former` },
          pageLink("office-international"),
        ],
      },
      {
        title: m.nav_about_management,
        links: [
          pageLink("office-president"),
          pageLink("office-vp-education"),
          pageLink("office-vp-student-affairs"),
          pageLink("office-vp-admin"),
          { label: m.nav_about_trustees, href: "https://omana.basu.ac.ir/" },
        ],
      },
      {
        title: m.nav_about_reach,
        links: [CONTACT_LINK, PHONEBOOK_LINK, pageLink("office-public-relations"), pageLink("news"), RECRUITMENT_LINK],
      },
    ],
  },
  {
    id: "education",
    page: page("education"),
    summary: m.nav_education_summary,
    href: pageHref("education"),
    groups: [
      {
        title: m.nav_education_departments,
        href: DEPARTMENTS_HREF,
        links: DEPARTMENTS.map((department) => linkTo(department.page)),
      },
      {
        title: m.nav_education_affairs,
        links: [
          pageLink("office-academic-services"),
          pageLink("office-graduate"),
          pageLink("office-alumni-affairs"),
          pageLink("calendar"),
        ],
      },
      {
        title: m.nav_education_open,
        links: [pageLink("office-online-learning"), pageLink("office-continuing-education")],
      },
    ],
  },
  {
    id: "research",
    page: page("research"),
    summary: m.nav_research_summary,
    href: pageHref("research"),
    groups: [
      {
        title: m.nav_research_research,
        links: [
          pageLink("office-research-affairs"),
          { label: m.nav_research_journal, href: "https://enai.hut.ac.ir/" },
          pageLink("office-press"),
          pageLink("office-library"),
        ],
      },
      {
        title: m.nav_research_technology,
        links: [
          pageLink("office-incubator"),
          pageLink("office-industry"),
          pageLink("office-central-lab"),
          { label: m.nav_research_labs, href: pageHref("research") },
        ],
      },
    ],
  },
  {
    id: "campus-life",
    page: page("campus-life"),
    summary: m.nav_campus_life_summary,
    href: pageHref("campus-life"),
    groups: [
      {
        title: m.nav_campus_life_welfare,
        links: [
          pageLink("office-welfare"),
          pageLink("office-dorms"),
          pageLink("office-dining"),
          pageLink("office-sports"),
        ],
      },
      {
        title: m.nav_campus_life_culture,
        links: [
          pageLink("office-clubs"),
          pageLink("office-associations"),
          pageLink("office-organizations"),
          pageLink("publications"),
        ],
      },
      {
        title: m.nav_campus_life_support,
        links: [pageLink("consultation"), pageLink("office-discipline"), pageLink("office-shahed")],
      },
    ],
  },
  {
    id: "systems",
    page: page("services"),
    summary: m.nav_systems_summary,
    href: pageHref("services"),
    groups: [],
  },
];

/*------ Footer ------*/

/** The university's suggestions and complaints form. */
export const SUGGESTIONS_LINK: NavLink = pageLink("feedback");

export const FOOTER_LINKS: NavLink[] = [
  pageLink("sitemap"),
  CONTACT_LINK,
  PHONEBOOK_LINK,
  { label: m.nav_ethics, href: "https://hut.ac.ir/documents/38165/453653/نظامنامه+اخلاق+آموزش.pdf" },
  SUGGESTIONS_LINK,
  pageLink("privacy"),
  pageLink("alumni"),
  RECRUITMENT_LINK,
];

export const RELATED_SITES: NavLink[] = [
  { label: m.nav_related_msrt, href: "https://www.msrt.ir/fa" },
  { label: m.nav_related_isti, href: "http://isti.ir/" },
  { label: m.nav_related_park, href: "https://hstp.ir/" },
  { label: m.nav_related_elites, href: "https://hamedan.bmn.ir/" },
  { label: m.nav_related_insf, href: "http://insf.org/fa" },
  { label: m.nav_related_governorate, href: "https://www.ostan-hm.ir" },
  { label: m.nav_related_leader, href: "https://www.leader.ir/fa" },
  { label: m.nav_related_president, href: "https://www.president.ir/fa/" },
  { label: m.nav_related_complaints, href: "https://erp.msrt.ir/Dashboard" },
];

export const SOCIAL_LINKS: NavLink[] = [
  { label: m.nav_social_eitaa, href: "https://eitaa.com/info_hut" },
  { label: m.nav_social_linkedin, href: "https://www.linkedin.com/school/hamedan-university-of-technology/" },
  { label: m.nav_social_aparat, href: "https://www.aparat.com/hut.university" },
];

/*------ Contact ------*/

/** Contact details that aren't text: the address, phone and fax wording are `site_*` messages. */
export const CONTACT = {
  email: "info@hut.ac.ir",
  phoneHref: "tel:+988138411000",
  mapHref: "https://balad.ir/embed?p=42j1sJdgp1Qvp6",
};
