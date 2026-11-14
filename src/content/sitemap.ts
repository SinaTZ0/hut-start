import { z } from "zod";

import { text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Sitemap =====*/
// The page that names every page (`/sitemap`): its heading and the last section's title. The lists are the menus'
// and the registry's, so they follow the site by themselves. Its `<title>` and search description are the registry's
// (`src/lib/pages.ts`).

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  moreTitle: text({ label: m.content_label_section_title, max: 80 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "نقشه سایت",
    en: "Sitemap",
  },
  lede: {
    fa: "همه صفحه‌ها و سامانه‌هایی که از منوی سایت می‌توان به آن‌ها رسید، در یک صفحه.",
    en: "Every page and system the site's menus lead to, on one page.",
  },
  moreTitle: {
    fa: "سامانه‌ها و صفحه‌های دیگر",
    en: "Systems and other pages",
  },
};
