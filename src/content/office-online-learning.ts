import { z } from "zod";

import { email, link, NAME_MAX_LENGTH, phone, rows, text } from "#/lib/content/field";
import { OFFICE_LINK_ICONS } from "#/lib/university/office-icons";
import { m } from "#/paraglide/messages";

/*===== Online Learning =====*/
// Its page (`/offices/online-learning`): how to reach it, its systems and links, what it is and its notices. Its
// `<title>`, search description and name in menus are the registry's (`src/lib/pages.ts`).

const sectionTitle = () => text({ label: m.content_label_section_title, max: 80 });

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  /** The lines under the heading; each hides when empty. */
  contact: z.strictObject({
    phone: phone({ label: m.department_phone }).nullable(),
    fax: phone({ label: m.office_fax }).nullable(),
    email: email({ label: m.office_email_label }).nullable(),
    place: text({ label: m.office_place, max: 300 }).nullable(),
    hours: text({ label: m.office_hours, max: 300 }).nullable(),
  }),
  tools: z.strictObject({
    title: sectionTitle(),
    /** The systems a person signs in to, on the desk; each says what it's for. */
    systemsTitle: sectionTitle(),
    systems: rows({
      label: m.office_tools_systems,
      row: z.strictObject({
        id: z.string(),
        icon: z.enum(OFFICE_LINK_ICONS),
        title: text({ label: m.office_edit_label_link_title, max: NAME_MAX_LENGTH }),
        description: text({ label: m.office_edit_label_link_description, max: 500 }),
        href: link({ label: m.edit_label_link, required: true }),
      }),
    }),
    linksTitle: sectionTitle(),
    links: rows({
      label: m.office_tools_links,
      row: z.strictObject({
        id: z.string(),
        icon: z.enum(OFFICE_LINK_ICONS),
        title: text({ label: m.office_edit_label_link_title, max: NAME_MAX_LENGTH }),
        href: link({ label: m.edit_label_link, required: true }),
      }),
    }),
  }),
  about: z.strictObject({
    title: sectionTitle(),
    /** Paragraphs separated by a blank line. With none, the section shows only while editing. */
    intro: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }).nullable(),
  }),
  /** The archive's posts of the category the page names (`NOTICE_CATEGORY` in its slice). */
  notices: z.strictObject({ title: sectionTitle() }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "آموزش مجازی",
    en: "Online Learning",
  },
  lede: {
    fa: "درس‌افزار برای درس‌های آفلاین و سامانه کلاس‌های آنلاین، با راهنمای استفاده برای دانشجویان و استادان.",
    en: "Courseware for offline courses and the online classroom, with guides for students and teachers.",
  },
  contact: {
    phone: null,
    fax: null,
    email: null,
    place: null,
    hours: null,
  },
  tools: {
    title: {
      fa: "سامانه‌ها و پیوندها",
      en: "Systems and links",
    },
    systemsTitle: {
      fa: "سامانه‌ها",
      en: "Systems",
    },
    systems: [
      {
        id: "courseware",
        icon: "courseware",
        title: {
          fa: "درس‌افزار",
          en: "Courseware",
        },
        description: {
          fa: "آموزش مجازی آفلاین: جزوه، تمرین و آزمون",
          en: "Offline learning: notes, assignments, quizzes",
        },
        href: "https://ec.hut.ac.ir/",
      },
      {
        id: "online-classes",
        icon: "classroom",
        title: {
          fa: "کلاس‌های آنلاین",
          en: "Online classes",
        },
        description: {
          fa: "آموزش مجازی آنلاین: کلاس‌های زنده",
          en: "Online learning: live classes",
        },
        href: "http://lms.hut.ac.ir/",
      },
    ],
    linksTitle: {
      fa: "پیوندها",
      en: "Links",
    },
    links: [
      {
        id: "guide-to-the-online",
        icon: "guide",
        title: {
          fa: "راهنمای سامانه آموزش مجازی آنلاین",
          en: "Guide to the online classroom",
        },
        href: "https://hut.ac.ir/fa/web/hut/-/-9-11",
      },
      {
        id: "virtual-classes-for-teachers",
        icon: "guide",
        title: {
          fa: "کلاس‌های مجازی، ویژه استادان",
          en: "Virtual classes, for teachers",
        },
        href: "https://hut.ac.ir/fa/web/hut/-/-9-10",
      },
      {
        id: "online-classroom-faq",
        icon: "guide",
        title: {
          fa: "پرسش و پاسخ سامانه آنلاین",
          en: "Online classroom FAQ",
        },
        href: "https://hut.ac.ir/fa/web/hut/-/-194",
      },
    ],
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: null,
  },
  notices: {
    title: {
      fa: "اطلاعیه‌ها",
      en: "Notices",
    },
  },
};
