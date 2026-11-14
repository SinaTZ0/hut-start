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

/*===== Materials Engineering Department =====*/
// Its page (`/departments/materials`): its name over its drawing with its figures, what it is and who runs it, its fields, its
// faculty, its labs, its curriculum files. Its `<title>`, search description and name in menus and lists are the
// registry's (`src/lib/pages.ts`). Its people are here, the labs page's too: a member's part there is `lab`. The labs
// themselves are the labs page's document (`department-materials-labs.ts`), which this page reads for their names.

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
          /** Names the field's drawing (`/images/departments/materials/field-<key>.webp`). */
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
    fa: "مهندسی مواد",
    en: "Materials Engineering",
  },
  lede: {
    fa: "شناخت، تولید و شکل‌دهی فلزات، آلیاژها و مواد پیشرفته؛ از استخراج و ریخته‌گری تا خوردگی و پوشش‌دهی.",
    en: "Understanding, producing and shaping metals, alloys and advanced materials, from extraction and casting to corrosion and coating.",
  },
  quote: {
    fa: "رشته مهندسی مواد و متالورژی زمینه‌ساز تولید و توسعه انواع مواد مهندسی است که تقریباً در هر جنبه‌ای از زندگی مدرن مورد استفاده قرار می‌گیرند.",
    en: "Materials and metallurgical engineering underlies the production and development of the engineering materials used in almost every part of modern life.",
  },
  about: {
    title: {
      fa: "معرفی گروه",
      en: "About the department",
    },
    intro: {
      fa: "گروه مهندسی مواد و متالورژی دانشگاه صنعتی همدان از سال ۱۳۸۷ آغاز به فعالیت کرده و در دو مقطع کارشناسی و کارشناسی ارشد دانشجو می‌پذیرد. کارشناسی ارشد در دو گرایش شناسایی و انتخاب مواد مهندسی و استخراج فلزات است. در حال حاضر بیش از ۲۰۰ دانشجوی کارشناسی و ۵۰ دانشجوی کارشناسی ارشد در گروه تحصیل می‌کنند. از ورودی ۱۴۰۳ دوره کارشناسی با نام مهندسی و علم مواد برگزار می‌شود.\n\nمهندسان مواد و متالورژی با فرایندهای گوناگون، گستره‌ای از فولادها، فلزات، آلیاژهای آهنی و غیرآهنی و مواد پیشرفته را تولید می‌کنند و با ریخته‌گری، شکل‌دهی و متالورژی پودر، آن‌ها را به قطعاتی مانند ایمپلنت‌های جراحی، تراشه‌های رایانه، خودرو و هواپیما تبدیل می‌کنند. این رشته به طراحی مواد تجدیدپذیر و بازیافت فلزات هم متعهد است و به حفظ محیط زیست کمک می‌کند.\n\nزمینه‌های پژوهشی اعضای هیئت علمی شامل استخراج و تولید فلزات و آلیاژها، ریخته‌گری، شکل‌دهی، عملیات حرارتی، خوردگی و حفاظت فلزات، پوشش‌دهی، سنتز مواد پیشرفته و بازیافت فلزات است. دانشجویان از راه آموزش نظری و عملی، کارآموزی و تجربه پژوهشی آماده می‌شوند و فارغ‌التحصیلان در صنایع فلزی، ریخته‌گری، پوشش‌دهی، کامپوزیت، سرامیک و شیشه، خودرو، نفت و پتروشیمی، نانومواد و زیست‌مواد کار می‌کنند.",
      en: "The Department of Materials and Metallurgical Engineering at Hamedan University of Technology began work in 2008 and admits students at BSc and MSc level. The MSc has two specialisations: identification and selection of engineering materials, and metal extraction. More than 200 BSc students and 50 MSc students are studying in the department at present. From the 2024 intake the BSc is offered as materials science and engineering.\n\nMaterials and metallurgical engineers use a range of processes to produce steels, metals, ferrous and non-ferrous alloys and advanced materials, and turn them by casting, forming and powder metallurgy into parts such as surgical implants, computer chips, cars and aircraft. The field is also committed to designing renewable materials and recycling metals, which helps protect the environment.\n\nThe faculty's research covers the extraction and production of metals and alloys, casting, forming, heat treatment, corrosion and protection of metals, coating, synthesis of advanced materials and metal recycling. Students are prepared through theory and practice, internships and research experience, and graduates work in the metals, casting, coating, composites, ceramics and glass, automotive, oil and petrochemical, nanomaterials and biomaterials industries.",
    },
  },
  milestones: [],
  studentCount: 250,
  headId: "mazdak-eizadi",
  members: [
    {
      id: "mazdak-eizadi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مزدک ایزدی",
        en: "Mazdak Eizadi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411410",
      email: "mazdak.eizadi@gmail.com",
      office: null,
      homepageUrl: "https://materials.hut.ac.ir/~mazdak.eizadi",
      scholarUrl: "https://scholar.google.com/citations?user=ciqsHU13wtMC",
      photo: null,
      lab: null,
    },
    {
      id: "amir-momeni",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "امیر مومنی",
        en: "Amir Momeni",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411473",
      email: null,
      office: null,
      homepageUrl: "https://materials.hut.ac.ir/~momeni",
      scholarUrl: "https://scholar.google.com/citations?user=rxoIoNEAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "akbar-heidarpour",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "اکبر حیدرپور",
        en: "Akbar Heidarpour",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411448",
      email: null,
      office: null,
      homepageUrl: "https://materials.hut.ac.ir/~heidarpour",
      scholarUrl: "https://scholar.google.com/citations?user=-_FC8MoAAAAJ",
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
      id: "omid-bayat",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "امید بیات",
        en: "Omid Bayat",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411306",
      email: null,
      office: null,
      homepageUrl: "https://materials.hut.ac.ir/~obayat",
      scholarUrl: "https://scholar.google.com/citations?user=QXKKkLsAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "mehdi-pourabdoli",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مهدی پورعبدلی",
        en: "Mehdi Pourabdoli",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411445",
      email: null,
      office: null,
      homepageUrl: "https://materials.hut.ac.ir/~mpourabdoli",
      scholarUrl: "https://scholar.google.com/citations?user=yQ3ZD50AAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "samad-ghasemi-najafabadi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "صمد قاسمی نجف‌آبادی",
        en: "Samad Ghasemi Najafabadi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411451",
      email: null,
      office: null,
      homepageUrl: "https://materials.hut.ac.ir/~samad.ghasemi",
      scholarUrl: "https://scholar.google.com/citations?user=8-1oI40AAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "ahmad-ghaderi-hamidi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "احمد قادری حمیدی",
        en: "Ahmad Ghaderi Hamidi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411446",
      email: null,
      office: null,
      homepageUrl: "https://materials.hut.ac.ir/~ghaderi",
      scholarUrl: "https://scholar.google.com/citations?user=ZpUp7GsAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "saeed-karimi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "سعید کریمی",
        en: "Saeed Karimi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411451",
      email: null,
      office: null,
      homepageUrl: "https://materials.hut.ac.ir/~karimi6439",
      scholarUrl: "https://scholar.google.com/citations?user=3ZboefAAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "maryam-molaei",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مریم مولایی",
        en: "Maryam Molaei",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: "https://materials.hut.ac.ir/~m.molaie93",
      scholarUrl: "https://scholar.google.com/citations?user=dthzQc0AAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "babak-ghorbanian",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "بابک قربانیان",
        en: "Babak Ghorbanian",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: null,
      scholarUrl: "https://scholar.google.com/citations?user=KrtcNTUAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "ahmad-nasri",
      kind: "staff",
      honorific: null,
      name: {
        fa: "احمد نثری",
        en: "Ahmad Nasri",
      },
      rank: null,
      jobTitle: {
        fa: "کارشناس گروه آموزشی",
        en: "Department officer",
      },
      phone: "08138411222",
      email: null,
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
      fa: "۳ حوزه و دو مقطع. هر کارت نشان می‌دهد آن حوزه در کدام مقطع دانشجو می‌پذیرد.",
      en: "3 fields, two degrees. Each card shows the degrees it admits students to.",
    },
    items: [
      {
        id: "materials",
        key: "materials",
        name: {
          fa: "مهندسی مواد",
          en: "Materials engineering",
        },
        summary: {
          fa: "از ساختار بلوری تا قطعه ساخته‌شده",
          en: "From crystal structure to a finished part",
        },
        tracks: [
          {
            id: "materials-bsc-materials-science-and",
            degree: "bsc",
            name: {
              fa: "مهندسی و علم مواد",
              en: "Materials science and engineering",
            },
            note: {
              fa: "ورودی ۱۴۰۳ به بعد",
              en: "students admitted from 2024",
            },
            files: [],
          },
          {
            id: "materials-bsc-materials-and-metallurgical",
            degree: "bsc",
            name: {
              fa: "مهندسی مواد و متالورژی",
              en: "Materials and metallurgical engineering",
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
        id: "selection",
        key: "selection",
        name: {
          fa: "شناسایی و انتخاب مواد",
          en: "Materials identification and selection",
        },
        summary: {
          fa: "شناخت ساختار و خواص، و گزینش ماده مناسب",
          en: "Knowing structure and properties, and choosing the right material",
        },
        tracks: [
          {
            id: "selection-msc-identification-and-selection",
            degree: "msc",
            name: {
              fa: "شناسایی و انتخاب مواد مهندسی",
              en: "Identification and selection of engineering materials",
            },
            note: null,
            files: [],
          },
        ],
      },
      {
        id: "extraction",
        key: "extraction",
        name: {
          fa: "استخراج فلزات",
          en: "Metal extraction",
        },
        summary: {
          fa: "از سنگ معدن تا فلز؛ فرایندهای حرارتی، محلولی و الکتریکی",
          en: "From ore to metal through heat, solution and electricity",
        },
        tracks: [
          {
            id: "extraction-msc-metal-extraction",
            degree: "msc",
            name: {
              fa: "استخراج فلزات",
              en: "Metal extraction",
            },
            note: null,
            files: [],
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
        id: "bsc-materials-science-and-engineering-bsc-course",
        degree: "bsc",
        title: {
          fa: "فهرست دروس کارشناسی مهندسی و علم مواد، ورودی ۱۴۰۳ به بعد",
          en: "Materials science and engineering BSc course list, from 2024",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://www.hut.ac.ir/documents/79224/503183/Course+List-HUT+Materials+Group+%281%29.pdf/d7ae7c6a-82bd-f497-5676-c55b600f1bd8?t=1735969386720",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "msc-materials-and-metallurgical-engineering-msc-course",
        degree: "msc",
        title: {
          fa: "فهرست دروس کارشناسی ارشد مهندسی مواد و متالورژی",
          en: "Materials and metallurgical engineering MSc course list",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://materials.hut.ac.ir/documents/79224/503183/%D8%AF%D8%B1%D9%88%D8%B3+%D8%A7%D8%B1%D8%B4%D8%AF.pdf/5de8e598-6dfd-07a8-0e22-1ac33841ca48?t=1760246429125",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-materials-and-metallurgical-engineering-bsc-chart",
        degree: "bsc",
        title: {
          fa: "چارت درسی کارشناسی مهندسی مواد و متالورژی، قبل از ۱۴۰۳",
          en: "Materials and metallurgical engineering BSc chart, before 2024",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://materials.hut.ac.ir/documents/79224/503183/Course+Chart-HUT+Materials+Group.pdf/eaa2b884-fe28-dfdf-cc0e-28b871522670?t=1639332067375",
            format: "pdf",
          },
        ],
        archived: true,
      },
      {
        id: "bsc-materials-and-metallurgical-engineering-bsc-course",
        degree: "bsc",
        title: {
          fa: "فهرست دروس کارشناسی مهندسی مواد و متالورژی، قبل از ۱۴۰۳",
          en: "Materials and metallurgical engineering BSc course list, before 2024",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://materials.hut.ac.ir/documents/79224/503183/Course+List-HUT+Materials+Group.pdf/49b5d546-21e9-af3d-11d9-05623741ed8d?t=1639332067549",
            format: "pdf",
          },
        ],
        archived: true,
      },
    ],
  },
};
