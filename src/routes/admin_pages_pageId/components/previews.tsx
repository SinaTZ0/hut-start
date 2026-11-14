import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Tabs, TabsList, TabsTrigger } from "#/components/primitive/tabs/tabs";
import { LOCALE_NAMES } from "#/lib/locale";
import { type Page, type PageId, type PageOverrides, resolvePageText } from "#/lib/pages";
import { siteImage } from "#/lib/site";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { getLocale, type Locale, localizeHref, locales } from "#/paraglide/runtime";

/*===== Previews =====*/

/**
 * The page as a search result and as a shared link, from the form's values before they're saved (the plan's rule 5).
 * Both are read by the same resolver the page's head uses, so what's shown here is what saving gives.
 */
export function Previews({ entry, overrides }: { entry: Page; overrides: PageOverrides }) {
  const [locale, setLocale] = useState<Locale>(getLocale());
  const { data: site } = useSuspenseQuery(orpc.site.origin.queryOptions({ staleTime: Infinity }));
  const text = resolvePageText({ id: entry.id as PageId, overrides, locale });
  const siteName = m.site_name({}, { locale });
  // The home page's title is the site's name alone, as `pageMeta` gives it.
  const home = entry.group === "home";
  const shared = home ? siteName : text.title;
  const address = new URL(localizeHref(entry.path, { locale }), site.origin);
  const image = text.image ?? siteImage();
  const dir = locale === "fa" ? "rtl" : "ltr";

  return (
    <section aria-labelledby="page-meta-preview" className="grid content-start gap-5">
      <div className="flex items-center justify-between gap-4">
        <h2 id="page-meta-preview" className="text-h5 text-heading">
          {m.page_meta_col_search()}
        </h2>
        <Tabs value={locale} onValueChange={(next: Locale) => setLocale(next)}>
          <TabsList aria-label={m.page_meta_preview_language()}>
            {locales.map((one) => (
              <TabsTrigger key={one} value={one} lang={one}>
                {LOCALE_NAMES[one]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/*===== Search Result =====*/}
      {/* About the width a search engine gives a result on a computer, so a long title is cut where it would be. */}
      <div lang={locale} dir={dir} className="grid max-w-150 gap-1 rounded-lg border bg-card p-4">
        <span className="text-caption text-muted-foreground">
          {siteName}
          <span dir="ltr" className="block truncate text-start">
            {[address.host, ...address.pathname.split("/").filter(Boolean)].join(" › ")}
          </span>
        </span>
        <span className="truncate text-body-lg text-info">{home ? siteName : `${text.title} | ${siteName}`}</span>
        <span className="line-clamp-2 text-body-sm text-muted-foreground">{text.description}</span>
      </div>

      {/*===== Shared Link =====*/}
      <h2 className="text-h5 text-heading">{m.page_meta_preview_link()}</h2>
      <div lang={locale} dir={dir} className="grid max-w-100 gap-1 border-s-2 border-info ps-3">
        <span className="text-body-sm font-bold text-info">{siteName}</span>
        <span className="font-bold text-heading">{shared}</span>
        <span className="line-clamp-3 text-body-sm">{text.description}</span>
        {image && (
          <img
            src={image.url}
            alt={image.alt}
            className="mt-2 aspect-1200/630 w-full rounded-sm bg-muted object-cover"
          />
        )}
      </div>
    </section>
  );
}
