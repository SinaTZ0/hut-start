import { z } from "zod";

import { text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Documents =====*/
// The forms and regulations library (`/documents`): its heading. The sections and files are the library's own
// (`library.sections`). Its `<title>` and search description are the registry's (`src/lib/pages.ts`).

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "فرم‌ها و آیین‌نامه‌ها",
    en: "Forms and regulations",
  },
  lede: {
    fa: "فرم، آیین‌نامه یا راهنمای مورد نیازتان را پیدا کنید و همان‌جا دریافت کنید.",
    en: "Find the form, regulation or guide you need and download it here.",
  },
};
