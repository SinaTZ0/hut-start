import { z } from "zod";

import { link, rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Research =====*/
// The Research menu section as a page (`/research`): the departments' labs and the central lab first, then the research
// and technology offices, beside the industry and incubator notices. The labs' cards and names are the registry's. Its
// links start as the menu's and are the page's own from then on. Its `<title>` and search description are the
// registry's (`src/lib/pages.ts`).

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
  labsTitle: text({ label: m.content_label_section_title, max: 80 }),
  /** The card under the departments' labs. It leads to `/offices/central-lab`. */
  centralLab: z.strictObject({
    title: text({ label: m.content_label_link_title, max: 120 }),
    description: text({ label: m.content_label_link_text, max: 200 }).nullable(),
  }),
  /** Numbered after the labs, beside the notices. */
  groups: rows({ label: m.content_label_link_groups, row: linkGroup }),
  noticesTitle: text({ label: m.content_label_section_title, max: 80 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "پژوهش و فناوری",
    en: "Research and technology",
  },
  lede: {
    fa: "آزمایشگاه‌های گروه‌ها، آزمایشگاه مرکزی، مرکز رشد و نشریه علمی دانشگاه؛ پژوهش و فناوری در دانشگاه صنعتی همدان.",
    en: "The departments' labs, the central lab, the incubator and the university's journal: research and technology at Hamedan University of Technology.",
  },
  labsTitle: {
    fa: "آزمایشگاه‌های گروه‌ها",
    en: "Department laboratories",
  },
  centralLab: {
    title: {
      fa: "آزمایشگاه مرکزی",
      en: "Central laboratory",
    },
    description: {
      fa: "خدمات آزمایشگاهی برای پژوهشگران و صنعت",
      en: "Laboratory services for researchers and industry",
    },
  },
  groups: [
    {
      id: "research",
      title: {
        fa: "پژوهش",
        en: "Research",
      },
      links: [
        {
          id: "research-affairs",
          title: {
            fa: "امور پژوهشی",
            en: "Research affairs",
          },
          href: "/offices/research-affairs",
        },
        {
          id: "journal",
          title: {
            fa: "نشریه انرژی پایدار و هوش مصنوعی",
            en: "Journal of Sustainable Energy and Artificial Intelligence",
          },
          href: "https://enai.hut.ac.ir/",
        },
        {
          id: "university-press",
          title: {
            fa: "اداره انتشارات",
            en: "University press",
          },
          href: "/offices/press",
        },
        {
          id: "central-library",
          title: {
            fa: "کتابخانه مرکزی",
            en: "Central library",
          },
          href: "/offices/library",
        },
      ],
    },
    {
      id: "technology-and-industry",
      title: {
        fa: "فناوری و صنعت",
        en: "Technology and industry",
      },
      links: [
        {
          id: "technology-and-entrepreneurship-incubator",
          title: {
            fa: "مرکز رشد، فناوری و کارآفرینی",
            en: "Technology and entrepreneurship incubator",
          },
          href: "/offices/incubator",
        },
        {
          id: "industry-liaison-office",
          title: {
            fa: "دفتر ارتباط با صنعت",
            en: "Industry liaison office",
          },
          href: "/offices/industry",
        },
        {
          id: "central-laboratory",
          title: {
            fa: "آزمایشگاه مرکزی",
            en: "Central laboratory",
          },
          href: "/offices/central-lab",
        },
      ],
    },
  ],
  noticesTitle: {
    fa: "اطلاعیه‌ها",
    en: "Notices",
  },
};
