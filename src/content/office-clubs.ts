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

/*===== Cultural Clubs =====*/
// Its page (`/offices/clubs`): how to reach it, what it is and does, its card lists, its notices and its people. Its
// `<title>`, search description and name in menus are the registry's (`src/lib/pages.ts`).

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
  /** Each a section of its own. */
  lists: rows({
    label: m.content_label_lists,
    row: z.strictObject({
      id: z.string(),
      title: text({ label: m.office_edit_label_list_title, max: NAME_MAX_LENGTH }),
      items: rows({
        label: m.content_label_list_items,
        row: z.strictObject({
          id: z.string(),
          title: text({ label: m.office_edit_label_item_title, max: 300 }),
          text: text({ label: m.office_edit_label_item_text, max: 1000 }).nullable(),
          /** A page of this site or another one; with none, the entry is a plain numbered row. */
          href: link({ label: m.edit_label_link }).nullable(),
        }),
      }),
    }),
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
    fa: "کانون‌های فرهنگی",
    en: "Cultural Clubs",
  },
  lede: {
    fa: "کانون‌های فرهنگی دانشجویی، از شعر و تئاتر تا ایرانگردی و کارآفرینی.",
    en: "The students' cultural clubs, from poetry and theatre to travel and entrepreneurship.",
  },
  contact: {
    phone: "08138411431",
    fax: null,
    email: "farhangi@hut.ac.ir",
    place: null,
    hours: null,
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
        fa: "گردآوری و پیگیری درخواست برنامه‌های کانون‌ها برای طرح در شورای فرهنگی دانشگاه",
        en: "Collecting the clubs' event requests and taking them to the university's cultural council",
      },
      {
        fa: "نظارت بر مجمع عمومی و جلسات شورای مرکزی کانون‌ها",
        en: "Overseeing the clubs' general assemblies and central council meetings",
      },
      {
        fa: "پیگیری عملکرد کانون‌ها و گرفتن گزارش عملکرد از آن‌ها",
        en: "Following the clubs' work and collecting their reports",
      },
      {
        fa: "اجرای دستورالعمل‌های وزارتی کانون‌ها و برنامه‌های قرآنی، جشنواره‌ها و مناسبت‌ها",
        en: "Carrying out the ministry's instructions for clubs, Quran programmes, festivals and occasions",
      },
      {
        fa: "برگزاری و نظارت بر انتخابات شورای مرکزی کانون‌ها",
        en: "Running the elections for the clubs' central council",
      },
      {
        fa: "جلسات فرهنگی و اجرایی با دبیران کانون‌ها",
        en: "Meeting the clubs' secretaries on culture and logistics",
      },
      {
        fa: "تهیه گزارش عملکرد کانون‌ها و فعالیت‌های فرهنگی",
        en: "Reporting on the clubs and the university's cultural work",
      },
    ],
  },
  lists: [
    {
      id: "our-clubs",
      title: {
        fa: "کانون‌های دانشگاه",
        en: "Our clubs",
      },
      items: [
        {
          id: "poetry-and-literature",
          title: {
            fa: "کانون شعر و ادب",
            en: "Poetry and Literature",
          },
          text: null,
          href: null,
        },
        {
          id: "travel",
          title: {
            fa: "کانون ایرانگردی و جهانگردی",
            en: "Travel",
          },
          text: null,
          href: null,
        },
        {
          id: "film-and-photography",
          title: {
            fa: "کانون فیلم و عکس",
            en: "Film and Photography",
          },
          text: null,
          href: null,
        },
        {
          id: "quran-and-etrat",
          title: {
            fa: "کانون قرآن و عترت",
            en: "Quran and Etrat",
          },
          text: null,
          href: null,
        },
        {
          id: "red-crescent",
          title: {
            fa: "کانون هلال احمر",
            en: "Red Crescent",
          },
          text: null,
          href: null,
        },
        {
          id: "health-helpers",
          title: {
            fa: "کانون همیاران سلامت",
            en: "Health Helpers",
          },
          text: null,
          href: null,
        },
        {
          id: "games",
          title: {
            fa: "کانون بازی و سرگرمی",
            en: "Games",
          },
          text: null,
          href: null,
        },
        {
          id: "entrepreneurship-and-skills",
          title: {
            fa: "کانون کارآفرینی و مهارت‌افزایی",
            en: "Entrepreneurship and Skills",
          },
          text: null,
          href: null,
        },
        {
          id: "mahdaviat",
          title: {
            fa: "کانون مهدویت",
            en: "Mahdaviat",
          },
          text: null,
          href: null,
        },
        {
          id: "theatre",
          title: {
            fa: "کانون تئاتر",
            en: "Theatre",
          },
          text: null,
          href: null,
        },
      ],
    },
  ],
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
        id: "somayeh-ghozani",
        honorific: null,
        name: {
          fa: "سمیه قوزانی",
          en: "Somayeh Ghozani",
        },
        jobTitle: {
          fa: "کارشناس کانون‌های فرهنگی",
          en: "Cultural clubs officer",
        },
        rank: null,
        degree: null,
        phone: "08138411431",
        email: "farhangi@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
