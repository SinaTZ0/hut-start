import { createFileRoute } from "@tanstack/react-router";
import { PAGES } from "#/lib/pages";
import { SITE_ORIGIN } from "#/lib/site.server";
import { client } from "#/orpc/client";
import { type Locale, localizeHref, locales } from "#/paraglide/runtime";

/*===== Entries =====*/
type SitemapEntry = { path: string; lastModified?: Date };

/*===== sitemap.xml =====*/
/**
 * `GET /sitemap.xml`: the pages search engines should list, for `robots.txt` to point at. Each page is listed once per
 * locale, and each listing names the page in every locale (`xhtml:link`), as `hreflang` does in the page's head.
 *
 * Pages are the registry's (`src/lib/pages.ts`) marked `sitemap`. Content items (articles) add one entry each here, read through the oRPC `client` (`#/orpc/client`) from a
 * procedure that returns only published items, with `lastModified` from their update time (`docs/frontend/seo.md`).
 */
async function handleGet() {
  // The pages come from the registry; the database says when each last changed. A stored page's date is its document's
  // (`page.dates`); departments and offices keep theirs in their own tables until they move to the store
  // (docs/future-plan/flat-pages/plan.md, step 3).
  const [stored, departments, offices] = await Promise.all([
    client.page.dates(),
    client.department.list(),
    client.office.list(),
  ]);
  const updatedAt = new Map<string, Date>([
    ...departments.flatMap((department) => [
      [`/departments/${department.slug}`, department.updatedAt] as const,
      [`/departments/${department.slug}/labs`, department.updatedAt] as const,
    ]),
    ...offices.map((office) => [`/offices/${office.slug}`, office.updatedAt] as const),
    ...stored.flatMap(({ pageId, updatedAt: date }) => {
      const entry = PAGES.find((one) => one.id === pageId);
      return entry ? [[entry.path, date] as const] : [];
    }),
  ]);
  const entries: SitemapEntry[] = PAGES.filter((entry) => entry.sitemap).map((entry) => ({
    path: entry.path,
    lastModified: updatedAt.get(entry.path),
  }));

  const urls = entries.flatMap(({ path, lastModified }) => {
    const lastmod = lastModified ? `<lastmod>${lastModified.toISOString()}</lastmod>` : "";
    const localized = locales.map((locale) => ({ locale, url: localizedUrl({ path, locale }) }));
    const alternates =
      localized.length > 1
        ? localized
            .map(({ locale, url }) => `<xhtml:link rel="alternate" hreflang="${locale}" href="${url}"/>`)
            .join("")
        : "";
    return localized.map(({ url }) => `<url><loc>${url}</loc>${alternates}${lastmod}</url>`);
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join("")}</urlset>\n`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}

/** A page's absolute URL in one locale, escaped for XML. */
function localizedUrl({ path, locale }: { path: string; locale: Locale }): string {
  return escapeXml(new URL(localizeHref(path, { locale }), SITE_ORIGIN).href);
}

/** Escapes the characters XML reserves. URLs can hold `&` (a query) and Persian slugs are percent-encoded by `URL`. */
function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/*===== Route =====*/
export const Route = createFileRoute("/sitemap.xml")({
  server: { handlers: { GET: handleGet } },
});
