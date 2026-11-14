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

/*===== Shahed and Isargar Student Affairs =====*/
// Its page (`/offices/shahed`): how to reach it, what it is and does with its head beside that, its notices and its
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
  /** Beside the intro when there is one; otherwise first among the staff. */
  head: person.nullable(),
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
    fa: "اداره امور دانشجویان شاهد و ایثارگر",
    en: "Shahed and Isargar Student Affairs",
  },
  lede: {
    fa: "پیگیری امور تحصیلی، فرهنگی و رفاهی دانشجویان شاهد و ایثارگر.",
    en: "Academic, cultural and welfare support for the children of martyrs and veterans.",
  },
  contact: {
    phone: "08138411226",
    fax: null,
    email: null,
    place: {
      fa: "ساختمان فرشچیان، طبقه سوم",
      en: "Farshchian building, third floor",
    },
    hours: null,
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "اداره امور دانشجویان شاهد و ایثارگر دانشگاه در مهر ۱۳۸۸ با هدف ارتقای سطح علمی و فرهنگی دانشجویان شاهد و ایثارگر و ترویج فرهنگ ایثار و شهادت به کار خود را آغاز کرد.",
      en: "The office opened in autumn 2009 to raise the academic and cultural standing of students from martyrs' and veterans' families, and to keep the culture of sacrifice alive.",
    },
  },
  duties: {
    title: {
      fa: "وظایف اداره",
      en: "What the office does",
    },
    items: [
      {
        fa: "رسیدگی به همه امور تحصیلی دانشجویان شاهد و ایثارگر، از مشکلات آموزشی تا فرهنگی و رفاهی",
        en: "Handling every academic matter of these students, from teaching to cultural and welfare problems",
      },
      {
        fa: "برنامه‌ریزی برای تقویت بنیه علمی و بهبود وضعیت آموزشی، پژوهشی، فرهنگی و رفاهی آنان",
        en: "Planning to strengthen their studies and their academic, research, cultural and welfare standing",
      },
      {
        fa: "تعیین استاد مشاور برای گروه‌های درسی مختلف",
        en: "Assigning academic advisers across the departments",
      },
      {
        fa: "برنامه‌ریزی امور فرهنگی دانشجویان شاهد و ایثارگر",
        en: "Planning cultural activities for these students",
      },
      {
        fa: "نظارت بر اجرای آیین‌نامه‌های آموزشی مربوط به این دانشجویان در دانشگاه",
        en: "Overseeing the education regulations that apply to them",
      },
      {
        fa: "پیگیری روند تحصیلی دانشجویان و گزارش آن به مراجع مربوط",
        en: "Following each student's progress and reporting it to the bodies concerned",
      },
      {
        fa: "پیگیری مشکلات دانشجویان در شوراهای آموزشی، فرهنگی و دیگر نهادهای دانشگاه",
        en: "Taking their problems to the university's education and cultural councils and other bodies",
      },
      {
        fa: "برنامه‌ریزی برای ترویج فرهنگ ایثار و شهادت و بزرگداشت مقام شهدا و ایثارگران",
        en: "Programmes that honour martyrs and veterans",
      },
      {
        fa: "تنظیم برنامه سالانه و گزارش عملکرد سالانه برای ریاست دانشگاه و وزارت علوم",
        en: "The yearly plan and the yearly report to the president and the Ministry of Science",
      },
    ],
  },
  head: {
    id: "seyed-mohammad-azimi",
    honorific: "doctor",
    name: {
      fa: "سید محمد عظیمی",
      en: "Seyed Mohammad Azimi",
    },
    jobTitle: {
      fa: "مدیر امور دانشجویان شاهد و ایثارگر",
      en: "Head of the office",
    },
    rank: null,
    degree: null,
    phone: "08138411226",
    email: "azimismpe@gmail.com",
    resumeUrl: null,
    photo: null,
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
        id: "mostafa-soleimani-farokh",
        honorific: null,
        name: {
          fa: "مصطفی سلیمانی فرخ",
          en: "Mostafa Soleimani Farokh",
        },
        jobTitle: {
          fa: "مسئول دفتر",
          en: "Office manager",
        },
        rank: null,
        degree: null,
        phone: "08138411311",
        email: null,
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
