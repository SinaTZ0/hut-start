import { z } from "zod";

import { link, rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== About =====*/
// The About menu section as a page (`/about`): the university in brief, its leaders and how to reach it, beside its
// news. Its links start as the menu's and are the page's own from then on: changing one here leaves the menu alone. The
// news is the home feed's. Its `<title>` and search description are the registry's (`src/lib/pages.ts`).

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
  /** Numbered after the lead, beside the news. */
  groups: rows({ label: m.content_label_link_groups, row: linkGroup }),
  newsTitle: text({ label: m.content_label_section_title, max: 80 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "دانشگاه",
    en: "University",
  },
  lede: {
    fa: "دانشگاه صنعتی همدان، در دامنه الوند، مهندسان آینده را تربیت می‌کند. از اینجا با مدیران دانشگاه، اداره‌ها و راه‌های ارتباط با ما آشنا شوید.",
    en: "Hamedan University of Technology trains tomorrow's engineers below Mount Alvand. Meet its leadership and offices, and find how to reach us.",
  },
  lead: {
    id: "about",
    title: {
      fa: "معرفی",
      en: "About",
    },
    links: [
      {
        id: "faculty-members",
        title: {
          fa: "اعضای هیئت علمی",
          en: "Faculty members",
        },
        href: "/departments",
      },
      {
        id: "former-presidents",
        title: {
          fa: "روسای ادوار دانشگاه",
          en: "Former presidents",
        },
        href: "/offices/president#office-former",
      },
      {
        id: "international-cooperation",
        title: {
          fa: "همکاری‌های علمی بین‌المللی",
          en: "International cooperation",
        },
        href: "/offices/international",
      },
    ],
  },
  groups: [
    {
      id: "leadership",
      title: {
        fa: "مدیریت",
        en: "Leadership",
      },
      links: [
        {
          id: "president",
          title: {
            fa: "رئیس دانشگاه",
            en: "President",
          },
          href: "/offices/president",
        },
        {
          id: "vice-president-for-education-and-research",
          title: {
            fa: "معاونت آموزشی و پژوهشی",
            en: "Vice President for Education and Research",
          },
          href: "/offices/vp-education",
        },
        {
          id: "vice-president-for-student-and-cultural-affairs",
          title: {
            fa: "معاونت دانشجویی و فرهنگی",
            en: "Vice President for Student and Cultural Affairs",
          },
          href: "/offices/vp-student-affairs",
        },
        {
          id: "vice-president-for-administration-and-finance",
          title: {
            fa: "معاونت اداری و مالی",
            en: "Vice President for Administration and Finance",
          },
          href: "/offices/vp-admin",
        },
        {
          id: "board-of-trustees",
          title: {
            fa: "هیئت امنا",
            en: "Board of Trustees",
          },
          href: "https://omana.basu.ac.ir/",
        },
      ],
    },
    {
      id: "contact",
      title: {
        fa: "ارتباط",
        en: "Contact",
      },
      links: [
        {
          id: "contact-us",
          title: {
            fa: "تماس با ما",
            en: "Contact us",
          },
          href: "/contact",
        },
        {
          id: "phone-directory",
          title: {
            fa: "دفترچه تلفن",
            en: "Phone directory",
          },
          href: "/phonebook",
        },
        {
          id: "public-relations",
          title: {
            fa: "روابط عمومی",
            en: "Public relations",
          },
          href: "/offices/public-relations",
        },
        {
          id: "news-and-notices",
          title: {
            fa: "اخبار و اطلاعیه‌ها",
            en: "News and notices",
          },
          href: "/news",
        },
        {
          id: "faculty-recruitment",
          title: {
            fa: "جذب هیئت علمی",
            en: "Faculty recruitment",
          },
          href: "/offices/recruitment",
        },
      ],
    },
  ],
  newsTitle: {
    fa: "اخبار دانشگاه",
    en: "University news",
  },
};
