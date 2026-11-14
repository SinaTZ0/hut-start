import { z } from "zod";

import { choice, email, HONORIFIC_OPTIONS, link, NAME_MAX_LENGTH, phone, photo, rows, text } from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Vice-Presidency for Student and Cultural Affairs =====*/
// Its page (`/offices/vp-student-affairs`): how to reach it, what it is with its head beside that, its card lists, its
// notices and its people. Its `<title>`, search description and name in menus are the registry's (`src/lib/pages.ts`).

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
    /** Paragraphs separated by a blank line. With none, the section shows only while editing. */
    intro: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }).nullable(),
  }),
  /** Beside the intro when there is one; otherwise first among the staff. */
  head: person.nullable(),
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
    fa: "معاونت دانشجویی و فرهنگی",
    en: "Vice-Presidency for Student and Cultural Affairs",
  },
  lede: {
    fa: "رفاه، خوابگاه، تغذیه، سلامت و انضباط دانشجویان، و برنامه‌های فرهنگی دانشگاه.",
    en: "Students' welfare, housing, meals, health and discipline, and the university's cultural life.",
  },
  contact: {
    phone: "08138411436",
    fax: null,
    email: "stdvice@hut.ac.ir",
    place: null,
    hours: null,
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "معاونت دانشجویی و فرهنگی دانشگاه صنعتی همدان از دو بخش دانشجویی و فرهنگی‌اجتماعی تشکیل شده است. این معاونت در حوزه دانشجویی سیاست‌گذاری، برنامه‌ریزی، سازماندهی و نظارت بر امور رفاهی، معیشتی، صنفی، سلامت و تندرستی و انضباطی دانشجویان را بر عهده دارد و از راه مدیریت‌های تابعه به اهداف خود می‌رسد.\n\nدر حوزه فرهنگی‌اجتماعی، همت این معاونت ساختن بستری برای پاسخ به نیازهای فرهنگی، مذهبی و اجتماعی دانشجویان، استادان و کارکنان است.",
      en: "The vice-presidency has two sides, student affairs and cultural and social affairs. On the student side it sets policy for, plans, organises and oversees students' welfare, living costs, representation, health and discipline, working through the offices under it.\n\nOn the cultural side it builds room for the cultural, religious and social needs of students, faculty and staff.",
    },
  },
  head: {
    id: "mojtaba-hosseini-toodeshki",
    honorific: "doctor",
    name: {
      fa: "مجتبی حسینی تودشکی",
      en: "Mojtaba Hosseini Toodeshki",
    },
    jobTitle: {
      fa: "معاون دانشجویی و فرهنگی",
      en: "Vice-president for student and cultural affairs",
    },
    rank: "assistant",
    degree: {
      fa: "دکتری مهندسی برق",
      en: "PhD in electrical engineering",
    },
    phone: null,
    email: null,
    resumeUrl: null,
    photo: null,
  },
  lists: [
    {
      id: "student-affairs",
      title: {
        fa: "امور دانشجویی",
        en: "Student affairs",
      },
      items: [
        {
          id: "student-welfare",
          title: {
            fa: "خدمات رفاهی دانشجویی",
            en: "Student Welfare",
          },
          text: {
            fa: "وام‌ها، بیمه و کار دانشجویی",
            en: "Loans, insurance and student jobs",
          },
          href: "/offices/welfare",
        },
        {
          id: "student-housing",
          title: {
            fa: "اداره خوابگاه‌ها",
            en: "Student Housing",
          },
          text: {
            fa: "اسکان و سرویس رفت‌وآمد",
            en: "Rooms and the shuttle",
          },
          href: "/offices/dorms",
        },
        {
          id: "dining-office",
          title: {
            fa: "اداره تغذیه",
            en: "Dining Office",
          },
          text: {
            fa: "سلف و رزرو غذا",
            en: "The refectory and meal booking",
          },
          href: "/offices/dining",
        },
        {
          id: "disciplinary-council",
          title: {
            fa: "شورای انضباطی",
            en: "Disciplinary Council",
          },
          text: {
            fa: "رسیدگی به تخلفات دانشجویی",
            en: "Student misconduct cases",
          },
          href: "/offices/discipline",
        },
        {
          id: "counselling-centre",
          title: {
            fa: "مرکز مشاوره و سبک زندگی",
            en: "Counselling Centre",
          },
          text: {
            fa: "مشاوره برخط",
            en: "Online counselling",
          },
          href: "/consultation",
        },
      ],
    },
    {
      id: "culture-and-sport",
      title: {
        fa: "امور فرهنگی و ورزش",
        en: "Culture and sport",
      },
      items: [
        {
          id: "scientific-associations",
          title: {
            fa: "انجمن‌های علمی",
            en: "Scientific Associations",
          },
          text: null,
          href: "/offices/associations",
        },
        {
          id: "cultural-clubs",
          title: {
            fa: "کانون‌های فرهنگی",
            en: "Cultural Clubs",
          },
          text: null,
          href: "/offices/clubs",
        },
        {
          id: "student-organisations",
          title: {
            fa: "تشکل‌های دانشجویی",
            en: "Student Organisations",
          },
          text: null,
          href: "/offices/organizations",
        },
        {
          id: "physical-education-office",
          title: {
            fa: "اداره تربیت بدنی",
            en: "Physical Education Office",
          },
          text: null,
          href: "/offices/sports",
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
        id: "ali-akbar-naseri",
        honorific: null,
        name: {
          fa: "علی‌اکبر ناصری",
          en: "Ali Akbar Naseri",
        },
        jobTitle: {
          fa: "مدیر امور دانشجویی",
          en: "Director of student affairs",
        },
        rank: null,
        degree: {
          fa: "کارشناسی ارشد تربیت بدنی",
          en: "MSc in physical education",
        },
        phone: "08138411435",
        email: null,
        resumeUrl: null,
        photo: null,
      },
      {
        id: "maryam-reshadi",
        honorific: null,
        name: {
          fa: "مریم رشادی",
          en: "Maryam Reshadi",
        },
        jobTitle: {
          fa: "مسئول دفتر",
          en: "Head of the vice-president's office",
        },
        rank: null,
        degree: null,
        phone: "08138411436",
        email: "std@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
