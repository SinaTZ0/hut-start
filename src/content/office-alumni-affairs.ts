import { z } from "zod";

import { choice, email, HONORIFIC_OPTIONS, link, NAME_MAX_LENGTH, phone, photo, rows, text } from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/lib/university/academic";
import { OFFICE_LINK_ICONS } from "#/lib/university/office-icons";
import { m } from "#/paraglide/messages";

/*===== Admissions and Alumni Office =====*/
// Its page (`/offices/alumni-affairs`): how to reach it, its systems and links, what it is, its notices and its people.
// Its `<title>`, search description and name in menus are the registry's (`src/lib/pages.ts`).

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
    /** Paragraphs separated by a blank line. With none, the section shows only while editing. */
    intro: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }).nullable(),
  }),
  /** The archive's posts of the category the page names (`NOTICE_CATEGORY` in its slice). */
  notices: z.strictObject({ title: sectionTitle() }),
  people: z.strictObject({
    title: sectionTitle(),
    staff: rows({ label: m.content_label_people, row: person }),
  }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "اداره پذیرش و دانش‌آموختگان",
    en: "Admissions and Alumni Office",
  },
  lede: {
    fa: "ثبت‌نام و پرونده دانشجویان تازه‌وارد، تسویه حساب، و صدور دانشنامه و ریزنمرات.",
    en: "Enrolment and records for new students, clearance, and degree certificates and transcripts.",
  },
  contact: {
    phone: null,
    fax: null,
    email: "egrad@hut.ac.ir",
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
        id: "sajad",
        icon: "certificate",
        title: {
          fa: "سامانه سجاد",
          en: "Sajad",
        },
        description: {
          fa: "تأیید مدرک و خدمات وزارت علوم",
          en: "Degree verification and Ministry services",
        },
        href: "https://portal.saorg.ir/",
      },
      {
        id: "golestan",
        icon: "system",
        title: {
          fa: "سامانه گلستان",
          en: "Golestan",
        },
        description: {
          fa: "انتخاب واحد، نمره‌ها و درخواست‌ها",
          en: "Registration, grades and requests",
        },
        href: "https://golestan.hut.ac.ir/",
      },
    ],
    linksTitle: {
      fa: "پیوندها",
      en: "Links",
    },
    links: [
      {
        id: "national-organization-of-educational",
        icon: "website",
        title: {
          fa: "سازمان سنجش آموزش کشور",
          en: "National Organization of Educational Testing",
        },
        href: "https://www.sanjesh.org/",
      },
      {
        id: "regulations-and-instructions",
        icon: "regulations",
        title: {
          fa: "آیین‌نامه‌ها و دستورالعمل‌ها",
          en: "Regulations and instructions",
        },
        href: "https://web.hut.ac.ir/web/edu/آیین-نامه-دانش-آموختگان",
      },
      {
        id: "guides",
        icon: "guide",
        title: {
          fa: "فایل‌های راهنما",
          en: "Guides",
        },
        href: "https://web.hut.ac.ir/web/edu/فایل-های-راهنما",
      },
      {
        id: "forms",
        icon: "list",
        title: {
          fa: "دانلود فرم‌ها",
          en: "Forms",
        },
        href: "https://hut.ac.ir/web/edu/دانلود-فرم",
      },
    ],
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "ثبت‌نام و تشکیل پرونده در آغاز ورود به دانشگاه، تکمیل پرونده تحصیلی، تسویه حساب دانش‌آموختگان، معرفی دانش‌آموختگان مشمول به نظام وظیفه، صدور مدارک دانش‌آموختگی (دانشنامه، گواهی موقت، ریزنمرات فارسی و انگلیسی و گواهی رتبه)، تعیین دانش‌آموختگان ممتاز و صدور تأییدیه تحصیلی به درخواست مراجع مختلف بر عهده این اداره است.",
      en: "This office enrols new students and opens their records, keeps those records complete, clears graduates, refers graduates due for military service, issues graduation documents (degree certificate, provisional certificate, transcripts in Persian and English, and rank certificates), names the top graduates, and confirms degrees at the request of other bodies.",
    },
  },
  notices: {
    title: {
      fa: "اطلاعیه‌ها",
      en: "Notices",
    },
  },
  people: {
    title: {
      fa: "کارشناسان",
      en: "Staff",
    },
    staff: [
      {
        id: "alireza-saraghi",
        honorific: null,
        name: {
          fa: "علیرضا سراقی",
          en: "Alireza Saraghi",
        },
        jobTitle: {
          fa: "کارشناس مسئول امور دانش‌آموختگان",
          en: "Senior alumni officer",
        },
        rank: null,
        degree: null,
        phone: "08138411424",
        email: "egrad@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
      {
        id: "hossein-khodabakhshian",
        honorific: null,
        name: {
          fa: "حسین خدابخشیان",
          en: "Hossein Khodabakhshian",
        },
        jobTitle: {
          fa: "کارشناس دبیرخانه و بایگانی دانش‌آموختگان",
          en: "Alumni records officer",
        },
        rank: null,
        degree: null,
        phone: "08138411425",
        email: null,
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
