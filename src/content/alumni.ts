import { z } from "zod";

import { link, rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Alumni =====*/
// The page for graduates (`/alumni`). The old alumni site was its template's placeholder slides, so the page gathers
// what the university does for its graduates: documents and the office that issues them, then ways to stay in touch.
// The news under them comes from the home feed, not from here. Its `<title>` and search description are the
// registry's (`src/lib/pages.ts`).

/** Each link's icon, by name; the page holds the pictures. Not editable: an admin changes the words, not the picture. */
export const ALUMNI_LINK_ICONS = ["office", "verify", "regulations", "forms", "network", "study", "email"] as const;

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  /** Each a numbered section of link rows; the news follows them, numbered after the last. */
  sections: rows({
    label: m.content_label_sections,
    row: z.strictObject({
      id: z.string(),
      title: text({ label: m.content_label_section_title, max: 80 }),
      links: rows({
        label: m.content_label_list_items,
        row: z.strictObject({
          id: z.string(),
          title: text({ label: m.office_edit_label_item_title, max: 120 }),
          description: text({ label: m.office_edit_label_item_text, max: 200 }).nullable(),
          href: link({ label: m.content_label_link, required: true }),
          icon: z.enum(ALUMNI_LINK_ICONS),
        }),
      }),
    }),
  }),
  newsTitle: text({ label: m.content_label_section_title, max: 80 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "دانش‌آموختگان",
    en: "Alumni",
  },
  lede: {
    fa: "مدارک و خدمات دانش‌آموختگی، راه‌های در ارتباط ماندن با دانشگاه و خبرهای دانش‌آموختگان.",
    en: "Graduation documents and services, ways to stay in touch with the university, and alumni news.",
  },
  sections: [
    {
      id: "documents",
      title: { fa: "مدارک و خدمات", en: "Documents and services" },
      links: [
        {
          id: "office",
          title: { fa: "اداره پذیرش و دانش‌آموختگان", en: "Admissions and Alumni Office" },
          description: {
            fa: "تسویه حساب، دانشنامه، ریزنمرات و تأییدیه تحصیلی",
            en: "Clearance, degree certificates, transcripts and degree confirmations",
          },
          href: "/offices/alumni-affairs",
          icon: "office",
        },
        {
          id: "sajad",
          title: { fa: "سامانه سجاد", en: "Sajad" },
          description: { fa: "تأیید مدرک و خدمات وزارت علوم", en: "Degree verification and Ministry services" },
          href: "https://portal.saorg.ir/",
          icon: "verify",
        },
        {
          id: "regulations",
          title: { fa: "آیین‌نامه دانش‌آموختگی", en: "Graduation regulations" },
          description: { fa: "قوانین تسویه حساب و صدور مدارک", en: "The rules for clearance and documents" },
          href: "https://web.hut.ac.ir/web/edu/آیین-نامه-دانش-آموختگان",
          icon: "regulations",
        },
        {
          id: "forms",
          title: { fa: "فرم‌ها", en: "Forms" },
          description: {
            fa: "فرم‌های اداری و آموزشی دانشگاه",
            en: "The university's administrative and academic forms",
          },
          href: "/documents",
          icon: "forms",
        },
      ],
    },
    {
      id: "in-touch",
      title: { fa: "در ارتباط بمانید", en: "Stay in touch" },
      links: [
        {
          id: "linkedin",
          title: { fa: "لینکدین", en: "LinkedIn" },
          description: {
            fa: "صفحه دانشگاه و شبکه دانش‌آموختگان آن",
            en: "The university's page and its alumni network",
          },
          href: "https://www.linkedin.com/school/hamedan-university-of-technology/",
          icon: "network",
        },
        {
          id: "graduate",
          title: { fa: "ادامه تحصیل", en: "Further study" },
          description: { fa: "کارشناسی ارشد و دکترا در دانشگاه", en: "Master's and doctoral study at the university" },
          href: "/offices/graduate",
          icon: "study",
        },
        {
          id: "email",
          title: { fa: "نامه به اداره دانش‌آموختگان", en: "Email the alumni office" },
          description: { fa: "egrad@hut.ac.ir", en: "egrad@hut.ac.ir" },
          href: "mailto:egrad@hut.ac.ir",
          icon: "email",
        },
      ],
    },
  ],
  newsTitle: {
    fa: "خبرهای دانش‌آموختگان",
    en: "Alumni news",
  },
};
