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

/*===== Student Housing =====*/
// Its page (`/offices/dorms`): how to reach it, its systems and links, what it is and does, its notices, its files and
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
    fa: "اداره خوابگاه‌ها",
    en: "Student Housing",
  },
  lede: {
    fa: "اسکان دانشجویان در خوابگاه‌های خودگردان شهر، و سرویس رفت‌وآمد خوابگاه‌ها.",
    en: "Rooms for students in the city's self-run halls, and the halls' shuttle buses.",
  },
  contact: {
    phone: "08138411427",
    fax: null,
    email: "khabgah@hut.ac.ir",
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
    systems: [],
    linksTitle: {
      fa: "پیوندها",
      en: "Links",
    },
    links: [
      {
        id: "map-of-hamedan",
        icon: "website",
        title: {
          fa: "نقشه همدان",
          en: "Map of Hamedan",
        },
        href: "https://goo.gl/maps/Ddbr4Uv17ZUKVGr7A",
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
  duties: {
    title: {
      fa: "وظایف اداره",
      en: "What the office does",
    },
    items: [
      {
        fa: "اسکان دانشجویان متقاضی خوابگاه (برادران و خواهران) در خوابگاه‌های خودگردان شهر",
        en: "Housing students who ask for a room, men and women, in the city's self-run halls",
      },
      {
        fa: "قرارداد با خوابگاه‌داران غیردولتی برای اسکان و پرداخت کمک‌هزینه دانشجویی",
        en: "Contracting private hall owners for rooms and paying the student subsidy",
      },
      {
        fa: "بازدید مرتب از خوابگاه‌ها و بررسی مشکلات و نیازهای آن‌ها",
        en: "Visiting the halls regularly and looking into their problems and needs",
      },
      {
        fa: "نظارت بر کار مدیران و ناظمان خوابگاه‌ها و اجرای آیین‌نامه‌ها و مقررات",
        en: "Overseeing the halls' managers and wardens, and how the rules are kept",
      },
      {
        fa: "کنترل ورود و خروج دانشجویان خوابگاهی",
        en: "Keeping track of residents coming and going",
      },
      {
        fa: "گزارش ماهانه کار خوابگاه‌ها برای پرداخت کمک‌هزینه",
        en: "Monthly reports on the halls for paying the subsidy",
      },
      {
        fa: "عضویت در شورای نظارت بر خوابگاه‌های خودگردان استان همدان",
        en: "Sitting on Hamedan province's council for self-run halls",
      },
      {
        fa: "همکاری در تسویه حساب دانش‌آموختگان و انصرافی‌ها از خوابگاه",
        en: "Helping graduates and students who leave to clear their rooms",
      },
      {
        fa: "فراهم کردن سرویس رفت‌وآمد روزانه خوابگاه‌ها در چند نوبت، و سرویس اردوها و مراسم دانشجویی",
        en: "Running the halls' daily shuttle several times a day, and buses for trips and events",
      },
    ],
  },
  notices: {
    title: {
      fa: "اطلاعیه‌ها",
      en: "Notices",
    },
  },
  files: ["dorms-files"],
  people: {
    title: {
      fa: "کارشناسان",
      en: "Staff",
    },
    staff: [
      {
        id: "hossein-majidi-borna",
        honorific: null,
        name: {
          fa: "حسین مجیدی برنا",
          en: "Hossein Majidi Borna",
        },
        jobTitle: {
          fa: "کارشناس اداره خوابگاه‌ها",
          en: "Housing officer",
        },
        rank: null,
        degree: {
          fa: "کارشناسی کتابداری و اطلاع‌رسانی",
          en: "BA in library and information science",
        },
        phone: "08138411427",
        email: "khabgah@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
