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

/*===== Student Organisations =====*/
// Its page (`/offices/organizations`): how to reach it, what it is and does, its card lists, its notices and its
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
    fa: "تشکل‌های دانشجویی",
    en: "Student Organisations",
  },
  lede: {
    fa: "هیئت‌های دانشجویی، بسیج دانشجویی و نمازخانه دانشگاه.",
    en: "The student religious circles, the Basij, and the university's prayer hall.",
  },
  contact: {
    phone: "08138411427",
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
        fa: "هماهنگی امور نمازخانه دانشگاه و اقامه نماز",
        en: "Running the university's prayer hall and its prayers",
      },
    ],
  },
  lists: [
    {
      id: "the-organisations",
      title: {
        fa: "تشکل‌ها",
        en: "The organisations",
      },
      items: [
        {
          id: "fatemiyoun-student-circle",
          title: {
            fa: "هیئت دانشجویی فاطمیون",
            en: "Fatemiyoun student circle",
          },
          text: {
            fa: "از سال ۱۳۸۹ فعال است و مراسم سوگواری و جشن مناسبت‌های مذهبی و هیئت هفتگی برگزار می‌کند.",
            en: "Active since 2010, it holds mourning and celebration ceremonies on religious occasions and a weekly gathering.",
          },
          href: null,
        },
        {
          id: "allameh-tabatabaei-student-circle",
          title: {
            fa: "هیئت دانشجویی علامه طباطبایی",
            en: "Allameh Tabatabaei student circle",
          },
          text: {
            fa: "هیئت دانشجویی دیگر دانشگاه، به نام علامه طباطبایی.",
            en: "The university's other student circle, named after Allameh Tabatabaei.",
          },
          href: null,
        },
        {
          id: "student-basij",
          title: {
            fa: "بسیج دانشجویی",
            en: "Student Basij",
          },
          text: {
            fa: "سال ۱۳۸۷ در دو حوزه برادران و خواهران تأسیس شد و دوره‌ها، اردوها، یادواره‌ها، همایش‌ها و مسابقه‌های فرهنگی، علمی و دفاعی برگزار می‌کند.",
            en: "Founded in 2008 with a men's and a women's branch, it runs cultural, scientific and defence courses, trips, commemorations, conferences and competitions.",
          },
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
        id: "mahmoud-rabeti-ranjbar",
        honorific: null,
        name: {
          fa: "محمود رابطی رنجبر",
          en: "Mahmoud Rabeti Ranjbar",
        },
        jobTitle: {
          fa: "کارشناس تشکل‌های دانشجویی",
          en: "Student organisations officer",
        },
        rank: null,
        degree: null,
        phone: "08138411427",
        email: "farhangi@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
