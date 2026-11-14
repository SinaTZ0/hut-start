import { z } from "zod";

import { choice, email, HONORIFIC_OPTIONS, link, NAME_MAX_LENGTH, phone, photo, rows, text } from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/lib/university/academic";
import { OFFICE_LINK_ICONS } from "#/lib/university/office-icons";
import { m } from "#/paraglide/messages";

/*===== Central Library =====*/
// The central library's page (`/offices/library`): how to reach it, its systems and links, what it is, its opening
// hours, its questions and answers, its files and its people. Its `<title>`, search description and name in menus are
// the registry's (`src/lib/pages.ts`). Its files are the forms library's (`src/orpc/library/`), named here by section.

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
    options: ACADEMIC_RANKS.map((value) => ({ value, label: RANK_LABELS[value] })),
  }).nullable(),
  degree: text({ label: m.office_edit_label_degree, max: NAME_MAX_LENGTH }).nullable(),
  phone: phone({ label: m.department_phone }).nullable(),
  email: email({ label: m.department_email }).nullable(),
  resumeUrl: link({ label: m.office_edit_label_resume }).nullable(),
  photo: photo({ label: m.edit_label_photo }).nullable(),
});

const cell = () => text({ label: m.content_label_table_cell, max: 120 });

export const schema = z
  .strictObject({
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
      /** Paragraphs separated by a blank line. */
      intro: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }).nullable(),
    }),
    /** Shown beside the intro. */
    head: person.nullable(),
    hours: z.strictObject({
      title: sectionTitle(),
      tables: rows({
        label: m.content_label_tables,
        row: z.strictObject({
          id: z.string(),
          title: text({ label: m.content_label_table_title, max: 120 }),
          /** The heading over the rows' own headings. */
          corner: cell(),
          columns: z.array(cell()),
          rows: rows({
            label: m.content_label_table_rows,
            row: z.strictObject({ id: z.string(), label: cell(), cells: z.array(cell()) }),
          }),
        }),
      }),
    }),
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
    /** The forms library's sections shown here, by key; each brings its own title. */
    files: z.array(z.string()),
    people: z.strictObject({
      title: sectionTitle(),
      staff: rows({ label: m.content_label_people, row: person }),
    }),
  })
  // A row has a cell under each column.
  .refine((document) =>
    document.hours.tables.every((table) => table.rows.every((row) => row.cells.length === table.columns.length)),
  );

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "کتابخانه مرکزی",
    en: "Central Library",
  },
  lede: {
    fa: "امانت، رزرو و تمدید کتاب، سالن مطالعه، پایگاه‌های علمی و راهنمای جست‌وجو و نگارش پایان‌نامه.",
    en: "Borrowing, reserving and renewing books, the reading room, research databases, and guides to searching and writing a thesis.",
  },
  contact: {
    phone: "08138411103",
    fax: null,
    email: "library@hut.ac.ir",
    place: {
      fa: "طبقه همکف ساختمان دانشگاه",
      en: "Ground floor, university building",
    },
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
        id: "search-the-catalogue",
        icon: "system",
        title: {
          fa: "جست‌وجوی منابع",
          en: "Search the catalogue",
        },
        description: {
          fa: "جست‌وجو، رزرو و تمدید در سیمرغ",
          en: "Search, reserve and renew in Simorgh",
        },
        href: "http://simorgh.hut.ac.ir/simwebclt/WebAccess/SimwebPortal.dll",
      },
      {
        id: "digital-library",
        icon: "website",
        title: {
          fa: "کتابخانه دیجیتال",
          en: "Digital library",
        },
        description: {
          fa: "متن کامل پایان‌نامه‌ها و کتاب‌ها",
          en: "Full-text theses and books",
        },
        href: "http://elibrary.hut.ac.ir/diglibguest/WebUI/Index.aspx",
      },
    ],
    linksTitle: {
      fa: "پیوندها",
      en: "Links",
    },
    links: [
      {
        id: "research-background-irandoc",
        icon: "thesis",
        title: {
          fa: "سامانه پیشینه پژوهش",
          en: "Research background (IranDoc)",
        },
        href: "https://pishineh.irandoc.ac.ir/",
      },
      {
        id: "plagiarism-check",
        icon: "plagiarism",
        title: {
          fa: "سامانه همانندجو",
          en: "Plagiarism check",
        },
        href: "https://tik.irandoc.ac.ir/User/Login",
      },
      {
        id: "national-thesis-registry",
        icon: "thesis",
        title: {
          fa: "سامانه ملی ثبت پایان‌نامه",
          en: "National thesis registry",
        },
        href: "https://sabt.irandoc.ac.ir/",
      },
      {
        id: "library-rules",
        icon: "regulations",
        title: {
          fa: "قوانین و مقررات کتابخانه",
          en: "Library rules",
        },
        href: "https://library.hut.ac.ir/%D8%A7%D9%85%D8%A7%D9%86%D8%AA%D8%8C-%D8%B1%D8%B2%D8%B1%D9%88-%D9%88-%D8%AA%D9%85%D8%AF%DB%8C%D8%AF",
      },
    ],
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "کتابخانه مرکزی دانشگاه صنعتی همدان هم‌زمان با تأسیس دانشگاه در سال ۱۳۸۵ برای گردآوری منابع علمی و آموزشی و رساندن اطلاعات مورد نیاز دانشجویان و استادان، در خدمت برنامه‌های آموزشی و پژوهشی دانشگاه، راه‌اندازی شد. کتابخانه در طبقه همکف ساختمان دانشگاه است.\n\nکتابخانه با نرم‌افزار سیمرغ کار می‌کند: اعضا می‌توانند منابع را از رایانه‌های کتابخانه یا از راه اینترنت جست‌وجو، رزرو و تمدید کنند.",
      en: "The central library opened with the university in 2006, to gather books and teaching material and bring students and faculty the information their teaching and research need. It is on the ground floor of the university building.\n\nThe library runs on the Simorgh system: members can search, reserve and renew from the library's computers or online.",
    },
  },
  head: {
    id: "saeed-daneshyar",
    honorific: "doctor",
    name: {
      fa: "سعید دانشیار",
      en: "Saeed Daneshyar",
    },
    jobTitle: {
      fa: "رئیس کتابخانه و مرکز اطلاع‌رسانی و اسناد",
      en: "Head of the library and documentation centre",
    },
    rank: "associate",
    degree: {
      fa: "دکتری فیزیولوژی بالینی و ورزشی",
      en: "PhD in clinical and exercise physiology",
    },
    phone: "08138411103",
    email: "s.daneshyar@hut.ac.ir",
    resumeUrl: null,
    photo: null,
  },
  hours: {
    title: {
      fa: "ساعات کار",
      en: "Opening hours",
    },
    tables: [
      {
        id: "first-half",
        title: {
          fa: "نیمه نخست سال",
          en: "First half of the year",
        },
        corner: {
          fa: "بخش",
          en: "Desk",
        },
        columns: [
          {
            fa: "شنبه تا چهارشنبه",
            en: "Saturday to Wednesday",
          },
          {
            fa: "پنجشنبه",
            en: "Thursday",
          },
          {
            fa: "جمعه",
            en: "Friday",
          },
        ],
        rows: [
          {
            id: "loans-desk",
            label: {
              fa: "امانت",
              en: "Loans desk",
            },
            cells: [
              {
                fa: "۸ تا ۱۲:۳۰ و ۱۴ تا ۱۶",
                en: "8:00–12:30 and 14:00–16:00",
              },
              {
                fa: "تعطیل",
                en: "Closed",
              },
              {
                fa: "تعطیل",
                en: "Closed",
              },
            ],
          },
          {
            id: "reading-room",
            label: {
              fa: "سالن مطالعه",
              en: "Reading room",
            },
            cells: [
              {
                fa: "۸ تا ۲۰",
                en: "8:00–20:00",
              },
              {
                fa: "۸ تا ۱۸",
                en: "8:00–18:00",
              },
              {
                fa: "تعطیل",
                en: "Closed",
              },
            ],
          },
        ],
      },
      {
        id: "second-half",
        title: {
          fa: "نیمه دوم سال",
          en: "Second half of the year",
        },
        corner: {
          fa: "بخش",
          en: "Desk",
        },
        columns: [
          {
            fa: "شنبه تا چهارشنبه",
            en: "Saturday to Wednesday",
          },
          {
            fa: "پنجشنبه",
            en: "Thursday",
          },
          {
            fa: "جمعه",
            en: "Friday",
          },
        ],
        rows: [
          {
            id: "loans-desk",
            label: {
              fa: "امانت",
              en: "Loans desk",
            },
            cells: [
              {
                fa: "۸ تا ۱۲ و ۱۳:۳۰ تا ۱۶",
                en: "8:00–12:00 and 13:30–16:00",
              },
              {
                fa: "تعطیل",
                en: "Closed",
              },
              {
                fa: "تعطیل",
                en: "Closed",
              },
            ],
          },
          {
            id: "reading-room",
            label: {
              fa: "سالن مطالعه",
              en: "Reading room",
            },
            cells: [
              {
                fa: "۸ تا ۲۰",
                en: "8:00–20:00",
              },
              {
                fa: "۸ تا ۱۸",
                en: "8:00–18:00",
              },
              {
                fa: "تعطیل",
                en: "Closed",
              },
            ],
          },
        ],
      },
    ],
  },
  faq: {
    title: {
      fa: "پرسش‌های پرتکرار",
      en: "Frequently asked questions",
    },
    entries: [
      {
        id: "how-many-books-can",
        question: {
          fa: "چند کتاب و تا چه مدت می‌توانم امانت بگیرم؟",
          en: "How many books can I borrow, and for how long?",
        },
        answer: {
          fa: "دانشجوی کارشناسی ۳ کتاب برای دو هفته و دانشجوی کارشناسی ارشد ۵ کتاب برای سه هفته. کارکنان ۳ کتاب برای یک ماه و اعضای هیئت علمی ۵ کتاب برای دو ماه امانت می‌گیرند. ۲ نسخه هم برای مطالعه در کتابخانه در اختیار هر عضو است.",
          en: "Undergraduates 3 books for two weeks, master's students 5 books for three weeks, staff 3 books for a month and faculty 5 books for two months. Every member can also take 2 books to read in the library.",
        },
      },
      {
        id: "how-do-i-renew",
        question: {
          fa: "کتاب را چطور تمدید کنم؟",
          en: "How do I renew a book?",
        },
        answer: {
          fa: "اگر کتاب دیر نشده و کسی آن را رزرو نکرده باشد، می‌توانید آن را دو هفته دیگر تمدید کنید: در «جست‌وجوی منابع» به سرویس‌های امانت بروید، با شماره دانشجویی و گذرواژه وارد شوید و کتاب را تمدید کنید. هر کتاب حداکثر دو بار تمدید می‌شود؛ پس از آن به بخش امانت بروید.",
          en: "If it isn't late and nobody has reserved it, you can renew it for two more weeks: open the loan services in the catalogue search, sign in with your student number and password, and renew it. A book can be renewed twice; after that, come to the loans desk.",
        },
      },
      {
        id: "what-is-the-late",
        question: {
          fa: "جریمه دیرکرد چقدر است؟",
          en: "What is the late fee?",
        },
        answer: {
          fa: "برای کتاب امانی روزی ۲۰۰۰ ریال و برای کتاب «مطالعه در محل» ساعتی ۱۰۰۰ ریال. تا کتاب را برنگردانید، پرونده امانت شما بسته می‌ماند. با بدهی مالی تا ۱۰٬۰۰۰ ریال، اگر کتابی پیش شما نباشد، باز هم می‌توانید امانت بگیرید. جریمه فقط از راه بانک پرداخت می‌شود، نه نقدی.",
          en: "2,000 rials a day for a borrowed book, and 1,000 rials an hour for a book lent to read in the library. Until you return the book, your account stays closed. With up to 10,000 rials owed and no book out, you can still borrow. Fees are paid through the bank only, never in cash.",
        },
      },
      {
        id: "can-i-use-the",
        question: {
          fa: "از بیرون دانشگاه هم می‌توانم از خدمات کتابخانه استفاده کنم؟",
          en: "Can I use the library from outside the university?",
        },
        answer: {
          fa: "بله. جست‌وجو، رزرو و تمدید از راه وب‌سایت کتابخانه انجام می‌شود. گذرواژه را از بخش امانت بگیرید؛ اگر آن را فراموش کرده‌اید هم به همان بخش بروید.",
          en: "Yes. You can search, reserve and renew on the library's website. Get your password from the loans desk, and go there too if you have forgotten it.",
        },
      },
      {
        id: "what-is-the-return",
        question: {
          fa: "صندوق بازگشت کتاب چیست؟",
          en: "What is the return box?",
        },
        answer: {
          fa: "صندوقی در کتابخانه که وقتی بخش امانت بسته است، کتاب‌ها را در آن می‌اندازید. کتابدار صندوق را در آغاز هر روز کاری باز می‌کند.",
          en: "A box in the library for returning books when the loans desk is closed. The librarian empties it at the start of each working day.",
        },
      },
      {
        id: "what-cant-be-borrowed",
        question: {
          fa: "چه منابعی امانت داده نمی‌شوند؟",
          en: "What can't be borrowed?",
        },
        answer: {
          fa: "پایان‌نامه‌ها و کتاب‌های مرجع. کتاب‌های مرجع فارسی با حرف «م» و لاتین با حرف R پیش از رده مشخص شده‌اند.",
          en: "Theses and reference books. Reference books are marked م (Persian) or R (other languages) before their class number.",
        },
      },
      {
        id: "what-if-i-lose",
        question: {
          fa: "اگر کتاب امانی گم شود یا آسیب ببیند چه کنم؟",
          en: "What if I lose or damage a borrowed book?",
        },
        answer: {
          fa: "زود به بخش امانت خبر دهید. از آن روز یک ماه فرصت دارید همان کتاب را تهیه و تحویل دهید؛ پس از آن، افزون بر تهیه کتاب، جریمه نقدی هم دارد. اگر کتاب نایاب است، برای راهنمایی به بخش امانت بروید. تا کتاب برنگردد، تسویه حساب کتابخانه انجام نمی‌شود.",
          en: "Tell the loans desk straight away. From then you have a month to buy the same book and hand it in; after that there is a fine as well. If the book is out of print, ask the loans desk what to do. The library won't clear you until the book is replaced.",
        },
      },
    ],
  },
  files: ["library-guides"],
  people: {
    title: {
      fa: "کارشناسان",
      en: "Staff",
    },
    staff: [
      {
        id: "nayyereh-jahangir-vazifeh",
        honorific: null,
        name: {
          fa: "نیره جهانگیر وظیفه",
          en: "Nayyereh Jahangir Vazifeh",
        },
        jobTitle: {
          fa: "کارشناس بخش سازماندهی منابع",
          en: "Cataloguing officer",
        },
        rank: null,
        degree: {
          fa: "کارشناسی ارشد کتابداری و اطلاع‌رسانی",
          en: "MSc in library and information science",
        },
        phone: "08138411104",
        email: null,
        resumeUrl: null,
        photo: null,
      },
      {
        id: "maryam-rahimiyoun",
        honorific: null,
        name: {
          fa: "مریم رحیمیون",
          en: "Maryam Rahimiyoun",
        },
        jobTitle: {
          fa: "کارشناس بخش امانت",
          en: "Circulation officer",
        },
        rank: null,
        degree: {
          fa: "کارشناسی ریاضی",
          en: "BSc in mathematics",
        },
        phone: "08138411104",
        email: null,
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
