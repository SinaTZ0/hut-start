import { z } from "zod";

import { text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Departments =====*/
// The list of departments (`/departments`): its heading and the labs section's title. The departments' fields, faculty
// and labs come from their own documents, their names from the registry. Its `<title>` and search description are the
// registry's (`src/lib/pages.ts`).

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  labsTitle: text({ label: m.content_label_section_title, max: 80 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "گروه‌های آموزشی",
    en: "Departments",
  },
  lede: {
    fa: "هشت گروه آموزشی دانشگاه، هر کدام با گرایش‌ها، اعضای هیئت علمی و آزمایشگاه‌هایش.",
    en: "The university's eight departments, each with its programmes, faculty and labs.",
  },
  labsTitle: {
    fa: "آزمایشگاه‌های گروه‌ها",
    en: "Department laboratories",
  },
};
