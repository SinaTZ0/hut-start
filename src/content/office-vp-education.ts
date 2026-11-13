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

/*===== Vice-Presidency for Education and Research =====*/
// Its page (`/offices/vp-education`): how to reach it, what it is and does, the offices under it, its notices, and its
// people. Its `<title>`, search description and name in menus are the registry's (`src/lib/pages.ts`). Its notices are
// the archive's «education» posts, named in its route.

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
  /** Beside the intro and duties when there are any; otherwise first among the staff. */
  head: person.nullable(),
  /** Each a section of its own: the offices it runs, each leading to its page. */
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
  notices: z.strictObject({ title: sectionTitle() }),
  people: z.strictObject({
    title: sectionTitle(),
    staff: rows({ label: m.content_label_people, row: person }),
  }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "معاونت آموزشی و پژوهشی",
    en: "Vice-Presidency for Education and Research",
  },
  lede: {
    fa: "سیاست‌ها و برنامه‌های آموزشی و پژوهشی دانشگاه، و اداره‌هایی که آن‌ها را اجرا می‌کنند.",
    en: "The university's education and research policy, and the offices that carry it out.",
  },
  contact: {
    phone: "08138411100",
    fax: "08138411528",
    email: "eduvice@hut.ac.ir",
    place: null,
    hours: null,
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "معاون آموزشی و پژوهشی ریاست شورای آموزشی دانشگاه را بر عهده دارد و واحدهای تابعه را در اجرای سیاست‌ها و برنامه‌های مصوب دانشگاه در آموزش هدایت می‌کند و بر اجرای آن‌ها نظارت دارد. جمع‌بندی نظرات دانشکده‌ها درباره برنامه‌های آموزشی و پیشنهاد آن‌ها به شورای دانشگاه، انعکاس نظرات دانشگاه در امور آموزشی به وزارت علوم، تحقیقات و فناوری، اجرای بخشنامه‌ها و تعیین ضوابط مقاطع کارشناسی ارشد و دکتری نیز بر عهده این معاونت است.\n\nبررسی و تصمیم‌گیری درباره مسائل آموزشی، تنظیم برنامه‌های درسی و امتحانی، فراهم کردن زمینه ارتباط با دانشگاه‌های داخل و خارج کشور، نظارت بر آزمون‌های کارشناسی ارشد و دکتری در حوزه دانشگاه، اجرای دوره‌های کوتاه‌مدت و گسترش خدمات رایانه‌ای در خدمت اهداف آموزشی دانشگاه از دیگر وظایف این معاونت است.",
      en: "The vice-president for education and research chairs the university's education council, guides the offices under it in carrying out the university's approved education policy, and oversees how it is done. The vice-presidency also gathers the faculties' views on teaching programmes and puts them to the university council, speaks for the university on teaching to the Ministry of Science, Research and Technology, carries out its circulars, and sets the rules for master's and doctoral studies.\n\nIts other work: deciding on teaching matters, setting course and exam schedules, building ties with universities in Iran and abroad, overseeing the master's and doctoral entrance exams held at the university, running short courses, and extending computing services to serve the university's teaching.",
    },
  },
  duties: {
    title: {
      fa: "وظایف اداره",
      en: "What the office does",
    },
    items: [
      {
        fa: "تهیه سیاست‌ها، خط‌مشی‌ها و چشم‌انداز آموزشی دانشگاه و پیگیری تصویب، ابلاغ، اجرا و به‌روزرسانی آن‌ها",
        en: "Drafting the university's teaching policy, guidelines and outlook, and seeing them approved, issued, carried out and kept up to date",
      },
      {
        fa: "برنامه‌ریزی امور آموزشی و تحصیلات تکمیلی و نظارت بر برنامه‌ها و فعالیت‌های آموزشی هر دانشکده",
        en: "Planning undergraduate and graduate teaching, and overseeing each faculty's programmes",
      },
      {
        fa: "تهیه برنامه‌های کوتاه‌مدت، میان‌مدت و بلندمدت آموزشی دانشگاه با همکاری دانشکده‌ها و مراکز",
        en: "Preparing the university's short-, medium- and long-term teaching plans with the faculties and centres",
      },
      {
        fa: "پایش وضعیت آموزشی دانشگاه و شناسایی نقاط قوت، ضعف، فرصت‌ها و تهدیدها",
        en: "Monitoring the state of teaching and naming its strengths, weaknesses, opportunities and threats",
      },
      {
        fa: "بررسی راه‌اندازی رشته‌ها، گروه‌های آموزشی و دوره‌های تحصیلات تکمیلی جدید",
        en: "Reviewing proposals for new programmes, departments and graduate courses",
      },
      {
        fa: "ارزیابی عملکرد آموزشی دانشجویان، استادان و مدیران آموزشی در هر نیم‌سال و اعلام نتیجه به ریاست دانشگاه",
        en: "Evaluating the teaching record of students, faculty and academic managers every semester and reporting it to the president",
      },
      {
        fa: "نظارت بر اجرای مقررات و آیین‌نامه‌های آموزشی",
        en: "Overseeing how the teaching regulations are applied",
      },
      {
        fa: "بررسی صلاحیت علمی داوطلبان عضویت در هیئت علمی، پس از تأیید گروه آموزشی",
        en: "Reviewing the academic standing of candidates for the faculty, after their department approves them",
      },
    ],
  },
  head: {
    id: "mehdi-pourabdoli",
    honorific: "doctor",
    name: {
      fa: "مهدی پورعبدلی",
      en: "Mehdi Pourabdoli",
    },
    jobTitle: {
      fa: "معاون آموزشی و پژوهشی",
      en: "Vice-president for education and research",
    },
    rank: "associate",
    degree: {
      fa: "دکتری مهندسی مواد",
      en: "PhD in materials engineering",
    },
    phone: null,
    email: null,
    resumeUrl: "https://edu.hut.ac.ir/documents/228119/0/Resume.pdf/06da67a4-2bbc-4c8e-b41a-f4831b0faa1d",
    photo: null,
  },
  lists: [
    {
      id: "offices",
      title: {
        fa: "اداره‌ها و مدیریت‌ها",
        en: "Offices",
      },
      items: [
        {
          id: "academic-services-office",
          title: {
            fa: "اداره امور خدمات آموزشی",
            en: "Academic Services Office",
          },
          text: {
            fa: "انتخاب واحد، کلاس‌ها و امتحانات",
            en: "Registration, classes and exams",
          },
          href: "/offices/academic-services",
        },
        {
          id: "graduate-studies-office",
          title: {
            fa: "اداره تحصیلات تکمیلی",
            en: "Graduate Studies Office",
          },
          text: {
            fa: "کارشناسی ارشد و دکتری",
            en: "Master's and doctoral studies",
          },
          href: "/offices/graduate",
        },
        {
          id: "admissions-and-alumni-office",
          title: {
            fa: "اداره پذیرش و دانش‌آموختگان",
            en: "Admissions and Alumni Office",
          },
          text: {
            fa: "ثبت‌نام، تسویه و مدارک",
            en: "Enrolment, clearance and certificates",
          },
          href: "/offices/alumni-affairs",
        },
        {
          id: "research-affairs",
          title: {
            fa: "مدیریت امور پژوهشی",
            en: "Research Affairs",
          },
          text: {
            fa: "طرح‌ها، گرنت‌ها و همایش‌ها",
            en: "Projects, grants and conferences",
          },
          href: "/offices/research-affairs",
        },
        {
          id: "new-students",
          title: {
            fa: "نودانشجویان",
            en: "New students",
          },
          text: {
            fa: "ثبت‌نام و نخستین روزهای دانشگاه",
            en: "Enrolment and the first days",
          },
          href: "/new-students",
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
        id: "ali-lotf",
        honorific: null,
        name: {
          fa: "علی لطف",
          en: "Ali Lotf",
        },
        jobTitle: {
          fa: "مسئول دفتر",
          en: "Head of the vice-president's office",
        },
        rank: null,
        degree: {
          fa: "کارشناسی ارشد ریاضی",
          en: "MSc in mathematics",
        },
        phone: "08138411528",
        email: null,
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
