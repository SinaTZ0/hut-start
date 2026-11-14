import { z } from "zod";

import { choice, email, HONORIFIC_OPTIONS, link, NAME_MAX_LENGTH, phone, photo, rows, text } from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/lib/university/academic";
import { OFFICE_LINK_ICONS } from "#/lib/university/office-icons";
import { m } from "#/paraglide/messages";

/*===== Academic Services Office =====*/
// Its page (`/offices/academic-services`): how to reach it, its systems and links, what it is, its notices and its
// people. Its `<title>`, search description and name in menus are the registry's (`src/lib/pages.ts`).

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
    fa: "اداره امور خدمات آموزشی",
    en: "Academic Services Office",
  },
  lede: {
    fa: "انتخاب واحد، کلاس‌ها، امتحانات و پرونده آموزشی دانشجویان کارشناسی.",
    en: "Registration, classes, exams and the academic records of undergraduate students.",
  },
  contact: {
    phone: null,
    fax: null,
    email: "edu@hut.ac.ir",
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
      {
        id: "online-classes",
        icon: "classroom",
        title: {
          fa: "کلاس‌های آنلاین",
          en: "Online classes",
        },
        description: {
          fa: "ورود به کلاس‌های مجازی (ادوبی کانکت)",
          en: "Join virtual classes (Adobe Connect)",
        },
        href: "http://lms.hut.ac.ir/",
      },
      {
        id: "courseware",
        icon: "courseware",
        title: {
          fa: "درس‌افزار",
          en: "Courseware",
        },
        description: {
          fa: "جزوه، تمرین و آزمون درس‌ها",
          en: "Course notes, assignments and quizzes",
        },
        href: "https://ec.hut.ac.ir/",
      },
    ],
    linksTitle: {
      fa: "پیوندها",
      en: "Links",
    },
    links: [
      {
        id: "regulations-and-rules",
        icon: "regulations",
        title: {
          fa: "آیین‌نامه‌ها، مقررات و شیوه‌نامه‌ها",
          en: "Regulations and rules",
        },
        href: "https://web.hut.ac.ir/web/edu/آیین-نامه-و-مقررات-و-شیوه-نامه",
      },
      {
        id: "procedures-and-guides",
        icon: "guide",
        title: {
          fa: "فرایندها و فایل‌های راهنما",
          en: "Procedures and guides",
        },
        href: "https://web.hut.ac.ir/web/edu/فرآیندها-و-فایل‌های-راهنما",
      },
      {
        id: "academic-calendar",
        icon: "calendar",
        title: {
          fa: "تقویم آموزشی",
          en: "Academic calendar",
        },
        href: "/calendar",
      },
      {
        id: "common-golestan-reports",
        icon: "list",
        title: {
          fa: "گزارش‌ها و پردازش‌های پرکاربرد گلستان",
          en: "Common Golestan reports",
        },
        href: "https://web.hut.ac.ir/web/edu/گزارش-پرکاربرد",
      },
      {
        id: "curricula-and-eight-term",
        icon: "list",
        title: {
          fa: "سرفصل رشته‌ها و برنامه هشت‌ترمی",
          en: "Curricula and eight-term plans",
        },
        href: "https://web.hut.ac.ir/web/edu/سرفصل-رشته-ها",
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
  people: {
    title: {
      fa: "کارشناسان",
      en: "Staff",
    },
    staff: [
      {
        id: "ms-hosseini",
        honorific: null,
        name: {
          fa: "خانم حسینی",
          en: "Ms Hosseini",
        },
        jobTitle: {
          fa: "کارشناس مسئول آموزش",
          en: "Senior academic officer",
        },
        rank: null,
        degree: null,
        phone: "08138411320",
        email: "edu@hut.ac.ir",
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
          fa: "دبیرخانه آموزش",
          en: "Academic secretariat",
        },
        rank: null,
        degree: null,
        phone: "08138411407",
        email: null,
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
