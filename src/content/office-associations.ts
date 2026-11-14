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

/*===== Scientific Associations =====*/
// Its page (`/offices/associations`): how to reach it, what it is and does, its card lists, its notices and its people.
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
    fa: "انجمن‌های علمی",
    en: "Scientific Associations",
  },
  lede: {
    fa: "انجمن‌های علمی دانشجویی هر رشته: کلاس‌ها، نشست‌ها، بازدیدها و نشریه‌های علمی.",
    en: "The student scientific associations of each field: classes, talks, visits and their journals.",
  },
  contact: {
    phone: "08138411428",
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
    intro: {
      fa: "انجمن‌های علمی دانشجویی متناسب با رشته‌های تحصیلی فعالیت می‌کنند. تقویت نشاط علمی دانشجویان، حمایت از پژوهش و فعالیت‌های جمعی و خودجوش آنان، و همراهی دانشجویان مستعد در بالندگی علمی و فرهنگی دانشگاه از اهداف آن‌هاست.\n\nبستر شکوفایی استعدادها، نهادینه کردن فعالیت‌های فوق‌برنامه علمی، مشارکت و رقابت در فعالیت‌های علمی جمعی و ارتباط با استادان، شناسایی دانشجویان نخبه، پیوند دانشگاه با جامعه، برگزاری گردهمایی‌های علمی و انتشار کتاب و نشریه کار این انجمن‌هاست.",
      en: "Each field has its student scientific association. They keep science lively among students, back their research and the projects they start themselves, and help able students grow the university's scientific and cultural life.\n\nThey give talent room to show, make extracurricular science a habit, get students working and competing together and closer to their teachers, find the strongest students, link the university with the wider community, hold scientific meetings, and publish books and journals.",
    },
  },
  duties: {
    title: {
      fa: "وظایف اداره",
      en: "What the office does",
    },
    items: [
      {
        fa: "نظارت بر کار انجمن‌های علمی و تشکل‌های دانشجویی بر اساس آیین‌نامه‌ها",
        en: "Overseeing the associations and student groups under their regulations",
      },
      {
        fa: "ارتباط مستمر با دبیران انجمن‌ها و ارتباط آنان با استادان مشاور",
        en: "Keeping in touch with the associations' secretaries and linking them with their faculty advisers",
      },
      {
        fa: "پیگیری درخواست برنامه‌ها (بازدید علمی، همایش، نشست، دوره آموزشی و مسابقه) و گرفتن مجوز آن‌ها",
        en: "Following up requests for visits, conferences, talks, courses and competitions, and getting them approved",
      },
      {
        fa: "پیگیری بیمه‌نامه دانشجویی برای اردوها و بازدیدهای علمی",
        en: "Arranging student insurance for trips and visits",
      },
      {
        fa: "نگهداری وسایل و اموال انجمن‌ها و تشکل‌ها",
        en: "Looking after the associations' equipment and property",
      },
      {
        fa: "برنامه‌های قرآنی و جشنواره‌های قرآن و عترت در دانشگاه، استان و کشور",
        en: "Quran programmes and festivals at university, provincial and national level",
      },
    ],
  },
  lists: [
    {
      id: "our-associations",
      title: {
        fa: "انجمن‌های علمی دانشگاه",
        en: "Our associations",
      },
      items: [
        {
          id: "electrical-engineering-association",
          title: {
            fa: "انجمن علمی مهندسی برق",
            en: "Electrical Engineering Association",
          },
          text: null,
          href: null,
        },
        {
          id: "mechanical-engineering-association",
          title: {
            fa: "انجمن علمی مهندسی مکانیک",
            en: "Mechanical Engineering Association",
          },
          text: null,
          href: null,
        },
        {
          id: "chemical-engineering-association",
          title: {
            fa: "انجمن علمی مهندسی شیمی",
            en: "Chemical Engineering Association",
          },
          text: null,
          href: null,
        },
        {
          id: "computer-engineering-association",
          title: {
            fa: "انجمن علمی مهندسی کامپیوتر",
            en: "Computer Engineering Association",
          },
          text: null,
          href: null,
        },
        {
          id: "materials-engineering-association",
          title: {
            fa: "انجمن علمی مهندسی مواد",
            en: "Materials Engineering Association",
          },
          text: null,
          href: null,
        },
        {
          id: "biomedical-engineering-association",
          title: {
            fa: "انجمن علمی مهندسی پزشکی",
            en: "Biomedical Engineering Association",
          },
          text: null,
          href: null,
        },
        {
          id: "mining-engineering-association",
          title: {
            fa: "انجمن علمی مهندسی معدن",
            en: "Mining Engineering Association",
          },
          text: null,
          href: null,
        },
        {
          id: "robotics-association",
          title: {
            fa: "انجمن علمی مهندسی رباتیک",
            en: "Robotics Association",
          },
          text: null,
          href: null,
        },
        {
          id: "catalysis-and-nano-chemistry",
          title: {
            fa: "انجمن علمی شیمی کاتالیست و نانو",
            en: "Catalysis and Nano Chemistry Association",
          },
          text: null,
          href: null,
        },
        {
          id: "energy-systems-engineering-association",
          title: {
            fa: "انجمن علمی مهندسی سیستم‌های انرژی",
            en: "Energy Systems Engineering Association",
          },
          text: null,
          href: null,
        },
        {
          id: "ieee-student-branch",
          title: {
            fa: "شاخه دانشجویی IEEE",
            en: "IEEE Student Branch",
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
        id: "meysam-pilehvarian",
        honorific: null,
        name: {
          fa: "میثم پیله‌وریان",
          en: "Meysam Pilehvarian",
        },
        jobTitle: {
          fa: "کارشناس انجمن‌های علمی",
          en: "Scientific associations officer",
        },
        rank: null,
        degree: {
          fa: "کارشناسی ارشد",
          en: "Master's degree",
        },
        phone: "08138411428",
        email: "farhangi@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
