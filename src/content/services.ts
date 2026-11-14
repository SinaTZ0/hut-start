import { z } from "zod";

import { rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Services =====*/
// The university's online systems (`/services`): its heading and each group's title and summary. The systems
// themselves are the catalogue the header, the footer and the home page read too (`src/lib/university/services.ts`),
// so a system's name or address is changed there, where all of them follow. Its `<title>` and search description are
// the registry's (`src/lib/pages.ts`).

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  /** By the catalogue's group ids, in the page's order. A catalogue group the document doesn't name isn't shown. */
  groups: rows({
    label: m.content_label_sections,
    row: z.strictObject({
      id: z.string(),
      title: text({ label: m.content_label_section_title, max: 80 }),
      summary: text({ label: m.content_label_section_lede, max: 200 }),
    }),
  }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "سامانه‌های دانشگاه",
    en: "University systems",
  },
  lede: {
    fa: "سامانه‌های دانشگاه، دسته‌بندی‌شده بر اساس کاری که می‌خواهید انجام دهید. نام سامانه یا همان کار را جست‌وجو کنید.",
    en: "The university's systems, grouped by what you want to get done. Search for a system's name or for the task itself.",
  },
  groups: [
    {
      id: "education",
      title: {
        fa: "آموزش و کلاس",
        en: "Courses and classes",
      },
      summary: {
        fa: "انتخاب واحد، کلاس‌های مجازی و منابع درسی",
        en: "Registration, online classes and course material",
      },
    },
    {
      id: "living",
      title: {
        fa: "زندگی دانشجویی",
        en: "Student life",
      },
      summary: {
        fa: "غذا، خوابگاه، وام و خدمات رفاهی",
        en: "Meals, housing, loans and welfare",
      },
    },
    {
      id: "library",
      title: {
        fa: "کتابخانه",
        en: "Library",
      },
      summary: {
        fa: "کتاب دیجیتال، تمدید و رزرو",
        en: "Digital books, renewals and reservations",
      },
    },
    {
      id: "support",
      title: {
        fa: "پشتیبانی و مقررات",
        en: "Support and regulations",
      },
      summary: {
        fa: "مشاوره، امور دانشجویی و فرم‌ها",
        en: "Counseling, student affairs and forms",
      },
    },
    {
      id: "staff",
      title: {
        fa: "کارکنان و اساتید",
        en: "Staff and faculty",
      },
      summary: {
        fa: "سامانه‌های اداری و پورتال اساتید",
        en: "Administrative systems and the faculty portal",
      },
    },
  ],
};
