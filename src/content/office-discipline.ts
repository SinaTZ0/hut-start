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
import { ACADEMIC_RANKS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Disciplinary Council =====*/
// Its page (`/offices/discipline`): how to reach it, what it is and does, its notices, its files and its people. Its
// `<title>`, search description and name in menus are the registry's (`src/lib/pages.ts`).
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
    fa: "شورای انضباطی",
    en: "Disciplinary Council",
  },
  lede: {
    fa: "رسیدگی به تخلفات و شکایات دانشجویی، و آشنایی با قوانین انضباطی.",
    en: "Student misconduct and complaints, and the disciplinary rules.",
  },
  contact: {
    phone: "08138411436",
    fax: null,
    email: "st.shora@hut.ac.ir",
    place: null,
    hours: null,
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "شورای انضباطی دانشجویان تنها مرجع صالح دانشگاه برای رسیدگی به تخلفات و شکایات دانشجویی است. این شورا، افزون بر رسیدگی به تخطی از منش دانشجویی، می‌کوشد از هر برخورد تحقیرآمیز، حتی در جایی که تخلف ثابت شده است، جلوگیری کند.\n\nدبیر شورای انضباطی بدوی، طبق روند زیر، کارهای لازم برای تشکیل پرونده و طرح موضوع در جلسات شورا را انجام می‌دهد.",
      en: "The disciplinary council is the only body at the university that may hear student misconduct and complaints. Besides hearing breaches of student conduct, it takes care that no student is treated with contempt, even when an offence is proven.\n\nThe secretary of the first-instance council prepares each case and brings it before the council, as follows.",
    },
  },
  duties: {
    title: {
      fa: "وظایف اداره",
      en: "What the office does",
    },
    items: [
      {
        fa: "ثبت شکایت و گزارش",
        en: "Recording the complaint or report",
      },
      {
        fa: "بررسی انطباق شکایت با مواد ۱ تا ۸ شیوه‌نامه اجرایی رسیدگی به تخلفات دانشجویان",
        en: "Checking it against articles 1 to 8 of the procedure for student misconduct",
      },
      {
        fa: "گردآوری و اعتبارسنجی مستندات تخلف",
        en: "Gathering and checking the evidence",
      },
      {
        fa: "احضار دانشجو، تفهیم اتهام، مصاحبه حضوری و گرفتن دفاعیات",
        en: "Summoning the student, explaining the charge, and hearing their defence in person",
      },
      {
        fa: "طرح موضوع در جلسه شورای انضباطی و تنظیم صورت‌جلسه",
        en: "Bringing the case to the council and writing the minutes",
      },
      {
        fa: "نگهداری و امانت‌داری پرونده‌های انضباطی",
        en: "Keeping the case files safe and confidential",
      },
      {
        fa: "پیگیری مصوبات و درخواست‌های شورای انضباطی مرکزی",
        en: "Following up the central council's decisions and requests",
      },
      {
        fa: "ابلاغ احکام بدوی به دانشجو و احکام قطعی به بخش‌های مرتبط دانشگاه",
        en: "Notifying the student of first-instance rulings, and the university's offices of final ones",
      },
      {
        fa: "پاک کردن آثار احکام از پرونده دانشجو طبق شیوه‌نامه",
        en: "Clearing rulings from the student's record as the procedure allows",
      },
    ],
  },
  notices: {
    title: {
      fa: "اطلاعیه‌ها",
      en: "Notices",
    },
  },
  files: ["discipline-files"],
  people: {
    title: {
      fa: "کارشناسان",
      en: "Staff",
    },
    staff: [
      {
        id: "maryam-reshadi",
        honorific: null,
        name: {
          fa: "مریم رشادی",
          en: "Maryam Reshadi",
        },
        jobTitle: {
          fa: "دبیر شورای انضباطی",
          en: "Secretary of the disciplinary council",
        },
        rank: null,
        degree: {
          fa: "کارشناسی ارشد فقه و مبانی حقوق اسلامی",
          en: "MA in Islamic jurisprudence and law",
        },
        phone: "08138411436",
        email: "st.shora@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
