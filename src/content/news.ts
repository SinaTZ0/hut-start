import { z } from "zod";

import { text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== News =====*/
// The archive (`/news`): its heading. The posts are the home feed's archive, and its filters name parts of it. Its
// `<title>` and search description are the registry's (`src/lib/pages.ts`).

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "اخبار و اطلاعیه‌ها",
    en: "News and notices",
  },
  lede: {
    fa: "همه خبرها، اطلاعیه‌ها، دستاوردها و دوره‌های دانشگاه، از تازه‌ترین. با نوع، موضوع و سال، مطلب مورد نظرتان را پیدا کنید.",
    en: "All the university's news, notices, achievements and courses, newest first. Narrow them by type, topic and year.",
  },
};
