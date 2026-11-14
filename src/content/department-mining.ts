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

/*===== Mining Engineering Department =====*/
// Its page (`/departments/mining`): its name over its drawing with its figures, what it is and who runs it, its fields, its
// faculty, its labs, its curriculum files. Its `<title>`, search description and name in menus and lists are the
// registry's (`src/lib/pages.ts`). Its people are here, the labs page's too: a member's part there is `lab`. The labs
// themselves are the labs page's document (`department-mining-labs.ts`), which this page reads for their names.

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
          /** Names the field's drawing (`/images/departments/mining/field-<key>.webp`). */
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
    fa: "مهندسی معدن",
    en: "Mining Engineering",
  },
  lede: {
    fa: "شناخت، اکتشاف و استخراج منابع معدنی؛ از سنگ و زمین تا فراوری و طراحی معدن.",
    en: "Finding, understanding and extracting mineral resources, from rock and ground to processing and mine design.",
  },
  quote: {
    fa: "آموزش‌هایی که به دانشجویان کارشناسی معدن ارائه می‌شود، دانش و مهارت لازم برای پاسخ به نیازهای بخش‌های گوناگون صنعت را به فارغ‌التحصیلان می‌دهد.",
    en: "The teaching offered to mining students gives graduates the knowledge and skills to meet the needs of the different parts of industry.",
  },
  about: {
    title: {
      fa: "معرفی گروه",
      en: "About the department",
    },
    intro: {
      fa: "گروه مهندسی معدن دانشگاه صنعتی همدان در مقطع کارشناسی دانشجو می‌پذیرد. استان همدان ظرفیت اجرایی و پژوهشی بالایی در صنایع گوناگون دارد و با پیشرفت صنعتی استان، نیاز به نیروی کارآمد روزبه‌روز بیشتر می‌شود.\n\nگروه با تکیه بر هیئت علمی متخصص و تجهیزات آزمایشگاهی و پژوهشی مناسب، نیروهای متخصص معدن را برای استان همدان و غرب کشور تربیت می‌کند. آزمایشگاه‌های گروه شامل مکانیک سنگ، فراوری مواد معدنی، سنگ‌شناسی و کانی‌شناسی، ژئوفیزیک و کارتوگرافی، نقشه‌برداری و طراحی معادن است.",
      en: "The Department of Mining Engineering at Hamedan University of Technology admits students at BSc level. Hamedan province has a high capacity for practice and research across many industries, and as the province's industry grows, the need for capable people grows with it.\n\nWith a specialist faculty and suitable laboratory and research equipment, the department trains mining specialists for Hamedan province and the west of the country. Its laboratories cover rock mechanics, mineral processing, petrology and mineralogy, geophysics, and cartography, surveying and mine design.",
    },
  },
  milestones: [],
  studentCount: null,
  headId: "sasan-ghorbani",
  members: [
    {
      id: "sasan-ghorbani",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "ساسان قربانی",
        en: "Sasan Ghorbani",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: "https://me.hut.ac.ir/~sasan_gh22",
      scholarUrl: "https://scholar.google.com/citations?user=vA8KFO8AAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "vahab-sarfarazi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "وهاب سرفرازی",
        en: "Vahab Sarfarazi",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411409",
      email: null,
      office: null,
      homepageUrl: "https://me.hut.ac.ir/~vahab.sarfarazi",
      scholarUrl: "https://scholar.google.com/citations?user=lE6fXG0AAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "hesam-dehghani",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "حسام دهقانی",
        en: "Hesam Dehghani",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411405",
      email: null,
      office: null,
      homepageUrl: "https://me.hut.ac.ir/~dehghani",
      scholarUrl: "https://scholar.google.com/citations?user=-qGSe0EAAAAJ",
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
      id: "nima-babanouri",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "نیما بابانوری",
        en: "Nima Babanouri",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411421",
      email: null,
      office: null,
      homepageUrl: "https://me.hut.ac.ir/~babanouri",
      scholarUrl: "https://scholar.google.com/citations?user=wUoJKnwAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "zohreh-rezaei",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "زهره رضائی",
        en: "Zohreh Rezaei",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: "https://me.hut.ac.ir/~zrezaey",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "zohreh-hosseinzadeh-khorzoghi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "زهره حسین‌زاده خرزوقی",
        en: "Zohreh Hosseinzadeh Khorzoghi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: "https://me.hut.ac.ir/~zhoseinzadeh",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
  ],
  fields: {
    title: {
      fa: "گرایش‌ها",
      en: "Fields of study",
    },
    lede: {
      fa: "۱ حوزه و دو مقطع. هر کارت نشان می‌دهد آن حوزه در کدام مقطع دانشجو می‌پذیرد.",
      en: "1 field, two degrees. Each card shows the degrees it admits students to.",
    },
    items: [
      {
        id: "mining",
        key: "mining",
        name: {
          fa: "مهندسی معدن",
          en: "Mining engineering",
        },
        summary: {
          fa: "از شناخت سنگ و زمین تا طراحی و بهره‌برداری معدن",
          en: "From knowing rock and ground to designing and running a mine",
        },
        tracks: [
          {
            id: "mining-bsc-mining-engineering",
            degree: "bsc",
            name: {
              fa: "مهندسی معدن",
              en: "Mining engineering",
            },
            note: {
              fa: "ورودی ۱۳۹۸ به بعد",
              en: "students admitted from 2019",
            },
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
        id: "bsc-mining-engineering-bsc-chart-from-2019",
        degree: "bsc",
        title: {
          fa: "چارت درسی کارشناسی مهندسی معدن، ورودی ۱۳۹۸ به بعد",
          en: "Mining engineering BSc chart, from 2019",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://me.hut.ac.ir/documents/79245/0/%D9%85%D8%B9%D8%AF%D9%86.pdf/01bb525d-e6c2-838a-81d6-34a2068c6e10?t=1768124704713",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-mining-engineering-bsc-eight-semester-plan",
        degree: "bsc",
        title: {
          fa: "برنامه هشت‌ترمه کارشناسی مهندسی معدن، ورودی ۱۳۹۸",
          en: "Mining engineering BSc eight-semester plan, 2019 intake",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://me.hut.ac.ir/documents/79245/0/%D9%87%D8%B4%D8%AA+%D8%AA%D8%B1%D9%85%D9%87.pdf/f713c7aa-69fe-aa54-be22-235216492a9f?t=1628493653018",
            format: "pdf",
          },
        ],
        archived: false,
      },
    ],
  },
};
