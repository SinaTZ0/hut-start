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

/*===== Student Welfare =====*/
// Its page (`/offices/welfare`): how to reach it, its systems and links, what it is and does, its notices, its
// questions and answers, its files and its people. Its `<title>`, search description and name in menus are the
// registry's (`src/lib/pages.ts`).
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
  faq: z.strictObject({
    title: sectionTitle(),
    entries: rows({
      label: m.content_label_questions,
      row: z.strictObject({
        id: z.string(),
        question: text({ label: m.office_edit_label_question, max: 500 }),
        answer: text({ label: m.office_edit_label_answer, max: 4000, multiline: true }),
      }),
    }),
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
    fa: "خدمات رفاهی دانشجویی",
    en: "Student Welfare",
  },
  lede: {
    fa: "وام‌های صندوق رفاه، بیمه حوادث، کار دانشجویی و همیار دانشجو.",
    en: "Student loans, accident insurance, student jobs and the student aid scheme.",
  },
  contact: {
    phone: "08138411430",
    fax: null,
    email: "refahi@hut.ac.ir",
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
        id: "student-welfare-fund",
        icon: "website",
        title: {
          fa: "صندوق رفاه دانشجویان",
          en: "Student Welfare Fund",
        },
        description: {
          fa: "ثبت‌نام وام‌ها",
          en: "Applying for loans",
        },
        href: "https://swf.ir/",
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
  duties: {
    title: {
      fa: "وظایف اداره",
      en: "What the office does",
    },
    items: [
      {
        fa: "تشکیل پرونده همه وام‌های دانشجویی",
        en: "Opening the file for every kind of student loan",
      },
      {
        fa: "بارگذاری جداگانه اطلاعات دانشجویان متأهل و دانشجویان تحت پوشش نهادهای خاص در سایت صندوق رفاه",
        en: "Entering married students and students covered by other bodies separately on the welfare fund's site",
      },
      {
        fa: "بستن فهرست وام‌ها در تاریخ اعلام‌شده صندوق رفاه دانشجویان وزارت علوم و ارسال به‌موقع آن در هر ترم",
        en: "Closing the loan lists by the welfare fund's deadline and sending them on time every semester",
      },
      {
        fa: "پیگیری وام‌ها و اعتبارات دانشجویی از وزارت علوم تا واریز به حساب دانشجو",
        en: "Following each loan from the ministry until it reaches the student's account",
      },
      {
        fa: "تکمیل گزارش آماری درخواستی وزارت علوم در پایان هر ترم",
        en: "Filing the ministry's statistics at the end of each semester",
      },
      {
        fa: "قراردادهای کار دانشجویی همه واحدهای دانشگاه و ارسال آن‌ها به امور مالی برای پرداخت",
        en: "Handling student job contracts across the university and sending them to finance for payment",
      },
      {
        fa: "قرارداد بیمه حوادث دانشجویی در مهر هر سال و صدور گواهی بیمه برای دانشجویان متقاضی",
        en: "Arranging student accident insurance every autumn and issuing insurance certificates on request",
      },
    ],
  },
  notices: {
    title: {
      fa: "اطلاعیه‌ها",
      en: "Notices",
    },
  },
  faq: {
    title: {
      fa: "پرسش‌های پرتکرار",
      en: "Frequently asked questions",
    },
    entries: [
      {
        id: "why-are-the-loans",
        question: {
          fa: "چرا مبلغ وام‌ها کم است؟",
          en: "Why are the loans so small?",
        },
        answer: {
          fa: "مبلغ همه وام‌ها را صندوق رفاه دانشجویان تعیین می‌کند و هیچ دانشگاهی نمی‌تواند آن را تغییر دهد.",
          en: "The welfare fund sets every loan's amount, and no university can change it.",
        },
      },
      {
        id: "i-opened-my-file",
        question: {
          fa: "دیر برای تشکیل پرونده اقدام کرده‌ام؛ به من وام تعلق می‌گیرد؟",
          en: "I opened my file late. Can I still get a loan?",
        },
        answer: {
          fa: "وقتی اعتبار ابلاغ می‌شود، کارشناس باید بر هزینه کردن و اطلاع‌رسانی آن تمرکز کند و تشکیل پرونده در آن روزها ممکن نیست. اگر وام می‌خواهید، هر چه زودتر پرونده تشکیل دهید.",
          en: "When funds arrive, the officer has to spend them and tell students, and can't open new files in those days. If you want a loan, open your file as early as you can.",
        },
      },
      {
        id: "i-had-an-education",
        question: {
          fa: "قبلاً وام کمک‌آموزشی گرفته‌ام؛ این ترم هم می‌توانم برای لپ‌تاپ یا گوشی وام بگیرم؟",
          en: "I had an education-aid loan before. Can I get another for a laptop or phone?",
        },
        answer: {
          fa: "خیر. طبق قوانین صندوق رفاه، هر دانشجو در هر مقطع فقط یک بار وام کمک‌آموزشی می‌گیرد.",
          en: "No. Under the fund's rules, each student gets one education-aid loan per degree.",
        },
      },
      {
        id: "can-the-vice-president",
        question: {
          fa: "با موافقت معاونت دانشجویی یا رئیس دانشگاه می‌توانم وامی بیرون از قوانین صندوق بگیرم؟",
          en: "Can the vice-president or the president approve a loan outside the fund's rules?",
        },
        answer: {
          fa: "خیر. هیچ‌یک از قوانین بخشنامه صندوق رفاه تغییرپذیر نیست.",
          en: "No. None of the rules in the fund's circular can be changed.",
        },
      },
      {
        id: "can-i-get-a",
        question: {
          fa: "بدون ضامن هم وام داده می‌شود؟",
          en: "Can I get a loan without a guarantor?",
        },
        answer: {
          fa: "خیر.",
          en: "No.",
        },
      },
      {
        id: "who-gets-the-top",
        question: {
          fa: "وام ضروری برتر به چه کسی تعلق می‌گیرد؟",
          en: "Who gets the top-student emergency loan?",
        },
        answer: {
          fa: "به دانشجویانی که رتبه کنکورشان ۱ تا ۵۰۰ باشد، یا رتبه ۱ تا ۳ جشنواره خوارزمی یا المپیادهای علمی را داشته باشند.",
          en: "Students ranked 1 to 500 in the national entrance exam, or 1 to 3 in the Kharazmi festival or a science olympiad.",
        },
      },
      {
        id: "when-exactly-will-the",
        question: {
          fa: "وام دقیقاً چه زمانی به حسابم واریز می‌شود؟",
          en: "When exactly will the loan be paid?",
        },
        answer: {
          fa: "واریز وام بر عهده صندوق رفاه وزارت علوم است و زمان مشخصی ندارد؛ گاهی به دلیل کمبود اعتبار با تأخیر پرداخت می‌شود.",
          en: "The ministry's welfare fund pays the loans, and there is no set date; when funds run short, payments come late.",
        },
      },
      {
        id: "how-do-i-hear",
        question: {
          fa: "از زمان ثبت‌نام و مبلغ وام‌ها چطور باخبر شوم؟",
          en: "How do I hear when loan applications open?",
        },
        answer: {
          fa: "اطلاعیه ثبت‌نام با توضیحات کامل در اخبار سایت دانشگاه منتشر می‌شود، معمولاً یک ماه پیش از آغاز ثبت‌نام هر ترم. تاریخ دقیق را صندوق رفاه از پیش اعلام نمی‌کند.",
          en: "A notice with the details goes up in the university's news, usually a month before each semester's applications open. The fund doesn't set the date in advance.",
        },
      },
      {
        id: "i-applied-why-didn",
        question: {
          fa: "درخواست وام داده‌ام؛ چرا به من وام تعلق نگرفت؟",
          en: "I applied. Why didn't I get a loan?",
        },
        answer: {
          fa: "وام به همه متقاضیان دارای پرونده تعلق می‌گیرد، مگر دانشجویانی که سنوات تحصیلشان تمام شده، بیرون از مهلت صندوق رفاه درخواست داده‌اند یا پرونده وام ندارند.",
          en: "Every applicant with a loan file gets one, except students past their allowed terms, those who applied after the fund's deadline, and those without a file.",
        },
      },
    ],
  },
  files: ["welfare-files"],
  people: {
    title: {
      fa: "کارشناسان",
      en: "Staff",
    },
    staff: [
      {
        id: "sareh-farhadi",
        honorific: null,
        name: {
          fa: "ساره فرهادی",
          en: "Sareh Farhadi",
        },
        jobTitle: {
          fa: "کارشناس اداره رفاه دانشجویی",
          en: "Student welfare officer",
        },
        rank: null,
        degree: {
          fa: "کارشناسی ارشد حقوق جزا و جرم‌شناسی",
          en: "MA in criminal law and criminology",
        },
        phone: "08138411430",
        email: "refahi@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
