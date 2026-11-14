import { z } from "zod";

import { text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Calendar =====*/
// The academic calendar (`/calendar`): its heading and the rules section's title. The semester's dates and rules are
// the official calendar's (`src/lib/university/semester.ts`), shared with the home page. Its `<title>` and search
// description are the registry's (`src/lib/pages.ts`).

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  rulesTitle: text({ label: m.content_label_section_title, max: 80 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "تقویم آموزشی",
    en: "Academic calendar",
  },
  lede: {
    fa: "تاریخ‌های انتخاب واحد، کلاس‌ها، ارزشیابی و امتحانات این نیم‌سال، با قانون‌هایی که به هر تاریخ گره خورده است.",
    en: "This semester's dates for registration, classes, evaluation and exams, with the rules that go with each date.",
  },
  rulesTitle: {
    fa: "قانون‌های تقویم",
    en: "Calendar rules",
  },
};
