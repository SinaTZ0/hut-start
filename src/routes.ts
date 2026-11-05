import { index, layout, rootRoute, route } from "@tanstack/virtual-file-routes";

// The route tree, declared in code so route slices stay flat folders under `src/routes/` (CLAUDE.md → Route Slices).
// File paths are relative to `src/routes/`. The TanStack Start plugin turns this into `src/routeTree.gen.ts`.
export const routes = rootRoute("__root.tsx", [
  layout("site_layout/site-layout.tsx", [
    index("home/home.tsx"),
    route("/auth", "auth/auth.tsx"),
    route("/feedback", "feedback/feedback.tsx"),
    route("/privacy", "privacy/privacy.tsx"),
    route("/consultation", "consultation/consultation.tsx"),
    route("/about", "about/about.tsx"),
    route("/education", "education/education.tsx"),
    route("/research", "research/research.tsx"),
    route("/campus-life", "campus-life/campus-life.tsx"),
    route("/services", "services/services.tsx"),
    route("/payments", "payments/payments.tsx"),
    route("/sitemap", "sitemap_page/sitemap-page.tsx"),
    route("/phonebook", "phonebook/phonebook.tsx"),
    route("/forms", "forms/forms.tsx"),
    route("/offices/$officeSlug", "offices_officeSlug/offices-office-slug.tsx"),
    route("/departments", "departments/departments.tsx"),
    route("/departments/$departmentSlug", "departments_departmentSlug/departments-department-slug.tsx"),
    route("/departments/$departmentSlug/labs", "departments_departmentSlug_labs/departments-department-slug-labs.tsx"),
    route("/news", "news/news.tsx"),
    route("/contact", "contact/contact.tsx"),
    route("/publications", "publications/publications.tsx"),
    route("/alumni", "alumni/alumni.tsx"),
    route("/calendar", "calendar/calendar.tsx"),
    route("/new-students", "new-students/new-students.tsx"),
    route("/articles/$articleId", "articles_articleId/articles-article-id.tsx"),
    layout("notes_layout/notes-layout.tsx", [route("/notes", "notes/notes.tsx")]),
  ]),

  /*===== Admin =====*/
  // Outside the site's layout: these are tools with their own top bar, not pages of the site.
  layout("admin_layout/admin-layout.tsx", [
    route("/admin/articles", "admin_articles/admin-articles.tsx"),
    route("/admin/articles/$draftId", "admin_articles_draftId/admin-articles-draft-id.tsx"),
    route("/admin/articles/$draftId/preview", "admin_articles_draftId_preview/admin-articles-draft-id-preview.tsx"),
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
