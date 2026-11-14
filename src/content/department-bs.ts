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

/*===== Basic Sciences Department =====*/
// Its page (`/departments/bs`): its name over its drawing with its figures, what it is and who runs it, its fields, its
// faculty, its labs, its curriculum files. Its `<title>`, search description and name in menus and lists are the
// registry's (`src/lib/pages.ts`). Its people are here, the labs page's too: a member's part there is `lab`. The labs
// themselves are the labs page's document (`department-bs-labs.ts`), which this page reads for their names.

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
          /** Names the field's drawing (`/images/departments/bs/field-<key>.webp`). */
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
    fa: "علوم پایه",
    en: "Basic Sciences",
  },
  lede: {
    fa: "ریاضی، فیزیک و شیمی؛ دانشی که پایه‌ی همه‌ی رشته‌های مهندسی دانشگاه است.",
    en: "Mathematics, physics and chemistry: the knowledge every engineering field at the university is built on.",
  },
  quote: null,
  about: {
    title: {
      fa: "معرفی گروه",
      en: "About the department",
    },
    intro: {
      fa: "نظر به اهمیت دروس علوم پایه برای دانشجویان رشته‌های مهندسی دانشگاه، گروه علوم پایه در تیر ۱۳۸۸ تشکیل شد.\n\nگروه دروس علوم پایه، یعنی ریاضی، فیزیک و شیمی، را برای رشته‌های مهندسی ارائه می‌کند، در رشته‌های گوناگون علوم پایه پروژه‌های علمی، بنیادی و کاربردی انجام می‌دهد، دروس تخصصی و اختیاری را با تأکید بر اصول و مبانی علمی برای رشته‌های دانشگاه برگزار می‌کند و اصول کار آزمایشگاهی را آموزش می‌دهد.\n\nاعضای هیئت علمی گروه در رشته‌های ریاضی، فیزیک و شیمی هستند. تأسیس گرایش‌های بین‌رشته‌ای، از جمله نانوفیزیک، نانوشیمی و علوم کامپیوتر، در مقاطع کارشناسی ارشد و دکتری از برنامه‌های آینده‌ی گروه است.",
      en: "Because the basic sciences matter so much to the university's engineering students, the Basic Sciences Department was formed in Tir 1388 (summer 2009).\n\nThe department teaches the basic science courses, mathematics, physics and chemistry, to the engineering fields. It carries out scientific, fundamental and applied projects across the basic sciences, offers specialised and elective courses with an emphasis on scientific principles for the university's fields, and teaches the principles of laboratory work.\n\nIts faculty work in mathematics, physics and chemistry. Among its plans is to start interdisciplinary tracks, including nanophysics, nanochemistry and computer science, at the MSc and PhD levels.",
    },
  },
  milestones: [
    {
      id: "2009-06-22",
      on: "2009-06-22",
      label: {
        fa: "تشکیل گروه علوم پایه",
        en: "The department is formed",
      },
    },
  ],
  studentCount: null,
  headId: "mojgan-najafi",
  members: [
    {
      id: "mojgan-najafi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مژگان نجفی",
        en: "Mojgan Najafi",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411450",
      email: "m.najafi@hut.ac.ir",
      office: null,
      homepageUrl: "https://bs.hut.ac.ir/~mojgannajafi1",
      scholarUrl: "https://scholar.google.com/citations?user=FC8ENsgAAAAJ",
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
      id: "majid-rezaeivala",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مجید رضایی‌والا",
        en: "Majid Rezaeivala",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411501",
      email: "mrezaeivala@hut.ac.ir",
      office: null,
      homepageUrl: "https://bs.hut.ac.ir/~mrezaeivala",
      scholarUrl: "https://scholar.google.com/citations?user=9uQLK8QAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "hamid-goudarzi-afshar",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "حمید گودرزی افشار",
        en: "Hamid Goudarzi Afshar",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411101",
      email: "goudarziafshar@hut.ac.ir",
      office: null,
      homepageUrl: "https://bs.hut.ac.ir/~hamid_gafshar",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "mojtaba-mazaheri",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مجتبی مظاهری",
        en: "Mojtaba Mazaheri",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411566",
      email: "mojtaba.mazaheri@hut.ac.ir",
      office: null,
      homepageUrl: "https://bs.hut.ac.ir/~mojtaba.mazaheri",
      scholarUrl: "https://scholar.google.com/citations?user=m1IT04gAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "saeed-daneshyar",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "سعید دانشیار",
        en: "Saeed Daneshyar",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411316",
      email: null,
      office: null,
      homepageUrl: "https://bs.hut.ac.ir/~s.daneshyar",
      scholarUrl: "https://scholar.google.com/citations?user=2zagYQ4AAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "lotfollah-karimi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "لطف‌الله کریمی",
        en: "Lotfollah Karimi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411505",
      email: "lkarimi@hut.ac.ir",
      office: null,
      homepageUrl: "https://bs.hut.ac.ir/~lkarimi",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "sanaz-bojari",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "ساناز بوجاری",
        en: "Sanaz Bojari",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411100",
      email: "sanaz.bojari@hut.ac.ir",
      office: null,
      homepageUrl: "https://bs.hut.ac.ir/~s.bojari",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "samina-bidmeshkipour",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "ثمینا بیدمشکی‌پور",
        en: "Samina Bidmeshkipour",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411316",
      email: "s.bidmeshkipour@hut.ac.ir",
      office: null,
      homepageUrl: "https://bs.hut.ac.ir/~s.bidmeshkipour",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "amjad-salari",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "امجد سالاری",
        en: "Amjad Salari",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: "a.salari@hut.ac.ir",
      office: null,
      homepageUrl: "https://bs.hut.ac.ir/~a.salari",
      scholarUrl: "https://scholar.google.com/citations?user=dhC7QaAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "ghasem-shiravand",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "قاسم شیراوند",
        en: "Ghasem Shiravand",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: "https://bs.hut.ac.ir/~gshiravand",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "mojtaba-kianpour",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مجتبی کیانپور",
        en: "Mojtaba Kianpour",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: null,
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "omid-hamidi",
      kind: "faculty",
      honorific: null,
      name: {
        fa: "امید حمیدی",
        en: "Omid Hamidi",
      },
      rank: "lecturer",
      jobTitle: null,
      phone: "08138411226",
      email: "omid_hamidi@hut.ac.ir",
      office: null,
      homepageUrl: "https://bs.hut.ac.ir/~omidhamidi77",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "mohammad-bahrami-moghaddas",
      kind: "staff",
      honorific: null,
      name: {
        fa: "محمد بهرامی مقدس",
        en: "Mohammad Bahrami Moghaddas",
      },
      rank: null,
      jobTitle: {
        fa: "کارشناس آزمایشگاه",
        en: "Lab expert",
      },
      phone: "08138411223",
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
      fa: "حوزه‌های آموزشی",
      en: "Subject areas",
    },
    lede: {
      fa: "۳ حوزه، که گروه دروس آن‌ها را برای دانشجویان همه رشته‌های دانشگاه ارائه می‌کند.",
      en: "3 subject areas, taught to students of every programme at the university.",
    },
    items: [
      {
        id: "math",
        key: "math",
        name: {
          fa: "ریاضی",
          en: "Mathematics",
        },
        summary: {
          fa: "حسابان، معادلات دیفرانسیل و ریاضیات مهندسی برای همه‌ی رشته‌ها",
          en: "Calculus, differential equations and engineering mathematics for every field",
        },
        tracks: [],
      },
      {
        id: "physics",
        key: "physics",
        name: {
          fa: "فیزیک",
          en: "Physics",
        },
        summary: {
          fa: "مکانیک، الکتریسیته و نور، با آزمایشگاه فیزیک",
          en: "Mechanics, electricity and light, with the physics labs",
        },
        tracks: [],
      },
      {
        id: "chemistry",
        key: "chemistry",
        name: {
          fa: "شیمی",
          en: "Chemistry",
        },
        summary: {
          fa: "شیمی عمومی و اصول کار آزمایشگاهی",
          en: "General chemistry and the principles of laboratory work",
        },
        tracks: [],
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
    items: [],
  },
};
