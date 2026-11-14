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

/*===== Chemical Engineering Department =====*/
// Its page (`/departments/chem`): its name over its drawing with its figures, what it is and who runs it, its fields, its
// faculty, its labs, its curriculum files. Its `<title>`, search description and name in menus and lists are the
// registry's (`src/lib/pages.ts`). Its people are here, the labs page's too: a member's part there is `lab`. The labs
// themselves are the labs page's document (`department-chem-labs.ts`), which this page reads for their names.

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
          /** Names the field's drawing (`/images/departments/chem/field-<key>.webp`). */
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
    fa: "مهندسی شیمی",
    en: "Chemical Engineering",
  },
  lede: {
    fa: "طراحی و راه‌اندازی واحدهای صنعتی واکنش و جداسازی؛ از پالایشگاه و پتروشیمی تا صنایع غذایی و دارویی.",
    en: "Designing and running the industrial units that react and separate, from refineries and petrochemicals to food and pharmaceuticals.",
  },
  quote: {
    fa: "هدف نهایی از طراحی یک فرایند رسیدن به محصولی با کیفیت مناسب است که بازار هدف می‌خواهد.",
    en: "The final aim of designing a process is a product of the right quality, the one the target market wants.",
  },
  about: {
    title: {
      fa: "معرفی گروه",
      en: "About the department",
    },
    intro: {
      fa: "مهندسی شیمی علم طراحی و ساخت واحدهای صنعتی تولید محصولات شیمیایی است که بر مبانی شیمیایی و فیزیکی تکیه دارد و در آن‌ها معمولاً واحدهای واکنش و جداسازی دیده می‌شود. پیش از خرید و ساخت تجهیزات و آزمودن فرایند، با دانش مهندسی شیمی می‌توان ترکیب اجزا و مقدار انرژی و کار مصرفی را به دست آورد.\n\nگروه مهندسی شیمی دانشگاه صنعتی همدان در مهر ۱۳۸۸ با دوره کارشناسی آغاز شد. کارشناسی ارشد طراحی فرایند در سال ۱۳۹۲ و کارشناسی ارشد ترموسینتیک و کاتالیست در سال ۱۴۰۰ به آن افزوده شد.\n\nهدف گروه تربیت نیروی متخصص برای صنایع شیمیایی، پتروشیمی، پالایشگاهی، غذایی و دارویی، و مربیان پژوهشی و آموزشی برای مراکز علمی، پارک‌های فناوری و شرکت‌های مرتبط است. پژوهش‌های گروه شامل ساخت و شناسایی غشاها و کاربرد آن‌ها در جداسازی، ساخت پایلوت‌های جداسازی غشایی، سنتز پلی‌پروپیلن مقاوم در برابر خش، راه‌اندازی پایلوت تولید پروتئین تک‌یاخته و ساخت انواع جاذب‌هاست.",
      en: "Chemical engineering is the science of designing and building industrial units that make chemical products. It rests on chemical and physical principles, and these units usually include reaction and separation steps. Before equipment is bought and built and the process is tested, chemical engineering knowledge gives the composition of every stream and the energy and work the process uses.\n\nThe Chemical Engineering Department at Hamedan University of Technology began in Mehr 1388 (autumn 2009) with the BSc. The MSc in process design followed in 2013 and the MSc in thermokinetics and catalysts in 2021.\n\nThe department aims to train specialists for the chemical, petrochemical, refining, food and pharmaceutical industries, and teachers and researchers for academic centres, technology parks and related companies. Its research includes making and characterising membranes and using them in separation, building membrane-separation pilots, synthesising scratch-resistant polypropylene, starting a single-cell protein pilot and making a range of adsorbents.",
    },
  },
  milestones: [
    {
      id: "2009-09-23",
      on: "2009-09-23",
      label: {
        fa: "کارشناسی مهندسی شیمی",
        en: "BSc in chemical engineering",
      },
    },
    {
      id: "2013-03-21",
      on: "2013-03-21",
      label: {
        fa: "کارشناسی ارشد طراحی فرایند",
        en: "MSc in process design",
      },
    },
    {
      id: "2021-03-21",
      on: "2021-03-21",
      label: {
        fa: "کارشناسی ارشد ترموسینتیک و کاتالیست",
        en: "MSc in thermokinetics and catalysts",
      },
    },
  ],
  studentCount: null,
  headId: "jaber-yousefi-seif",
  members: [
    {
      id: "jaber-yousefi-seif",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "جابر یوسفی سیف",
        en: "Jaber Yousefi Seif",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411453",
      email: null,
      office: null,
      homepageUrl: "https://chemeng.hut.ac.ir/~jaber.yosofi",
      scholarUrl: "https://scholar.google.com/citations?user=ZDUMb9cAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "majid-pakizeh",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مجید پاکیزه",
        en: "Majid Pakizeh",
      },
      rank: "professor",
      jobTitle: null,
      phone: "08138411473",
      email: null,
      office: null,
      homepageUrl: "https://chemeng.hut.ac.ir/~pakizeh",
      scholarUrl: "https://scholar.google.com/citations?user=5LtMpegAAAAJ",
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
      id: "alireza-bahramian",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "علیرضا بهرامیان",
        en: "Alireza Bahramian",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411465",
      email: null,
      office: null,
      homepageUrl: "https://chemeng.hut.ac.ir/~bahramian",
      scholarUrl: "https://scholar.google.com/citations?user=THEfZqQAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "alireza-sabzevari",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "علیرضا سبزواری",
        en: "Alireza Sabzevari",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411000",
      email: null,
      office: null,
      homepageUrl: "https://chemeng.hut.ac.ir/~a.sabzvari",
      scholarUrl: "https://scholar.google.com/citations?user=g_L7PGoAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "masoud-vesali-naseh",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مسعود وصالی ناصح",
        en: "Masoud Vesali Naseh",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411460",
      email: null,
      office: null,
      homepageUrl: "https://chemeng.hut.ac.ir/~masood.vesali",
      scholarUrl: "https://scholar.google.com/citations?user=D6gQi8QAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "hadi-sobhani",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "هادی سبحانی",
        en: "Hadi Sobhani",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411458",
      email: null,
      office: null,
      homepageUrl: "https://chemeng.hut.ac.ir/~sobhani",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "bijan-medi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "بیژن مدی",
        en: "Bijan Medi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411452",
      email: null,
      office: null,
      homepageUrl: "https://chemeng.hut.ac.ir/~medi",
      scholarUrl: "https://scholar.google.com/citations?user=sxUbaBoAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "abolfazl-shojaeian",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "ابوالفضل شجاعیان",
        en: "Abolfazl Shojaeian",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411459",
      email: null,
      office: null,
      homepageUrl: "https://chemeng.hut.ac.ir/~shojaeian",
      scholarUrl: "https://scholar.google.com/citations?user=xFmhFScAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "mojtaba-rasteh",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مجتبی رسته",
        en: "Mojtaba Rasteh",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411458",
      email: null,
      office: null,
      homepageUrl: "https://chemeng.hut.ac.ir/~moj167",
      scholarUrl: "https://scholar.google.com/citations?user=OxOlBPcAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "mohammad-bagher-sobhani-matin",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "محمدباقر سبحانی متین",
        en: "Mohammad Bagher Sobhani Matin",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411448",
      email: null,
      office: null,
      homepageUrl: "https://chemeng.hut.ac.ir/~m.b.s.matin/home",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "maryam-sahraro",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مریم صحرارو",
        en: "Maryam Sahraro",
      },
      rank: null,
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: null,
      scholarUrl: "https://scholar.google.com/citations?user=y_w5bMgAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "zahra-roohi",
      kind: "staff",
      honorific: null,
      name: {
        fa: "زهرا روحی",
        en: "Zahra Roohi",
      },
      rank: null,
      jobTitle: {
        fa: "کارشناس گروه و آزمایشگاه",
        en: "Department and lab officer",
      },
      phone: "08138411304",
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
        id: "chemical",
        key: "chemical",
        name: {
          fa: "مهندسی شیمی",
          en: "Chemical engineering",
        },
        summary: {
          fa: "از مبانی شیمیایی و فیزیکی تا طراحی واحد صنعتی",
          en: "From chemical and physical principles to an industrial unit",
        },
        tracks: [
          {
            id: "chemical-bsc-chemical-engineering",
            degree: "bsc",
            name: {
              fa: "مهندسی شیمی",
              en: "Chemical engineering",
            },
            note: null,
            files: [],
          },
        ],
      },
      {
        id: "process",
        key: "process",
        name: {
          fa: "طراحی فرایند",
          en: "Process design",
        },
        summary: {
          fa: "طراحی، شبیه‌سازی و کنترل فرایندهای شیمیایی",
          en: "Designing, simulating and controlling chemical processes",
        },
        tracks: [
          {
            id: "process-msc-process-design",
            degree: "msc",
            name: {
              fa: "طراحی فرایند",
              en: "Process design",
            },
            note: null,
            files: [],
          },
        ],
      },
      {
        id: "catalyst",
        key: "catalyst",
        name: {
          fa: "ترموسینتیک و کاتالیست",
          en: "Thermokinetics and catalysts",
        },
        summary: {
          fa: "ترمودینامیک و سرعت واکنش‌ها، و طراحی کاتالیست",
          en: "The thermodynamics and rates of reactions, and catalyst design",
        },
        tracks: [
          {
            id: "catalyst-msc-thermokinetics-and-catalysts",
            degree: "msc",
            name: {
              fa: "ترموسینتیک و کاتالیست",
              en: "Thermokinetics and catalysts",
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
        id: "bsc-form-for-students-use-of-the",
        degree: "bsc",
        title: {
          fa: "فرم بهره‌مندی دانشجویان از آزمایشگاه‌های گروه مهندسی شیمی",
          en: "Form for students' use of the chemical engineering labs",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "http://hut.sain.ir/documents/79252/0/%D9%81%D8%B1%D9%85+%D8%A8%D9%87%D8%B1%D9%87+%D9%85%D9%86%D8%AF%D9%8A+%D8%AF%D8%A7%D9%86%D8%B4%D8%AC%D9%88%DB%8C%D8%A7%D9%86+%D8%A7%D8%B2+%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87+%D9%87%D8%A7%D9%8A+%DA%AF%D8%B1%D9%88%D9%87+%D9%85%D9%87%D9%86%D8%AF%D8%B3%DB%8C+%D8%B4%DB%8C%D9%85%DB%8C+pdf.pdf/6a35afd3-43ad-25de-6b98-42e3b3ea980f?t=1628402065511",
            format: "pdf",
          },
        ],
        archived: false,
      },
    ],
  },
};
