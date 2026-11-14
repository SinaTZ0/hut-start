import { z } from "zod";

import { link, rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Campus Life =====*/
// The Campus Life menu section as a page (`/campus-life`): welfare first, then culture and support, beside the student
// notices. Its links start as the menu's and are the page's own from then on: changing one here leaves the menu alone.
// The notices are the home feed's. Its `<title>` and search description are the registry's (`src/lib/pages.ts`).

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
  /** The first section, its links as numbered cards. */
  lead: linkGroup,
  /** Numbered after the lead, beside the notices. */
  groups: rows({ label: m.content_label_link_groups, row: linkGroup }),
  noticesTitle: text({ label: m.content_label_section_title, max: 80 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "زندگی دانشجویی",
    en: "Student life",
  },
  lede: {
    fa: "خوابگاه، تغذیه، ورزش، کانون‌ها و انجمن‌های علمی و مشاوره؛ هر آنچه برای زندگی دانشجویی در دانشگاه لازم دارید.",
    en: "Housing, dining, sport, clubs and societies, and counselling: everything for student life on campus.",
  },
  lead: {
    id: "welfare",
    title: {
      fa: "رفاه",
      en: "Welfare",
    },
    links: [
      {
        id: "welfare-services",
        title: {
          fa: "خدمات رفاهی",
          en: "Welfare services",
        },
        href: "/offices/welfare",
      },
      {
        id: "dormitories",
        title: {
          fa: "خوابگاه‌ها",
          en: "Dormitories",
        },
        href: "/offices/dorms",
      },
      {
        id: "dining-office",
        title: {
          fa: "اداره تغذیه",
          en: "Dining office",
        },
        href: "/offices/dining",
      },
      {
        id: "physical-education",
        title: {
          fa: "تربیت بدنی",
          en: "Physical education",
        },
        href: "/offices/sports",
      },
    ],
  },
  groups: [
    {
      id: "culture",
      title: {
        fa: "فرهنگی",
        en: "Culture",
      },
      links: [
        {
          id: "cultural-and-arts-clubs",
          title: {
            fa: "کانون‌های فرهنگی و هنری",
            en: "Cultural and arts clubs",
          },
          href: "/offices/clubs",
        },
        {
          id: "scientific-associations",
          title: {
            fa: "انجمن‌های علمی",
            en: "Scientific associations",
          },
          href: "/offices/associations",
        },
        {
          id: "student-organizations",
          title: {
            fa: "تشکل‌های دانشجویی",
            en: "Student organizations",
          },
          href: "/offices/organizations",
        },
        {
          id: "student-publications",
          title: {
            fa: "نشریات دانشجویی",
            en: "Student publications",
          },
          href: "/publications",
        },
      ],
    },
    {
      id: "support",
      title: {
        fa: "پشتیبانی",
        en: "Support",
      },
      links: [
        {
          id: "counseling-center",
          title: {
            fa: "مرکز مشاوره",
            en: "Counseling center",
          },
          href: "/consultation",
        },
        {
          id: "disciplinary-council",
          title: {
            fa: "شورای انضباطی",
            en: "Disciplinary council",
          },
          href: "/offices/discipline",
        },
        {
          id: "students-from-martyrs-and-veterans-families",
          title: {
            fa: "دانشجویان شاهد و ایثارگر",
            en: "Students from martyrs' and veterans' families",
          },
          href: "/offices/shahed",
        },
      ],
    },
  ],
  noticesTitle: {
    fa: "اطلاعیه‌ها",
    en: "Notices",
  },
};
