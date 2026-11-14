import { z } from "zod";

import {
  choice,
  count,
  email,
  fileList,
  HONORIFIC_OPTIONS,
  link,
  NAME_MAX_LENGTH,
  phone,
  photo,
  reference,
  rows,
  text,
} from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS, DEGREES, DOCUMENT_FORMATS, LAB_ROLES, MEMBER_KINDS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Computer Engineering Department =====*/
// Its page (`/departments/ce`): its name over its drawing with its figures, what it is and who runs it, its fields, its
// faculty, its labs, its curriculum files. Its `<title>`, search description and name in menus and lists are the
// registry's (`src/lib/pages.ts`). Its people are here, the labs page's too: a member's part there is `lab`. The labs
// themselves are the labs page's document (`department-ce-labs.ts`), which this page reads for their names.

const sectionTitle = () => text({ label: m.content_label_section_title, max: 80 });

const DEGREE_OPTIONS = DEGREES.map((degree) => ({
  value: degree,
  label: degree === "bsc" ? m.department_degree_bsc : m.department_degree_msc,
}));

const member = z
  .strictObject({
    id: z.string(),
    /** Faculty teach and hold a rank; staff run the office and the labs. Not changed in place. */
    kind: z.enum(MEMBER_KINDS),
    honorific: choice({
      label: m.edit_label_honorific,
      options: HONORIFIC_OPTIONS,
      noneLabel: m.edit_honorific_none,
    }).nullable(),
    name: text({ label: m.department_edit_label_member_name, max: NAME_MAX_LENGTH }),
    rank: choice({
      label: m.department_edit_label_rank,
      options: ACADEMIC_RANKS.map((rank) => ({ value: rank, label: RANK_LABELS[rank] })),
    }).nullable(),
    jobTitle: text({ label: m.department_edit_label_job_title, max: NAME_MAX_LENGTH }).nullable(),
    phone: phone({ label: m.department_phone }).nullable(),
    email: email({ label: m.department_email }).nullable(),
    office: text({ label: m.department_edit_label_office, max: NAME_MAX_LENGTH }).nullable(),
    homepageUrl: link({ label: m.department_edit_label_homepage }).nullable(),
    scholarUrl: link({ label: m.department_edit_label_scholar }).nullable(),
    photo: photo({ label: m.edit_label_photo }).nullable(),
    /** Their part on the labs page, if they have one: a supervisor of a lab, or an expert who runs them. */
    lab: z
      .strictObject({
        role: z.enum(LAB_ROLES),
        note: text({ label: m.department_edit_label_lab_note, max: 300 }).nullable(),
      })
      .nullable(),
  })
  .refine((one) => one.kind === "faculty" || one.rank === null, "only faculty hold a rank");

/** A curriculum row: a title, a note and any number of files, whether it's a track or a row of its own. */
const files = () => fileList({ label: m.department_edit_label_file, formats: DOCUMENT_FORMATS });

export const schema = z
  .strictObject({
    title: text({ label: m.content_label_heading, max: 120 }),
    lede: text({ label: m.content_label_lede, max: 400 }),
    /** The line set large at the start of the intro. */
    quote: text({ label: m.department_edit_label_quote, max: 500 }).nullable(),
    about: z.strictObject({
      title: sectionTitle(),
      /** Paragraphs separated by a blank line. */
      intro: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }),
    }),
    /** The intro's timeline; `on` is an ISO date, shown as its year. */
    milestones: rows({
      label: m.content_label_milestones,
      row: z.strictObject({
        id: z.string(),
        on: z.iso.date(),
        label: text({ label: m.content_label_milestone, max: 120 }),
      }),
    }),
    /** Shown rounded with a «+», so it only needs changing now and then. */
    studentCount: count({
      label: m.department_edit_label_student_count,
      max: 1_000_000,
      message: m.department_edit_student_count,
    }).nullable(),
    /** One of the faculty (checked below), picked on the head's card. */
    headId: reference({ label: m.department_head }).nullable(),
    /** In the editor's order; the page lists the faculty highest rank first. */
    members: rows({ label: m.content_label_members, row: member }),
    fields: z.strictObject({
      title: sectionTitle(),
      lede: text({ label: m.content_label_section_lede, max: 400 }),
      items: rows({
        label: m.content_label_fields,
        row: z.strictObject({
          id: z.string(),
          /** Names the field's drawing (`/images/departments/ce/field-<key>.webp`). */
          key: z.string(),
          name: text({ label: m.department_edit_label_field_name, max: NAME_MAX_LENGTH }),
          summary: text({ label: m.department_edit_label_field_summary, max: 1000 }),
          /** The specialisations students are admitted to, each at one degree, with its curriculum files. */
          tracks: rows({
            label: m.content_label_tracks,
            remove: true,
            row: z.strictObject({
              id: z.string(),
              degree: z.enum(DEGREES),
              name: text({ label: m.department_edit_label_track_name, max: NAME_MAX_LENGTH }),
              note: text({ label: m.department_edit_label_track_note, max: 200 }).nullable(),
              files: files(),
            }),
          }),
        }),
      }),
    }),
    faculty: z.strictObject({ title: sectionTitle() }),
    labs: z.strictObject({ title: sectionTitle() }),
    /** Curriculum rows with no track of their own. `archived` ones are older editions, folded away on the page. */
    documents: z.strictObject({
      title: sectionTitle(),
      items: rows({
        label: m.content_label_curriculum,
        add: true,
        remove: true,
        row: z.strictObject({
          id: z.string(),
          degree: choice({ label: m.content_label_degree, options: DEGREE_OPTIONS }),
          title: text({ label: m.department_edit_label_document_title, max: 200 }),
          note: text({ label: m.department_edit_label_row_note, max: 200 }).nullable(),
          files: files(),
          archived: z.boolean(),
        }),
      }),
    }),
  })
  // A reference stays inside its document, so the whole document's check covers it wherever the change came from.
  .refine(
    (document) =>
      document.headId === null || document.members.some((one) => one.id === document.headId && one.kind === "faculty"),
    "the head is one of the faculty",
  );

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "مهندسی کامپیوتر",
    en: "Computer Engineering",
  },
  lede: {
    fa: "طراحی سخت‌افزار و ساخت نرم‌افزار؛ از مدارهای منطقی و معماری رایانه تا شبکه، داده و هوش مصنوعی.",
    en: "Designing hardware and building software, from logic circuits and computer architecture to networks, data and artificial intelligence.",
  },
  quote: {
    fa: "مهندسی کامپیوتر شاخه‌ای از مهندسی است که در آن از زمینه‌های علوم کامپیوتر و الکترونیک، برای توسعه سخت‌افزار و تولید نرم‌افزار استفاده می‌شود.",
    en: "Computer engineering draws on computer science and electronics to develop hardware and produce software.",
  },
  about: {
    title: {
      fa: "معرفی گروه",
      en: "About the department",
    },
    intro: {
      fa: "دانشگاه صنعتی همدان از ابتدای تأسیس، با نگاهی کاربردی و مبتنی بر فعالیت‌های عملی روز دنیا، در رشته مهندسی کامپیوتر گرایش سخت‌افزار دانشجو پذیرفت. با پذیرش دانشجو در رشته‌های مهندسی فناوری اطلاعات و مهندسی نرم‌افزار، حلقه رشته‌های مهندسی کامپیوتر کامل شد. از ورودی ۱۴۰۳ این رشته‌ها در یک برنامه مشترک، مهندسی کامپیوتر، گرد آمده‌اند. دوره کارشناسی ارشد با گرایش هوش مصنوعی و رباتیک آغاز شد تا دانشجویان محیط پژوهشی مناسبی داشته باشند و اکنون در دو گرایش هوش مصنوعی و مهندسی داده ادامه دارد.\n\nگروه با توجه به نفوذ روزافزون فناوری اطلاعات در همه ابعاد زندگی و نیاز مبرم کشور به فارغ‌التحصیلان آن، هم آموزش می‌دهد و هم پژوهش‌های گسترده و روزآمد انجام می‌دهد. زمینه‌های پژوهشی آن شامل یادگیری ماشین و یادگیری عمیق، بینایی ماشین و پردازش تصویر، داده‌کاوی، امنیت و حریم خصوصی شبکه، سیستم‌های پیچیده و طراحی مدارهای دیجیتال است.\n\nعضو هیئت علمی گروه در سال‌های ۱۳۹۶ و ۱۳۹۷ فناور برتر استان همدان شد، گروه در کارگروه «وام وجوه اداره شده» وزارت ارتباطات و اطلاعات عضویت دارد، دانشجویانش هر سال به مرحله پایانی المپیادهای کشوری راه می‌یابند و شمار قابل توجهی از فارغ‌التحصیلانش در دانشگاه‌های برتر ایران در مقطع کارشناسی ارشد پذیرفته می‌شوند.",
      en: "From its first years, with a practical outlook shaped by current work in the field, Hamedan University of Technology admitted students to computer engineering in the hardware track. Admitting students to information technology engineering and software engineering completed the family of computer disciplines. From the 2024 intake these programmes are gathered into one shared curriculum, computer engineering. The MSc began in artificial intelligence and robotics, to give students a good research setting, and now runs in two specialisations: artificial intelligence and data engineering.\n\nWith information technology reaching every part of life, and the country in urgent need of graduates in it, the department both teaches and carries out broad, up-to-date research. Its research covers machine learning and deep learning, machine vision and image processing, data mining, network security and privacy, complex systems and digital circuit design.\n\nA faculty member of the department was named the province's top technologist in 2017 and 2018, the department sits on the Ministry of Communications' working group on managed-fund loans, its students reach the finals of the national olympiads every year, and many of its graduates are admitted to MSc programmes at Iran's leading universities.",
    },
  },
  milestones: [],
  studentCount: null,
  headId: "mahlagha-afrasiabi",
  members: [
    {
      id: "mahlagha-afrasiabi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مه‌لقا افراسیابی",
        en: "Mahlagha Afrasiabi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411212",
      email: "m.afrasiabi@hut.ac.ir",
      office: null,
      homepageUrl: "https://ce.hut.ac.ir/~m.afrasiabi001",
      scholarUrl: "https://scholar.google.com/citations?user=gl52V8cAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "mahmoud-paripour",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "محمود پری‌پور",
        en: "Mahmoud Paripour",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411100",
      email: null,
      office: null,
      homepageUrl: "https://ce.hut.ac.ir/~paripour",
      scholarUrl: "https://scholar.google.com/citations?user=_YE5PEkAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "hassan-bashiri",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "حسن بشیری",
        en: "Hassan Bashiri",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411543",
      email: null,
      office: null,
      homepageUrl: "https://ce.hut.ac.ir/~bashiri",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "fatemeh-amiri",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "فاطمه امیری",
        en: "Fatemeh Amiri",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411455",
      email: null,
      office: null,
      homepageUrl: "https://ce.hut.ac.ir/~fateme.amiri",
      scholarUrl: "https://scholar.google.com/citations?user=dh-qCVoAAAAJ",
      photo: null,
      lab: {
        role: "supervisor",
        note: {
          fa: "سرپرست آزمایشگاه",
          en: "Lab supervisor",
        },
      },
    },
    {
      id: "zohreh-naghibi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "زهره نقیبی",
        en: "Zohreh Naghibi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411235",
      email: null,
      office: null,
      homepageUrl: "https://ce.hut.ac.ir/~zohreh.naghibi",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "majid-asadi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مجید اسدی",
        en: "Majid Asadi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411406",
      email: null,
      office: null,
      homepageUrl: "https://ce.hut.ac.ir/~majid.asadi3992",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "vahid-khodamoradi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "وحید خدامرادی",
        en: "Vahid Khodamoradi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411101",
      email: null,
      office: null,
      homepageUrl: "https://ce.hut.ac.ir/~v.khodamoradi.86",
      scholarUrl: "https://scholar.google.com/citations?user=bfU4-bcAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "mohsen-ahmadvand",
      kind: "faculty",
      honorific: "engineer",
      name: {
        fa: "محسن احمدوند",
        en: "Mohsen Ahmadvand",
      },
      rank: "lecturer",
      jobTitle: null,
      phone: "08138411426",
      email: null,
      office: null,
      homepageUrl: "https://ce.hut.ac.ir/~ahmadvand",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "mahboobeh-rostaee",
      kind: "staff",
      honorific: null,
      name: {
        fa: "محبوبه روستایی",
        en: "Mahboobeh Rostaee",
      },
      rank: null,
      jobTitle: {
        fa: "کارشناس گروه آموزشی",
        en: "Department officer",
      },
      phone: "08138411220",
      email: "rustaee@gmail.com",
      office: null,
      homepageUrl: null,
      scholarUrl: null,
      photo: null,
      lab: {
        role: "expert",
        note: null,
      },
    },
  ],
  fields: {
    title: {
      fa: "گرایش‌ها",
      en: "Fields of study",
    },
    lede: {
      fa: "۵ حوزه و دو مقطع. هر کارت نشان می‌دهد آن حوزه در کدام مقطع دانشجو می‌پذیرد.",
      en: "5 fields, two degrees. Each card shows the degrees it admits students to.",
    },
    items: [
      {
        id: "computer",
        key: "computer",
        name: {
          fa: "مهندسی کامپیوتر",
          en: "Computer engineering",
        },
        summary: {
          fa: "از مدار منطقی و معماری تا سیستم کامل",
          en: "From logic circuits and architecture to a whole system",
        },
        tracks: [
          {
            id: "computer-bsc-computer-engineering",
            degree: "bsc",
            name: {
              fa: "مهندسی کامپیوتر",
              en: "Computer engineering",
            },
            note: {
              fa: "ورودی ۱۴۰۳ به بعد",
              en: "students admitted from 2024",
            },
            files: [],
          },
        ],
      },
      {
        id: "software",
        key: "software",
        name: {
          fa: "نرم‌افزار",
          en: "Software",
        },
        summary: {
          fa: "ساختن نرم‌افزار، از طراحی تا نگهداری",
          en: "Building software, from design to upkeep",
        },
        tracks: [
          {
            id: "software-bsc-software-engineering",
            degree: "bsc",
            name: {
              fa: "مهندسی نرم‌افزار",
              en: "Software engineering",
            },
            note: {
              fa: "ورودی قبل از ۱۴۰۳",
              en: "students admitted before 2024",
            },
            files: [],
          },
        ],
      },
      {
        id: "it",
        key: "it",
        name: {
          fa: "فناوری اطلاعات",
          en: "Information technology",
        },
        summary: {
          fa: "شبکه، خدمات و زیرساخت اطلاعاتی",
          en: "Networks, services and information infrastructure",
        },
        tracks: [
          {
            id: "it-bsc-information-technology-engineering",
            degree: "bsc",
            name: {
              fa: "مهندسی فناوری اطلاعات",
              en: "Information technology engineering",
            },
            note: {
              fa: "ورودی قبل از ۱۴۰۳",
              en: "students admitted before 2024",
            },
            files: [],
          },
        ],
      },
      {
        id: "ai",
        key: "ai",
        name: {
          fa: "هوش مصنوعی",
          en: "Artificial intelligence",
        },
        summary: {
          fa: "ماشین‌هایی که یاد می‌گیرند و تصمیم می‌گیرند",
          en: "Machines that learn and decide",
        },
        tracks: [
          {
            id: "ai-msc-artificial-intelligence",
            degree: "msc",
            name: {
              fa: "هوش مصنوعی",
              en: "Artificial intelligence",
            },
            note: null,
            files: [
              {
                title: {
                  fa: "چارت",
                  en: "Course chart",
                },
                url: "https://ce.hut.ac.ir/documents/79217/4345594/%DA%86%D8%A7%D8%B1%D8%AA+%D8%A7%D8%B1%D8%B4%D8%AF+%D9%87%D9%88%D8%B4.pdf/a9f77c3d-1f04-bfe6-d10b-c92d2db21016?t=1718512844295",
                format: "pdf",
              },
            ],
          },
        ],
      },
      {
        id: "data",
        key: "data",
        name: {
          fa: "مهندسی داده",
          en: "Data engineering",
        },
        summary: {
          fa: "ذخیره، پالایش و تحلیل داده‌های بزرگ",
          en: "Storing, refining and analysing big data",
        },
        tracks: [
          {
            id: "data-msc-data-engineering",
            degree: "msc",
            name: {
              fa: "مهندسی داده",
              en: "Data engineering",
            },
            note: null,
            files: [
              {
                title: {
                  fa: "چارت",
                  en: "Course chart",
                },
                url: "https://ce.hut.ac.ir/documents/79217/4345594/%DA%86%D8%A7%D8%B1%D8%AA+%D8%A7%D8%B1%D8%B4%D8%AF+%D8%AF%D8%A7%D8%AF%D9%87.pdf/b3d6d843-7f44-99a3-7367-59c46597fcc5?t=1718512843977",
                format: "pdf",
              },
            ],
          },
        ],
      },
    ],
  },
  faculty: {
    title: {
      fa: "اعضای هیئت علمی",
      en: "Faculty",
    },
  },
  labs: {
    title: {
      fa: "آزمایشگاه‌ها و کارگاه",
      en: "Labs and workshops",
    },
  },
  documents: {
    title: {
      fa: "چارت و برنامه درسی",
      en: "Curriculum",
    },
    items: [
      {
        id: "bsc-computer-engineering-bsc-chart-from-2024",
        degree: "bsc",
        title: {
          fa: "چارت درسی کارشناسی مهندسی کامپیوتر، ورودی ۱۴۰۳ به بعد",
          en: "Computer engineering BSc chart, from 2024",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ce.hut.ac.ir/documents/79217/322463/%DA%86%D8%A7%D8%B1%D8%AA+%D9%85%D9%87%D9%86%D8%AF%D8%B3%DB%8C+%DA%A9%D8%A7%D9%85%D9%BE%DB%8C%D9%88%D8%AA%D8%B1.pdf/e90d6538-c582-ac91-fa56-fb7928fc842f?t=1750745487898",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-bsc-project-proposal-form",
        degree: "bsc",
        title: {
          fa: "فرم پیشنهاد پروژه کارشناسی",
          en: "BSc project proposal form",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ce.hut.ac.ir/documents/79217/0/pform.pdf/bd5e09fa-45ee-1c3d-2652-fd4ae47ed291?version=1.0&t=1626936522231&download=true",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-bsc-project-proposal-form-word",
        degree: "bsc",
        title: {
          fa: "فرم پیشنهاد پروژه کارشناسی (ورد)",
          en: "BSc project proposal form (Word)",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ce.hut.ac.ir/documents/79217/0/pform.docx/80981877-0acd-f21d-7f1c-04f0eb2c1074?version=1.0&t=1627200165137&download=true",
            format: "docx",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-logic-circuits-and-architecture-lab-manual",
        degree: "bsc",
        title: {
          fa: "دستور کار آزمایشگاه مدار منطقی و معماری",
          en: "Logic circuits and architecture lab manual",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "http://profs.hut.ac.ir/~bashiri/files/logic-lab.pdf",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-microprocessor-lab-manual",
        degree: "bsc",
        title: {
          fa: "دستور کار آزمایشگاه ریزپردازنده",
          en: "Microprocessor lab manual",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "http://profs.hut.ac.ir/~bashiri/files/computer-archi.pdf",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-computer-aided-design-lab-manual",
        degree: "bsc",
        title: {
          fa: "دستور کار آزمایشگاه طراحی به کمک کامپیوتر",
          en: "Computer-aided design lab manual",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "http://profs.hut.ac.ir/~bashiri/files/fpga.pdf",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "msc-msc-course-chart-artificial-intelligence",
        degree: "msc",
        title: {
          fa: "چارت درسی کارشناسی ارشد، هوش مصنوعی",
          en: "MSc course chart, artificial intelligence",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ce.hut.ac.ir/documents/79217/4345594/%DA%86%D8%A7%D8%B1%D8%AA+%D8%A7%D8%B1%D8%B4%D8%AF+%D9%87%D9%88%D8%B4.pdf/a9f77c3d-1f04-bfe6-d10b-c92d2db21016?t=1718512844295",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "msc-msc-course-chart-data-engineering",
        degree: "msc",
        title: {
          fa: "چارت درسی کارشناسی ارشد، مهندسی داده",
          en: "MSc course chart, data engineering",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ce.hut.ac.ir/documents/79217/4345594/%DA%86%D8%A7%D8%B1%D8%AA+%D8%A7%D8%B1%D8%B4%D8%AF+%D8%AF%D8%A7%D8%AF%D9%87.pdf/b3d6d843-7f44-99a3-7367-59c46597fcc5?t=1718512843977",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-software-engineering-bsc-chart-before-2024",
        degree: "bsc",
        title: {
          fa: "چارت درسی کارشناسی مهندسی نرم‌افزار، قبل از ۱۴۰۳",
          en: "Software engineering BSc chart, before 2024",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ce.hut.ac.ir/documents/79217/4345594/%DA%86%D8%A7%D8%B1%D8%AA+%DA%A9%D8%A7%D9%85%D9%84+%D9%85%D9%87%D9%86+%D9%82%D8%A8%D9%84+1403.pdf/d55742c6-c4b9-97bc-85ac-9462b7d2aa1b?t=1718512845465",
            format: "pdf",
          },
        ],
        archived: true,
      },
      {
        id: "bsc-information-technology-bsc-chart-before-2024",
        degree: "bsc",
        title: {
          fa: "چارت درسی کارشناسی مهندسی فناوری اطلاعات، قبل از ۱۴۰۳",
          en: "Information technology BSc chart, before 2024",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ce.hut.ac.ir/documents/79217/4345594/%DA%86%D8%A7%D8%B1%D8%AA+%DA%A9%D8%A7%D9%85%D9%84+%D9%81%D9%86%D8%A7+%D9%82%D8%A8%D9%84+1403.pdf/2387a53b-1cfb-32ac-ffa2-00a45337059d?t=1718512844548",
            format: "pdf",
          },
        ],
        archived: true,
      },
    ],
  },
};
