import { z } from "zod";

import {
  choice,
  email,
  HONORIFIC_OPTIONS,
  link,
  NAME_MAX_LENGTH,
  phone,
  photo,
  rows,
  text,
  textList,
} from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/lib/university/academic";
import { OFFICE_LINK_ICONS } from "#/lib/university/office-icons";
import { m } from "#/paraglide/messages";

/*===== Dining Office =====*/
// Its page (`/offices/dining`): how to reach it, its systems and links, what it is and does, its notices, its files and
// its people. Its `<title>`, search description and name in menus are the registry's (`src/lib/pages.ts`).
// Its files are the forms library's (`src/orpc/library/`), named here by section.

const sectionTitle = () => text({ label: m.content_label_section_title, max: 80 });

const person = z.strictObject({
  id: z.string(),
  honorific: choice({
    label: m.edit_label_honorific,
    options: HONORIFIC_OPTIONS,
    noneLabel: m.edit_honorific_none,
  }).nullable(),
  name: text({ label: m.department_edit_label_member_name, max: NAME_MAX_LENGTH }),
  jobTitle: text({ label: m.office_edit_label_job_title, max: NAME_MAX_LENGTH }).nullable(),
  rank: choice({
    label: m.department_edit_label_rank,
    options: ACADEMIC_RANKS.map((rank) => ({ value: rank, label: RANK_LABELS[rank] })),
  }).nullable(),
  degree: text({ label: m.office_edit_label_degree, max: NAME_MAX_LENGTH }).nullable(),
  phone: phone({ label: m.department_phone }).nullable(),
  email: email({ label: m.department_email }).nullable(),
  resumeUrl: link({ label: m.office_edit_label_resume }).nullable(),
  photo: photo({ label: m.edit_label_photo }).nullable(),
});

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
    /** Paragraphs separated by a blank line. With none and no duties, the section shows only while editing. */
    intro: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }).nullable(),
  }),
  /** Numbered under the intro, in the same section. */
  duties: z.strictObject({
    title: sectionTitle(),
    items: textList({ label: m.office_edit_label_duty, max: 1000, addLabel: m.office_edit_add_duty }),
  }),
  /** The archive's posts of the category the page names (`NOTICE_CATEGORY` in its slice). */
  notices: z.strictObject({ title: sectionTitle() }),
  /** The forms library's sections shown here, by key; each is a section of the page under its own title. */
  files: z.array(z.string()),
  people: z.strictObject({
    title: sectionTitle(),
    staff: rows({ label: m.content_label_people, row: person }),
  }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "اداره تغذیه",
    en: "Dining Office",
  },
  lede: {
    fa: "ناهار و شام دانشجویی، برنامه هفتگی سلف و رزرو غذا در سامانه تغذیه.",
    en: "Students' lunch and dinner, the refectory's weekly menu, and booking meals in the dining system.",
  },
  contact: {
    phone: "08138411211",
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
        id: "dining-system",
        icon: "system",
        title: {
          fa: "سامانه تغذیه",
          en: "Dining system",
        },
        description: {
          fa: "رزرو غذا و کیف پول",
          en: "Meal booking and wallet",
        },
        href: "http://nutrition.hut.ac.ir/",
      },
    ],
    linksTitle: {
      fa: "پیوندها",
      en: "Links",
    },
    links: [],
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "اداره تغذیه ناهار و شام دانشجویان، ناهار کارکنان و استادان، و غذای مراسم، اردوها و المپیادهای ورزشی را فراهم می‌کند.\n\nفعال‌سازی کارت یکپارچه دانشجویی و تغذیه، ثبت‌نام دانشجویان تازه‌وارد در سامانه، تهیه برنامه غذایی هفتگی، ماهانه و فصلی، آمار هفتگی رزرو غذای دانشجویان خوابگاهی و غیرخوابگاهی، و خرید، تحویل و نگهداری مواد غذایی نیز بر عهده این اداره است.",
      en: "The dining office serves students' lunch and dinner, lunch for staff and faculty, and meals for events, trips and sports competitions.\n\nIt also activates the student and meal card, signs new students up to the dining system, plans the weekly, monthly and seasonal menus, counts the week's bookings for residents and non-residents, and buys, receives and stores the food.",
    },
  },
  duties: {
    title: {
      fa: "وظایف اداره",
      en: "What the office does",
    },
    items: [
      {
        fa: "تهیه، پخت و توزیع غذا بر اساس اصول بهداشتی و ضوابط ابلاغی",
        en: "Preparing, cooking and serving food to the health rules",
      },
      {
        fa: "آموزش کارکنان سلف سرویس و تهیه کارت سلامت آن‌ها",
        en: "Training the refectory's staff and keeping their health cards",
      },
      {
        fa: "آزمایش مواد غذایی خام و پخته",
        en: "Testing raw and cooked food",
      },
      {
        fa: "نظرسنجی غذایی از دانشجویان برای تنظیم برنامه غذایی",
        en: "Asking students about the food to plan the menus",
      },
      {
        fa: "بازدیدهای مستمر و سرزده از سلف سرویس‌ها و مراکز توزیع غذای خوابگاه‌ها",
        en: "Regular unannounced visits to the refectories and the halls' food points",
      },
      {
        fa: "مشاوره تغذیه و برنامه غذایی برای گروه‌های مختلف دانشجویان",
        en: "Nutrition advice and meal plans for different groups of students",
      },
      {
        fa: "ارتقای سامانه اتوماسیون تغذیه",
        en: "Improving the dining system",
      },
    ],
  },
  notices: {
    title: {
      fa: "اطلاعیه‌ها",
      en: "Notices",
    },
  },
  files: ["dining-files"],
  people: {
    title: {
      fa: "کارشناسان",
      en: "Staff",
    },
    staff: [
      {
        id: "hossein-shojaeian",
        honorific: null,
        name: {
          fa: "حسین شجاعیان",
          en: "Hossein Shojaeian",
        },
        jobTitle: {
          fa: "کارشناس اداره تغذیه",
          en: "Dining officer",
        },
        rank: null,
        degree: null,
        phone: "08138411211",
        email: null,
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
