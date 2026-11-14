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

/*===== Graduate Studies Office =====*/
// Its page (`/offices/graduate`): how to reach it, its systems, what it is, its notices with the rules a student must
// not miss, its files and its staff. Its `<title>`, search description and name in menus are the registry's
// (`src/lib/pages.ts`). Its notices are the archive's «graduate» posts, named in its route; its files are the forms
// library's (`src/orpc/library/`), named here by section.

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
  notices: z.strictObject({ title: sectionTitle() }),
  /**
   * Rules a student must not miss. Beside the notices, untitled; a section of their own under `title` when there are
   * no notices to show.
   */
  notes: z.strictObject({
    title: sectionTitle(),
    items: textList({ label: m.office_edit_label_note, max: 1000, addLabel: m.office_edit_add_note }),
  }),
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
    fa: "اداره تحصیلات تکمیلی",
    en: "Graduate Studies Office",
  },
  lede: {
    fa: "پذیرش، انتخاب استاد راهنما، پروپوزال، دفاع و تسویه حساب دانشجویان کارشناسی ارشد و دکتری.",
    en: "Admission, supervisors, proposals, defences and clearance for master's and doctoral students.",
  },
  contact: {
    phone: null,
    fax: null,
    email: "postgraduate@hut.ac.ir",
    place: null,
    hours: {
      fa: "پاسخ به ایمیل و تماس تلفنی فقط در ساعت اداری.",
      en: "Emails and calls are answered in office hours only.",
    },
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
        id: "national-thesis-registry",
        icon: "thesis",
        title: {
          fa: "سامانه ملی ثبت پایان‌نامه",
          en: "National thesis registry",
        },
        description: {
          fa: "ثبت پروپوزال و پایان‌نامه در ایرانداک",
          en: "Register your proposal and thesis with IranDoc",
        },
        href: "https://sabt.irandoc.ac.ir/",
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
      {
        id: "plagiarism-check",
        icon: "plagiarism",
        title: {
          fa: "سامانه همانندجو",
          en: "Plagiarism check",
        },
        description: {
          fa: "همانندجویی متن پایان‌نامه پیش از دفاع",
          en: "Check your thesis text before the defence",
        },
        href: "https://tik.irandoc.ac.ir/User/Login",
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
    intro: null,
  },
  notices: {
    title: {
      fa: "اطلاعیه‌ها",
      en: "Notices",
    },
  },
  notes: {
    title: {
      fa: "به خاطر داشته باشید",
      en: "Remember",
    },
    items: [
      {
        fa: "درخواست دفاع از پایان‌نامه دست‌کم شش ماه پس از تصویب پروپوزال در شورای تحصیلات تکمیلی پذیرفته می‌شود. تاریخ تصویب در اطلاعات جامع دانشجو در گلستان آمده است.",
        en: "A defence can be requested at least six months after the graduate council approves the proposal. The approval date is in your full record in Golestan.",
      },
      {
        fa: "متن پایان‌نامه باید دست‌کم یک ماه پیش از دفاع آماده باشد و درخواست دفاع، همراه با نتیجه همانندجویی متن کامل، در گلستان ثبت شده باشد.",
        en: "The thesis must be ready at least a month before the defence, with the defence request and the full text's plagiarism report filed in Golestan.",
      },
      {
        fa: "یک هفته پس از پایان حذف و اضافه، انتخاب واحد خود را دوباره بررسی کنید تا از تغییرات احتمالی درس‌ها باخبر شوید.",
        en: "A week after add and drop ends, check your registration again for any changes to your courses.",
      },
      {
        fa: "بدون ارزشیابی استادان، کارت ورود به جلسه امتحان صادر نمی‌شود.",
        en: "Without the teaching evaluation, no exam entry card is issued.",
      },
    ],
  },
  files: ["graduate-guides", "graduate-regulations"],
  people: {
    title: {
      fa: "کارشناسان",
      en: "Staff",
    },
    staff: [
      {
        id: "maryam-moein",
        honorific: null,
        name: {
          fa: "مریم معین",
          en: "Maryam Moein",
        },
        jobTitle: {
          fa: "کارشناس مسئول تحصیلات تکمیلی",
          en: "Graduate studies officer",
        },
        rank: null,
        degree: null,
        phone: "08138411318",
        email: "postgraduate@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
