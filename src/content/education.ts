import { z } from "zod";

import { link, rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Education =====*/
// The Education menu section as a page (`/education`): the departments first, then the education offices, beside the
// education notices and the semester's next dates. The departments' cards and names are the registry's, and the dates
// the calendar's (`calendar.current`, `/admin/calendar`). Its links start as the menu's and are the page's own from then
// on. Its `<title>` and search description are the registry's (`src/lib/pages.ts`).

/** A link in one of the page's lists: the words a visitor reads and where it leads. */
const linkRow = z.strictObject({
  id: z.string(),
  title: text({ label: m.content_label_link_title, max: 120 }),
  href: link({ label: m.content_label_link, required: true }),
});

/** A titled list of links. */
const linkGroup = z.strictObject({
  id: z.string(),
  title: text({ label: m.content_label_section_title, max: 80 }),
  links: rows({ label: m.content_label_links, row: linkRow }),
});

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  departmentsTitle: text({ label: m.content_label_section_title, max: 80 }),
  /** Numbered after the departments, beside the notices. */
  groups: rows({ label: m.content_label_link_groups, row: linkGroup }),
  noticesTitle: text({ label: m.content_label_section_title, max: 80 }),
  datesTitle: text({ label: m.content_label_section_title, max: 80 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "آموزش",
    en: "Education",
  },
  lede: {
    fa: "هشت گروه آموزشی، دوره‌های کارشناسی و کارشناسی ارشد و آموزش‌های آزاد؛ کارهای تحصیلی شما از اینجا شروع می‌شود.",
    en: "Eight departments, bachelor's and master's programmes, and open courses: your studies start here.",
  },
  departmentsTitle: {
    fa: "گروه‌های آموزشی",
    en: "Departments",
  },
  groups: [
    {
      id: "academic-affairs",
      title: {
        fa: "امور آموزشی",
        en: "Academic affairs",
      },
      links: [
        {
          id: "academic-services",
          title: {
            fa: "خدمات آموزشی",
            en: "Academic services",
          },
          href: "/offices/academic-services",
        },
        {
          id: "graduate-studies",
          title: {
            fa: "تحصیلات تکمیلی",
            en: "Graduate studies",
          },
          href: "/offices/graduate",
        },
        {
          id: "admissions-and-alumni",
          title: {
            fa: "پذیرش و دانش‌آموختگان",
            en: "Admissions and alumni",
          },
          href: "/offices/alumni-affairs",
        },
        {
          id: "academic-calendar",
          title: {
            fa: "تقویم آموزشی",
            en: "Academic calendar",
          },
          href: "/calendar",
        },
      ],
    },
    {
      id: "continuing-and-online-education",
      title: {
        fa: "آموزش آزاد و مجازی",
        en: "Continuing and online education",
      },
      links: [
        {
          id: "online-learning",
          title: {
            fa: "آموزش مجازی",
            en: "Online learning",
          },
          href: "/offices/online-learning",
        },
        {
          id: "continuing-education-center",
          title: {
            fa: "مرکز آموزش‌های آزاد",
            en: "Continuing education center",
          },
          href: "/offices/continuing-education",
        },
      ],
    },
  ],
  noticesTitle: {
    fa: "اطلاعیه‌ها",
    en: "Notices",
  },
  datesTitle: {
    fa: "تاریخ‌های پیش رو",
    en: "Coming up",
  },
};
