import { existsSync, readdirSync } from "node:fs";

import { index, layout, rootRoute, route } from "@tanstack/virtual-file-routes";

/*===== Design Studies =====*/

const STUDIES = `${import.meta.dirname}/routes/design_study`;

type StudyPlace = "site" | "bare" | "admin";

/**
 * A design study is a gitignored slice served at `/design-study/<topic>` (the `design-study` skill). Its route file's
 * name says where it is mounted: `design-study-<topic>.tsx` inside the site's layout, `.bare.tsx` outside every layout
 * (a header or footer study), `.admin.tsx` in the admin layout. Studies are found on disk, so a checkout has only the
 * studies it holds, and deleting one's folder removes its route once the dev server restarts. A production build mounts
 * none, though a dev server running beside it writes them back into `routeTree.gen.ts` within seconds, so stop it before
 * building on a machine with studies. The one nested folder under `src/routes/`, because Tailwind can only reach a
 * gitignored folder by its literal path.
 */
function designStudies(place: StudyPlace) {
  if (process.env.NODE_ENV === "production" || !existsSync(STUDIES)) return [];
  return readdirSync(STUDIES).flatMap((folder) => {
    const topic = folder.replaceAll("_", "-");
    const file = `design-study-${topic}${place === "site" ? "" : `.${place}`}.tsx`;
    return existsSync(`${STUDIES}/${folder}/${file}`)
      ? [route(`/design-study/${topic}`, `design_study/${folder}/${file}`)]
      : [];
  });
}

/*===== Routes =====*/

// The route tree, declared in code so route slices stay flat folders under `src/routes/` (CLAUDE.md → Route Slices).
// File paths are relative to `src/routes/`. The TanStack Start plugin turns this into `src/routeTree.gen.ts`.
export const routes = rootRoute("__root.tsx", [
  layout("site_layout/site-layout.tsx", [
    index("home/home.tsx"),
    route("/auth", "auth/auth.tsx"),
    route("/feedback", "feedback/feedback.tsx"),
    route("/privacy", "privacy/privacy.tsx"),
    route("/consultation", "consultation/consultation.tsx"),
    route("/track", "track/track.tsx"),
    route("/about", "about/about.tsx"),
    route("/education", "education/education.tsx"),
    route("/research", "research/research.tsx"),
    route("/campus-life", "campus-life/campus-life.tsx"),
    route("/services", "services/services.tsx"),
    route("/payments", "payments/payments.tsx"),
    route("/sitemap", "sitemap_page/sitemap-page.tsx"),
    route("/phonebook", "phonebook/phonebook.tsx"),
    route("/documents", "documents/documents.tsx"),
    route("/form/$slug", "form_slug/form-slug.tsx"),
    // Each office and department is a route of its own. An address under them that's none of those is the section's
    // own not-found page rather than the site's.
    route("/offices/president", "offices_president/offices-president.tsx"),
    route("/offices/vp-education", "offices_vp-education/offices-vp-education.tsx"),
    route("/offices/graduate", "offices_graduate/offices-graduate.tsx"),
    route("/offices/press", "offices_press/offices-press.tsx"),
    route("/offices/recruitment", "offices_recruitment/offices-recruitment.tsx"),
    route("/offices/library", "offices_library/offices-library.tsx"),
    route("/offices/public-relations", "offices_public-relations/offices-public-relations.tsx"),
    route("/offices/international", "offices_international/offices-international.tsx"),
    route("/offices/shahed", "offices_shahed/offices-shahed.tsx"),
    route("/offices/incubator", "offices_incubator/offices-incubator.tsx"),
    route("/offices/academic-services", "offices_academic-services/offices-academic-services.tsx"),
    route("/offices/alumni-affairs", "offices_alumni-affairs/offices-alumni-affairs.tsx"),
    route("/offices/sports", "offices_sports/offices-sports.tsx"),
    route("/offices/online-learning", "offices_online-learning/offices-online-learning.tsx"),
    route("/offices/continuing-education", "offices_continuing-education/offices-continuing-education.tsx"),
    route("/offices/vp-student-affairs", "offices_vp-student-affairs/offices-vp-student-affairs.tsx"),
    route("/offices/vp-admin", "offices_vp-admin/offices-vp-admin.tsx"),
    route("/offices/research-affairs", "offices_research-affairs/offices-research-affairs.tsx"),
    route("/offices/industry", "offices_industry/offices-industry.tsx"),
    route("/offices/central-lab", "offices_central-lab/offices-central-lab.tsx"),
    route("/offices/welfare", "offices_welfare/offices-welfare.tsx"),
    route("/offices/dorms", "offices_dorms/offices-dorms.tsx"),
    route("/offices/dining", "offices_dining/offices-dining.tsx"),
    route("/offices/discipline", "offices_discipline/offices-discipline.tsx"),
    route("/offices/associations", "offices_associations/offices-associations.tsx"),
    route("/offices/clubs", "offices_clubs/offices-clubs.tsx"),
    route("/offices/organizations", "offices_organizations/offices-organizations.tsx"),
    route("/offices/$", "offices_splat/offices-splat.tsx"),
    route("/departments", "departments/departments.tsx"),
    route("/departments/ee", "departments_ee/departments-ee.tsx"),
    route("/departments/ee/labs", "departments_ee_labs/departments-ee-labs.tsx"),
    route("/departments/ce", "departments_ce/departments-ce.tsx"),
    route("/departments/ce/labs", "departments_ce_labs/departments-ce-labs.tsx"),
    route("/departments/mech", "departments_mech/departments-mech.tsx"),
    route("/departments/mech/labs", "departments_mech_labs/departments-mech-labs.tsx"),
    route("/departments/bme", "departments_bme/departments-bme.tsx"),
    route("/departments/bme/labs", "departments_bme_labs/departments-bme-labs.tsx"),
    route("/departments/materials", "departments_materials/departments-materials.tsx"),
    route("/departments/materials/labs", "departments_materials_labs/departments-materials-labs.tsx"),
    route("/departments/chem", "departments_chem/departments-chem.tsx"),
    route("/departments/chem/labs", "departments_chem_labs/departments-chem-labs.tsx"),
    route("/departments/mining", "departments_mining/departments-mining.tsx"),
    route("/departments/mining/labs", "departments_mining_labs/departments-mining-labs.tsx"),
    route("/departments/bs", "departments_bs/departments-bs.tsx"),
    route("/departments/bs/labs", "departments_bs_labs/departments-bs-labs.tsx"),
    route("/departments/$slug/$", "departments_slug_splat/departments-slug-splat.tsx"),
    route("/news", "news/news.tsx"),
    route("/contact", "contact/contact.tsx"),
    route("/publications", "publications/publications.tsx"),
    route("/alumni", "alumni/alumni.tsx"),
    route("/calendar", "calendar/calendar.tsx"),
    route("/new-students", "new-students/new-students.tsx"),
    route("/articles/$articleId", "articles_articleId/articles-article-id.tsx"),
    layout("notes_layout/notes-layout.tsx", [route("/notes", "notes/notes.tsx")]),
    ...designStudies("site"),
  ]),
  ...designStudies("bare"),

  /*===== Moved Pages =====*/
  // Old addresses that answer with a permanent redirect to the page's new one.
  route("/forms", "forms/forms.ts"),

  /*===== Admin =====*/
  // Outside the site's layout: these are tools with their own top bar, not pages of the site.
  layout("admin_layout/admin-layout.tsx", [
    route("/admin/articles", "admin_articles/admin-articles.tsx"),
    route("/admin/articles/$draftId", "admin_articles_draftId/admin-articles-draft-id.tsx"),
    route("/admin/articles/$draftId/preview", "admin_articles_draftId_preview/admin-articles-draft-id-preview.tsx"),
    route("/admin/hero", "admin_hero/admin-hero.tsx"),
    route("/admin/forms", "admin_forms/admin-forms.tsx"),
    route("/admin/forms/$formId", "admin_forms_formId/admin-forms-form-id.tsx"),
    route("/admin/forms/$formId/results", "admin_forms_formId_results/admin-forms-form-id-results.tsx"),
    route("/admin/inbox", "admin_inbox/admin-inbox.tsx"),
    route("/admin/inbox/$code", "admin_inbox_code/admin-inbox-code.tsx"),
    route("/admin/phonebook", "admin_phonebook/admin-phonebook.tsx"),
    route("/admin/phonebook/$unitId", "admin_phonebook_unitId/admin-phonebook-unit-id.tsx"),
    route("/admin/calendar", "admin_calendar/admin-calendar.tsx"),
    route("/admin/calendar/$semesterId", "admin_calendar_semesterId/admin-calendar-semester-id.tsx"),
    route("/admin/pages", "admin_pages/admin-pages.tsx"),
    route("/admin/pages/$pageId", "admin_pages_pageId/admin-pages-page-id.tsx"),
    // The studio has the whole screen, with the list of requests in place of the admin sidebar.
    layout("admin_studio_layout/admin-studio-layout.tsx", [
      route("/admin/studio", "admin_studio/admin-studio.tsx"),
      route("/admin/studio/$chatId", "admin_studio_chatId/admin-studio-chat-id.tsx"),
    ]),
    ...designStudies("admin"),
  ]),

  /*===== Server Routes =====*/
  // No component: each answers HTTP requests itself (`server.handlers`).
  route("/api/auth/$", "api_auth/api-auth.ts"),
  route("/rpc/$", "rpc/rpc.ts"),
  route("/healthz", "healthz/healthz.ts"),
  route("/robots.txt", "robots/robots.ts"),
  route("/sitemap.xml", "sitemap/sitemap.ts"),
  route("/calendar.ics", "calendar_ics/calendar-ics.ts"),
]);
