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

/*===== Electrical Engineering Department =====*/
// Its page (`/departments/ee`): its name over its drawing with its figures, what it is and who runs it, its fields, its
// faculty, its labs, its curriculum files. Its `<title>`, search description and name in menus and lists are the
// registry's (`src/lib/pages.ts`). Its people are here, the labs page's too: a member's part there is `lab`. The labs
// themselves are the labs page's document (`department-ee-labs.ts`), which this page reads for their names.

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
          /** Names the field's drawing (`/images/departments/ee/field-<key>.webp`). */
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
    fa: "مهندسی برق",
    en: "Electrical Engineering",
  },
  lede: {
    fa: "مطالعه و کاربرد الکتریسیته، الکترونیک و الکترومغناطیس؛ از افزاره‌های نانومقیاس و مدارهای مجتمع تا ماشین‌های الکتریکی و شبکه‌های قدرت.",
    en: "The study and use of electricity, electronics and electromagnetism, from nanoscale devices and integrated circuits to electric machines and power grids.",
  },
  quote: {
    fa: "بسیاری از پیشرفت‌های دنیای امروز در علوم و فنون مختلف، مرهون توسعه‌هایی است که در این رشته صورت گرفته است.",
    en: "Much of today's progress across science and technology rests on advances made in this field.",
  },
  about: {
    title: {
      fa: "معرفی گروه",
      en: "About the department",
    },
    intro: {
      fa: "مهندسی برق یکی از گسترده‌ترین، به‌روزترین و کاربردی‌ترین رشته‌های فنی و مهندسی است. افزون بر فناوری، مبانی نظری حوزه‌های مختلف آن (الکترونیک، مخابرات، سخت‌افزار و سیستم‌های دیجیتال، قدرت و کنترل) راهگشای بسیاری از رشته‌ها و تخصص‌های علمی بوده است.\n\nگروه مهندسی برق دانشگاه صنعتی همدان از مهر ۱۳۸۵ با پذیرش دانشجوی کارشناسی در گرایش کنترل آغاز به کار کرد و امروز در سه گرایش الکترونیک، کنترل و مخابرات دانشجوی کارشناسی می‌پذیرد. دوره کارشناسی ارشد از مهر ۱۳۹۲ با گرایش کنترل آغاز شد و اکنون در پنج گرایش فعال است. گروه با حدود ۵۰۰ دانشجوی فعال، یکی از مراکز مهم آموزش و پژوهش و تربیت نیروی متخصص برای صنعت است.",
      en: "Electrical engineering is one of the broadest, most current and most applied branches of engineering. Beyond the technology itself, the theory behind its areas (electronics, telecommunications, digital hardware and systems, power and control) has opened the way for many other sciences and specialities.\n\nThe Department of Electrical Engineering at Hamedan University of Technology opened in September 2006 with a BSc in control, and today admits BSc students in electronics, control and telecommunications. Its MSc programme began in September 2013 in control and now runs in five specialisations. With about 500 students, the department is a major centre for teaching and research, and for training specialists for industry.",
    },
  },
  milestones: [
    {
      id: "2006-09-23",
      on: "2006-09-23",
      label: {
        fa: "کارشناسی کنترل",
        en: "BSc in control",
      },
    },
    {
      id: "2013-09-23",
      on: "2013-09-23",
      label: {
        fa: "کارشناسی ارشد کنترل",
        en: "MSc in control",
      },
    },
  ],
  studentCount: 500,
  headId: "shoaib-babaei-touski",
  members: [
    {
      id: "shoaib-babaei-touski",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "شعیب بابایی توسکی",
        en: "Shoaib Babaei Touski",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411526",
      email: "s.b.touski@gmail.com",
      office: {
        fa: "ساختمان اصلی، بال شرقی",
        en: "Main building, east wing",
      },
      homepageUrl: "https://ee.hut.ac.ir/~s.b.touski",
      scholarUrl: "https://scholar.google.com/scholar?q=babaei+tooski",
      photo: null,
      lab: null,
    },
    {
      id: "hadi-delavari",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "هادی دلاوری",
        en: "Hadi Delavari",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411528",
      email: "delavari@hut.ac.ir",
      office: {
        fa: "ساختمان اصلی، بال شرقی، طبقه ۴",
        en: "Main building, east wing, 4th floor",
      },
      homepageUrl: "https://ee.hut.ac.ir/~hdelavary",
      scholarUrl: "https://scholar.google.com/citations?user=kqP3cGkAAAAJ",
      photo: null,
      lab: {
        role: "supervisor",
        note: {
          fa: "سرپرست آزمایشگاه کنترل",
          en: "Control lab supervisor",
        },
      },
    },
    {
      id: "hamidreza-shahdoosti",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "حمیدرضا شاه‌دوستی",
        en: "Hamidreza Shahdoosti",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411529",
      email: "h.doosti@hut.ac.ir",
      office: {
        fa: "ساختمان اصلی، بال شرقی، طبقه ۴",
        en: "Main building, east wing, 4th floor",
      },
      homepageUrl: "https://ee.hut.ac.ir/~h.doosti",
      scholarUrl: "https://scholar.google.com/citations?user=ZCmWy4IAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "seyed-mohammad-azimi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "سید محمد عظیمی",
        en: "Seyed Mohammad Azimi",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411226",
      email: "azimi@hut.ac.ir",
      office: {
        fa: "ساختمان فرشچیان، اتاق ۱۱۰",
        en: "Farshchian building, room 110",
      },
      homepageUrl: "https://ee.hut.ac.ir/~azimismpe",
      scholarUrl: "https://scholar.google.com/citations?user=yHUoj3wAAAAJ",
      photo: null,
      lab: {
        role: "supervisor",
        note: {
          fa: "سرپرست آزمایشگاه قدرت",
          en: "Power lab supervisor",
        },
      },
    },
    {
      id: "alireza-kokabi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "علیرضا کوکبی",
        en: "Alireza Kokabi",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411525",
      email: "alireza.kokabi@gmail.com",
      office: {
        fa: "ساختمان اصلی، بال شرقی، طبقه ۴",
        en: "Main building, east wing, 4th floor",
      },
      homepageUrl: "https://ee.hut.ac.ir/~alireza.kokabi",
      scholarUrl: "https://scholar.google.com/citations?user=aXzM2sEAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "abbas-fattahi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "عباس فتاحی",
        en: "Abbas Fattahi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411554",
      email: "fattahi@hut.ac.ir",
      office: {
        fa: "ساختمان فرشچیان، طبقه ۵",
        en: "Farshchian building, 5th floor",
      },
      homepageUrl: "https://ee.hut.ac.ir/~af_meyabadi",
      scholarUrl: "https://scholar.google.com/citations?user=BJtQCcEAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "seyed-mohammad-mahdi-moosavi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "سید محمدمهدی موسوی",
        en: "Seyed Mohammad Mahdi Moosavi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411516",
      email: "moosavi@hut.ac.ir",
      office: {
        fa: "ساختمان فرشچیان، طبقه ۶",
        en: "Farshchian building, 6th floor",
      },
      homepageUrl: "https://ee.hut.ac.ir/~moosavi",
      scholarUrl: "https://scholar.google.com/citations?user=BztLdxAAAAAJ",
      photo: null,
      lab: {
        role: "supervisor",
        note: {
          fa: "سرپرست آزمایشگاه تحقیقاتی",
          en: "Research lab supervisor",
        },
      },
    },
    {
      id: "ramezanali-naghizadeh",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "رمضانعلی نقی‌زاده",
        en: "Ramezanali Naghizadeh",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411567",
      email: "ra.naghizadeh@gmail.com",
      office: {
        fa: "ساختمان فرشچیان، طبقه ۶",
        en: "Farshchian building, 6th floor",
      },
      homepageUrl: "https://ee.hut.ac.ir/~ra.naghizadeh",
      scholarUrl: "https://scholar.google.com/citations?user=7pWGuiEAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "ghasem-alipoor",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "قاسم علی‌پور",
        en: "Ghasem Alipoor",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411530",
      email: "g.alipoor@gmail.com",
      office: {
        fa: "ساختمان اصلی، بال شرقی، طبقه ۴",
        en: "Main building, east wing, 4th floor",
      },
      homepageUrl: "https://ee.hut.ac.ir/~alipoor",
      scholarUrl: "https://scholar.google.com/citations?user=Gyq2VscAAAAJ",
      photo: null,
      lab: {
        role: "supervisor",
        note: {
          fa: "سرپرست آزمایشگاه مخابرات",
          en: "Communications lab supervisor",
        },
      },
    },
    {
      id: "siavash-rajabi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "سیاوش رجبی",
        en: "Siavash Rajabi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411535",
      email: "siavash.rajabi@gmail.com",
      office: {
        fa: "ساختمان اصلی، بال شرقی، طبقه ۴",
        en: "Main building, east wing, 4th floor",
      },
      homepageUrl: "https://ee.hut.ac.ir/~siavash.rajabi",
      scholarUrl: "https://scholar.google.com/citations?user=QhTEvqsAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "mojtaba-hosseini-toodeshki",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "مجتبی حسینی تودشکی",
        en: "Mojtaba Hosseini Toodeshki",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411524",
      email: "mhosseini.t@hut.ac.ir",
      office: {
        fa: "ساختمان اصلی، بال شرقی، طبقه ۴",
        en: "Main building, east wing, 4th floor",
      },
      homepageUrl: "https://ee.hut.ac.ir/~mhosseini_t",
      scholarUrl: "https://scholar.google.com/scholar?q=mojtaba+hosseini+todeshki",
      photo: null,
      lab: null,
    },
    {
      id: "meysam-shafaee",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "میثم شفاعی",
        en: "Meysam Shafaee",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: "shafaee.edu@gmail.com",
      office: null,
      homepageUrl: null,
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "hamidreza-ghanbari-khorram",
      kind: "faculty",
      honorific: "engineer",
      name: {
        fa: "حمیدرضا قنبری خرم",
        en: "Hamidreza Ghanbari Khorram",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411508",
      email: "ghanbari@hut.ac.ir",
      office: {
        fa: "ساختمان فرشچیان، طبقه ۶",
        en: "Farshchian building, 6th floor",
      },
      homepageUrl: "https://ee.hut.ac.ir/~ghanbari",
      scholarUrl: "https://scholar.google.com/citations?user=c68pqskAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "pezhman-bayat",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "پژمان بیات",
        en: "Pezhman Bayat",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411513",
      email: "pezhman.bayat@hut.ac.ir",
      office: null,
      homepageUrl: "https://ee.hut.ac.ir/~pezhman.bayat",
      scholarUrl: "https://scholar.google.com/citations?user=oDp2EiEAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "peyman-bayat",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "پیمان بیات",
        en: "Peyman Bayat",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411512",
      email: "peyman.bayat@hut.ac.ir",
      office: null,
      homepageUrl: "https://ee.hut.ac.ir/~peyman.bayat",
      scholarUrl: "https://scholar.google.com/citations?user=XsM5A_oAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "mohammad-hossein-doostmohammadi",
      kind: "faculty",
      honorific: "engineer",
      name: {
        fa: "محمدحسین دوست‌محمدی",
        en: "Mohammad Hossein Doostmohammadi",
      },
      rank: "lecturer",
      jobTitle: null,
      phone: "08138411534",
      email: "doost.mohammadi@gmail.com",
      office: {
        fa: "ساختمان اصلی، بال شرقی، طبقه ۴",
        en: "Main building, east wing, 4th floor",
      },
      homepageUrl: "https://ee.hut.ac.ir/~doost.nohammadi",
      scholarUrl: "https://scholar.google.com/citations?user=0WXph5IAAAAJ",
      photo: null,
      lab: {
        role: "supervisor",
        note: {
          fa: "سرپرست آزمایشگاه الکترونیک",
          en: "Electronics lab supervisor",
        },
      },
    },
    {
      id: "ali-mohammadi-jahat",
      kind: "staff",
      honorific: null,
      name: {
        fa: "علی محمدی جهت",
        en: "Ali Mohammadi Jahat",
      },
      rank: null,
      jobTitle: {
        fa: "کارشناس گروه و آزمایشگاه",
        en: "Department and laboratory officer",
      },
      phone: "08138411423",
      email: null,
      office: null,
      homepageUrl: null,
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "ehsan-zamanian",
      kind: "staff",
      honorific: null,
      name: {
        fa: "احسان زمانیان",
        en: "Ehsan Zamanian",
      },
      rank: null,
      jobTitle: {
        fa: "کارشناس آزمایشگاه",
        en: "Lab expert",
      },
      phone: "08138411321",
      email: null,
      office: null,
      homepageUrl: null,
      scholarUrl: null,
      photo: null,
      lab: {
        role: "expert",
        note: {
          fa: "مدار و الکترونیک، سیستم‌های دیجیتال، پردازش سیگنال‌های دیجیتال، مدارهای مخابراتی",
          en: "Circuits and electronics, digital systems, DSP, communication circuits",
        },
      },
    },
    {
      id: "reza-mirrazi",
      kind: "staff",
      honorific: null,
      name: {
        fa: "رضا میررازی",
        en: "Reza Mirrazi",
      },
      rank: null,
      jobTitle: {
        fa: "کارشناس آزمایشگاه",
        en: "Lab expert",
      },
      phone: "08138411222",
      email: null,
      office: null,
      homepageUrl: null,
      scholarUrl: null,
      photo: null,
      lab: {
        role: "expert",
        note: {
          fa: "الکترونیک صنعتی، ماشین‌های الکتریکی، کارگاه برق",
          en: "Industrial electronics, electric machines, electrical workshop",
        },
      },
    },
  ],
  fields: {
    title: {
      fa: "گرایش‌ها",
      en: "Fields of study",
    },
    lede: {
      fa: "۴ حوزه و دو مقطع. هر کارت نشان می‌دهد آن حوزه در کدام مقطع دانشجو می‌پذیرد.",
      en: "4 fields, two degrees. Each card shows the degrees it admits students to.",
    },
    items: [
      {
        id: "electronics",
        key: "electronics",
        name: {
          fa: "الکترونیک",
          en: "Electronics",
        },
        summary: {
          fa: "از افزاره و تراشه تا مدارهای مجتمع",
          en: "From devices and chips to integrated circuits",
        },
        tracks: [
          {
            id: "electronics-bsc-electronics",
            degree: "bsc",
            name: {
              fa: "الکترونیک",
              en: "Electronics",
            },
            note: null,
            files: [],
          },
          {
            id: "electronics-msc-integrated-electronic-circuits",
            degree: "msc",
            name: {
              fa: "مدارهای مجتمع الکترونیک",
              en: "Integrated electronic circuits",
            },
            note: null,
            files: [
              {
                title: {
                  fa: "برنامه درسی",
                  en: "Curriculum",
                },
                url: "https://ee.hut.ac.ir/documents/79210/0/%D9%85%D8%AF%D8%A7%D8%B1%D9%87%D8%A7%DB%8C+%D9%85%D8%AC%D8%AA%D9%85%D8%B9+%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%D9%88%D9%86%DB%8C%DA%A9.pdf/090383b0-eb3a-1a2d-096e-1a5f92e22f75?t=1628399779632",
                format: "pdf",
              },
              {
                title: {
                  fa: "چارت",
                  en: "Course chart",
                },
                url: "https://ee.hut.ac.ir/documents/79210/0/%DA%86%D8%A7%D8%B1%D8%AA+%D8%AF%D8%B1%D9%88%D8%B3+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+%D8%A7%D8%B1%D8%B4%D8%AF+-+%D9%85%D8%AF%D8%A7%D8%B1%D9%87%D8%A7%DB%8C+%D9%85%D8%AC%D8%AA%D9%85%D8%B9+%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%D9%88%D9%86%DB%8C%DA%A9.pdf/798949f7-cb4f-5353-7e44-71dac37a2f82?t=1628399778775",
                format: "pdf",
              },
            ],
          },
          {
            id: "electronics-msc-micro-and-nanoelectronic",
            degree: "msc",
            name: {
              fa: "افزاره‌های میکرو و نانو الکترونیک",
              en: "Micro- and nanoelectronic devices",
            },
            note: null,
            files: [
              {
                title: {
                  fa: "برنامه درسی",
                  en: "Curriculum",
                },
                url: "https://ee.hut.ac.ir/documents/79210/0/%D8%A7%D9%81%D8%B2%D8%A7%D8%B1%D9%87%E2%80%8C%D9%87%D8%A7%DB%8C+%D9%85%DB%8C%DA%A9%D8%B1%D9%88+%D9%88+%D9%86%D8%A7%D9%86%D9%88+%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%D9%88%D9%86%DB%8C%DA%A9.pdf/9dc6afcd-e23f-5c26-fc62-a842f7ba8f6f?t=1628399777941",
                format: "pdf",
              },
              {
                title: {
                  fa: "چارت",
                  en: "Course chart",
                },
                url: "https://ee.hut.ac.ir/documents/79210/0/%DA%86%D8%A7%D8%B1%D8%AA+%D8%AF%D8%B1%D9%88%D8%B3+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+%D8%A7%D8%B1%D8%B4%D8%AF+-%D8%A7%D9%81%D8%B2%D8%A7%D8%B1%D9%87+%D9%87%D8%A7%D9%8A+%D9%85%DB%8C%DA%A9%D8%B1%D9%88+%D9%88+%D9%86%D8%A7%D9%86%D9%88+%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%D9%88%D9%86%DB%8C%DA%A9.pdf/37e8d818-922a-518d-384c-0fa6e532e897?t=1628399778980",
                format: "pdf",
              },
            ],
          },
        ],
      },
      {
        id: "control",
        key: "control",
        name: {
          fa: "کنترل",
          en: "Control",
        },
        summary: {
          fa: "سیستم‌هایی که خودشان را تنظیم می‌کنند",
          en: "Systems that regulate themselves",
        },
        tracks: [
          {
            id: "control-bsc-control",
            degree: "bsc",
            name: {
              fa: "کنترل",
              en: "Control",
            },
            note: null,
            files: [],
          },
          {
            id: "control-msc-control",
            degree: "msc",
            name: {
              fa: "کنترل",
              en: "Control",
            },
            note: null,
            files: [
              {
                title: {
                  fa: "برنامه درسی",
                  en: "Curriculum",
                },
                url: "https://ee.hut.ac.ir/documents/79210/0/%DA%A9%D9%86%D8%AA%D8%B1%D9%84+%28%D9%85%D8%AC%D9%85%D9%88%D8%B9%D9%87+%D8%B3%DB%8C%D8%B3%D8%AA%D9%85%D9%87%D8%A7%DB%8C+%DA%A9%D9%86%D8%AA%D8%B1%D9%84%29.pdf/27b16dbc-a885-3dbd-3b88-6cabff0dcd66?t=1628399779563",
                format: "pdf",
              },
              {
                title: {
                  fa: "چارت",
                  en: "Course chart",
                },
                url: "https://ee.hut.ac.ir/documents/79210/0/%DA%86%D8%A7%D8%B1%D8%AA+%D8%AF%D8%B1%D9%88%D8%B3+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+%D8%A7%D8%B1%D8%B4%D8%AF+-+%DA%A9%D9%86%D8%AA%D8%B1%D9%84.pdf/39bdea37-776b-5407-a775-4ee8ff51f855?t=1628399778667",
                format: "pdf",
              },
            ],
          },
        ],
      },
      {
        id: "telecom",
        key: "telecom",
        name: {
          fa: "مخابرات",
          en: "Telecommunications",
        },
        summary: {
          fa: "انتقال اطلاعات، از آنتن تا سیگنال",
          en: "Moving information, from antenna to signal",
        },
        tracks: [
          {
            id: "telecom-bsc-telecommunications",
            degree: "bsc",
            name: {
              fa: "مخابرات",
              en: "Telecommunications",
            },
            note: null,
            files: [],
          },
        ],
      },
      {
        id: "power",
        key: "power",
        name: {
          fa: "قدرت",
          en: "Power",
        },
        summary: {
          fa: "تولید، انتقال و تبدیل انرژی الکتریکی",
          en: "Generating, transmitting and converting electrical energy",
        },
        tracks: [
          {
            id: "power-msc-power-systems",
            degree: "msc",
            name: {
              fa: "سیستم‌های قدرت",
              en: "Power systems",
            },
            note: {
              fa: "ورودی ۹۸ به بعد",
              en: "students admitted from 2019",
            },
            files: [
              {
                title: {
                  fa: "برنامه درسی",
                  en: "Curriculum",
                },
                url: "https://ee.hut.ac.ir/documents/79210/0/%D8%B3%DB%8C%D8%B3%D8%AA%D9%85%D9%87%D8%A7%DB%8C+%D9%82%D8%AF%D8%B1%D8%AA-+%D9%88%D8%B1%D9%88%D8%AF%DB%8C+98+%D9%88+%D9%85%D8%A7+%D8%A8%D8%B9%D8%AF.pdf/ac0de192-b6ab-ecd9-52fa-d325b8a40de7?t=1628399779484",
                format: "pdf",
              },
              {
                title: {
                  fa: "چارت",
                  en: "Course chart",
                },
                url: "https://ee.hut.ac.ir/documents/79210/0/%DA%86%D8%A7%D8%B1%D8%AA+%D8%AF%D8%B1%D9%88%D8%B3+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+%D8%A7%D8%B1%D8%B4%D8%AF+-+%D8%B3%DB%8C%D8%B3%D8%AA%D9%85+%D9%87%D8%A7%D9%8A+%D9%82%D8%AF%D8%B1%D8%AA.pdf/b0a60f76-2f9c-b18c-fcf5-803c7965a549?t=1628399778516",
                format: "pdf",
              },
            ],
          },
          {
            id: "power-msc-power-electronics-and",
            degree: "msc",
            name: {
              fa: "الکترونیک قدرت و ماشین‌های الکتریکی",
              en: "Power electronics and electric machines",
            },
            note: null,
            files: [
              {
                title: {
                  fa: "برنامه درسی",
                  en: "Curriculum",
                },
                url: "https://ee.hut.ac.ir/documents/79210/0/%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%D9%88%D9%86%DB%8C%DA%A9+%D9%82%D8%AF%D8%B1%D8%AA+%D9%88+%D9%85%D8%A7%D8%B4%DB%8C%D9%86%D9%87%D8%A7%DB%8C+%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%DB%8C%DA%A9%DB%8C.pdf/98de7491-6c1a-28d0-94df-0e673401e4d6?t=1628399778075",
                format: "pdf",
              },
              {
                title: {
                  fa: "چارت",
                  en: "Course chart",
                },
                url: "https://ee.hut.ac.ir/documents/79210/0/%DA%86%D8%A7%D8%B1%D8%AA+%D8%AF%D8%B1%D9%88%D8%B3+%D9%83%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+%D8%A7%D8%B1%D8%B4%D8%AF+-%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%D9%88%D9%86%DB%8C%DA%A9+%D9%82%D8%AF%D8%B1%D8%AA+%D9%88+%D9%85%D8%A7%D8%B4%DB%8C%D9%86%D9%87%D8%A7%DB%8C+%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%DB%8C%DA%A9%DB%8C.pdf/faba11fb-b7f9-eda6-7fb0-b0354a9dd05e?t=1628399779164",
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
        id: "bsc-bsc-course-chart-students-admitted-from",
        degree: "bsc",
        title: {
          fa: "چارت درسی کارشناسی، ورودی ۱۴۰۳ به بعد",
          en: "BSc course chart, students admitted from 2024",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ee.hut.ac.ir/documents/79210/0/%DA%86%D8%A7%D8%B1%D8%AA+1403%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+%281%29.docx/054e5d27-1d2d-fc2c-a485-828c1300cec5?t=1771056220631",
            format: "docx",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-ministry-of-science-curriculum-from-2024",
        degree: "bsc",
        title: {
          fa: "برنامه درسی جامع وزارت علوم، ۱۴۰۳ به بعد",
          en: "Ministry of Science curriculum, from 2024",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ee.hut.ac.ir/documents/79210/0/chart+bargh.pdf/59f30207-1af2-45fe-7deb-f0dd6c58e02c?t=1770718191663",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-how-to-choose-a-specialisation",
        degree: "bsc",
        title: {
          fa: "روند و شیوه انتخاب گرایش",
          en: "How to choose a specialisation",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ee.hut.ac.ir/documents/79210/0/%D8%B1%D9%88%D9%86%D8%AF+%D9%88+%D8%B4%DB%8C%D9%88%D9%87+%D8%A7%D9%86%D8%AA%D8%AE%D8%A7%D8%A8+%DA%AF%D8%B1%D8%A7%DB%8C%D8%B4+%D8%AF%D8%A7%D9%86%D8%B4%D8%AC%D9%88%DB%8C%D8%A7%D9%86+%D8%B1%D8%B4%D8%AA%D9%87+%D9%85%D9%87%D9%86%D8%AF%D8%B3%DB%8C+%D8%A8%D8%B1%D9%82.pdf/602df949-9fb5-a147-101f-485977f8985a?t=1628399779251",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-bsc-course-chart-from-2021",
        degree: "bsc",
        title: {
          fa: "چارت درسی کارشناسی، ۱۴۰۰ به بعد",
          en: "BSc course chart, from 2021",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ee.hut.ac.ir/documents/79210/0/%DA%86%D8%A7%D8%B1%D8%AA+%D8%A8%D8%B1%D9%82+1400-1401.doc/af3593a4-0801-6862-5825-30f4e1d351b2?t=1771056220282",
            format: "doc",
          },
        ],
        archived: true,
      },
      {
        id: "bsc-ministry-of-science-curriculum-from-2021",
        degree: "bsc",
        title: {
          fa: "برنامه درسی جامع وزارت علوم، ۱۴۰۰ به بعد",
          en: "Ministry of Science curriculum, from 2021",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ee.hut.ac.ir/documents/79210/0/Barname+bargh1400.pdf/f7e1f413-9442-8dd0-82a3-803446cf951f?t=1771056218409",
            format: "pdf",
          },
        ],
        archived: true,
      },
      {
        id: "bsc-bsc-course-chart-approved-8-february",
        degree: "bsc",
        title: {
          fa: "چارت درسی کارشناسی، مصوب ۲۰ بهمن ۱۳۹۹",
          en: "BSc course chart, approved 8 February 2021",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ee.hut.ac.ir/documents/79210/0/%DA%86%D8%A7%D8%B1%D8%AA+%D8%AF%D8%B1%D8%B3%DB%8C+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+%D9%85%D9%87%D9%86%D8%AF%D8%B3%DB%8C+%D8%A8%D8%B1%D9%82+%28%D9%85%D8%B5%D9%88%D8%A8+20+%D8%A8%D9%87%D9%85%D9%86+1399%29.pdf/b60fd2ec-2bc5-f57e-9526-6d1099fd345b?t=1628399778222",
            format: "pdf",
          },
        ],
        archived: true,
      },
      {
        id: "bsc-electrical-engineering-bsc-curriculum",
        degree: "bsc",
        title: {
          fa: "برنامه درسی جامع کارشناسی برق",
          en: "Electrical engineering BSc curriculum",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://ee.hut.ac.ir/documents/79210/181437/BSc-+92_comment.pdf/334ef4c7-6512-5686-da82-5c4ebf307ff7?t=1639975697943",
            format: "pdf",
          },
        ],
        archived: true,
      },
    ],
  },
};
