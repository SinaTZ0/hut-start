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

/*===== Biomedical Engineering Department =====*/
// Its page (`/departments/bme`): its name over its drawing with its figures, what it is and who runs it, its fields, its
// faculty, its labs, its curriculum files. Its `<title>`, search description and name in menus and lists are the
// registry's (`src/lib/pages.ts`). Its people are here, the labs page's too: a member's part there is `lab`. The labs
// themselves are the labs page's document (`department-bme-labs.ts`), which this page reads for their names.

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
          /** Names the field's drawing (`/images/departments/bme/field-<key>.webp`). */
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
    fa: "مهندسی پزشکی",
    en: "Biomedical Engineering",
  },
  lede: {
    fa: "مهندسی در خدمت سلامت؛ از سیگنال‌های حیاتی و تصویربرداری پزشکی تا ریزسامانه‌ها و حسگرهای زیستی.",
    en: "Engineering in the service of health, from vital signals and medical imaging to microsystems and biosensors.",
  },
  quote: {
    fa: "مهندسی پزشکی، بکارگیری علوم مهندسی برای درک، تغییر، کنترل و مشاهده عملکرد سیستم‌های زنده است.",
    en: "Biomedical engineering is the use of engineering to understand, change, control and observe living systems.",
  },
  about: {
    title: {
      fa: "معرفی گروه",
      en: "About the department",
    },
    intro: {
      fa: "در سال‌های اخیر پیشرفت مراقبت‌های پزشکی بسیار چشمگیر بوده و از علل اصلی آن پیوند میان دو فضای علمی مهندسی و پزشکی است. مهندسی پزشکی رشته‌ای است که در آن در زمینه علوم مهندسی، زیستی و پزشکی پژوهش و فعالیت می‌شود تا با روش‌های تحلیلی و تجربی مبتنی بر مهندسی، سلامت جامعه بهبود یابد. نیاز کشور به دانش‌آموختگان این رشته، با وابستگی روزافزون به فناوری‌های درمانی و پیچیده‌تر شدن فرایندهای تشخیصی، به شدت افزایش یافته است.\n\nگروه مهندسی پزشکی دانشگاه صنعتی همدان نخستین گروه مهندسی پزشکی در غرب کشور و محور اصلی آموزش و پژوهش این رشته در این ناحیه است. گروه سالانه حدود ۵۰ دانشجوی کارشناسی و ۱۵ دانشجوی کارشناسی ارشد در گرایش بیوالکتریک می‌پذیرد و با ۸ عضو هیئت علمی تمام‌وقت، از فارغ‌التحصیلان دانشگاه‌های برتر ایران و گاه دانشگاه‌های معتبر خارجی، به آموزش و پژوهش می‌پردازد.\n\nدانش‌آموختگان این رشته می‌توانند دستگاه‌های پزشکی را طراحی و بسازند، تجهیزات پزشکی را نصب، راه‌اندازی و نگهداری کنند، در مراکز درمانی مدیریت فنی را بر عهده بگیرند و در پژوهش‌های زیست‌پزشکی، طراحی تجهیزات توان‌بخشی و ابداع مواد مصرفی حوزه سلامت همکاری کنند. گرایش بیوالکتریک یکی از گسترده‌ترین حوزه‌های پژوهشی مهندسی پزشکی است و ابزاردقیق پزشکی، پردازش سیگنال‌های حیاتی، پردازش تصاویر پزشکی، مدلسازی سیستم‌های بیولوژیکی و طراحی ریزسامانه‌ها و بیوسنسورها را در بر می‌گیرد.",
      en: "Progress in medical care has been remarkable in recent years, and a main reason is the link between engineering and medicine. Biomedical engineering is the field in which engineering, biology and medicine are studied and practised together, using analytical and experimental engineering methods to improve the health of society. As treatment technology becomes ever more central and diagnostic procedures more complex, the country's need for graduates in this field has grown sharply.\n\nThe biomedical engineering department at Hamedan University of Technology is the first of its kind in the west of the country and the main centre of teaching and research in the field in this region. Each year it admits about 50 BSc students and 15 MSc students in the bioelectric track, and its 8 full-time faculty members, graduates of Iran's leading universities and sometimes of respected universities abroad, teach and carry out research.\n\nGraduates can design and build medical devices, install, commission and maintain medical equipment, take on the technical management of treatment centres, and contribute to biomedical research, rehabilitation equipment design and new materials for healthcare. The bioelectric track is one of the broadest research areas in biomedical engineering, covering medical instrumentation, vital signal processing, medical image processing, modelling of biological systems, and the design of microsystems and biosensors.",
    },
  },
  milestones: [],
  studentCount: null,
  headId: "alireza-fallahi",
  members: [
    {
      id: "alireza-fallahi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "علیرضا فلاحی",
        en: "Alireza Fallahi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411507",
      email: "ali.r.fallahi@gmail.com",
      office: null,
      homepageUrl: "https://bme.hut.ac.ir/~ali.r.fallahi",
      scholarUrl: "https://scholar.google.com/citations?user=FZgiB8MAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "shahriar-jamasb",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "شهریار جاماسب",
        en: "Shahriar Jamasb",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411511",
      email: null,
      office: null,
      homepageUrl: "https://bme.hut.ac.ir/~shahriar_jamasb",
      scholarUrl: "https://scholar.google.com/citations?user=NvmirCYAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "rasoul-baghbani-khezrloo",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "رسول باغبانی خضرلو",
        en: "Rasoul Baghbani Khezrloo",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411513",
      email: "baghbani@hut.ac.ir",
      office: {
        fa: "ساختمان فرشچیان، طبقه پنجم",
        en: "Farshchian Building, fifth floor",
      },
      homepageUrl: "https://bme.hut.ac.ir/~baghbani",
      scholarUrl: "https://scholar.google.com/citations?user=ZP5OCWkAAAAJ",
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
      id: "mohammad-bagher-khodabakhshi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "محمدباقر خدابخشی",
        en: "Mohammad Bagher Khodabakhshi",
      },
      rank: "associate",
      jobTitle: null,
      phone: "08138411507",
      email: "mb.khodabakhshi@hut.ac.ir",
      office: null,
      homepageUrl: "https://bme.hut.ac.ir/~mb.khodabakhshi",
      scholarUrl: "https://scholar.google.com/citations?user=RX1__0QAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "masoumeh-ashouri-rad",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "معصومه آشوری راد",
        en: "Masoumeh Ashouri Rad",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411557",
      email: null,
      office: null,
      homepageUrl: "https://bme.hut.ac.ir/~ashoori",
      scholarUrl: "https://scholar.google.com/citations?user=KDH660QAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "mohammad-reza-rezaeian",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "محمدرضا رضاییان",
        en: "Mohammad Reza Rezaeian",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411509",
      email: null,
      office: null,
      homepageUrl: "https://bme.hut.ac.ir/~rezaeian",
      scholarUrl: "https://scholar.google.com/citations?user=t2eYSWwAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "samira-abbasi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "سمیرا عباسی",
        en: "Samira Abbasi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411401",
      email: null,
      office: null,
      homepageUrl: "https://bme.hut.ac.ir/~samira.abbasi",
      scholarUrl: "https://scholar.google.com/citations?user=LPIRP0UAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "safoura-ghasemi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "صفورا قاسمی",
        en: "Safoura Ghasemi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: "https://bme.hut.ac.ir/~s.ghasemi",
      scholarUrl: "https://scholar.google.com/citations?user=FZ6-RcUAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "parisa-ghaderi-daneshmand",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "پریسا قادری دانشمند",
        en: "Parisa Ghaderi Daneshmand",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: "https://bme.hut.ac.ir/~daneshmand.eng",
      scholarUrl: "https://scholar.google.com/citations?user=d30V5KEAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "soheila-shabani-meshkoul",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "سهیلا شعبانی مشکول",
        en: "Soheila Shabani Meshkoul",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: "https://bme.hut.ac.ir/~soheila.shabani",
      scholarUrl: "https://scholar.google.com/citations?user=VsYDSmgAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "mohammad-hossein-norouzi-biramy",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "محمدحسین نوروزی بیرامی",
        en: "Mohammad Hossein Norouzi Biramy",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: "https://bme.hut.ac.ir/~mh.noroozi",
      scholarUrl: "https://scholar.google.com/citations?user=gEUtBI4AAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "sahar-ghiasvand",
      kind: "staff",
      honorific: null,
      name: {
        fa: "سحر قیاسوند",
        en: "Sahar Ghiasvand",
      },
      rank: null,
      jobTitle: {
        fa: "کارشناس آزمایشگاه",
        en: "Lab expert",
      },
      phone: "08138411209",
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
      fa: "۲ حوزه و دو مقطع. هر کارت نشان می‌دهد آن حوزه در کدام مقطع دانشجو می‌پذیرد.",
      en: "2 fields, two degrees. Each card shows the degrees it admits students to.",
    },
    items: [
      {
        id: "biomedical",
        key: "biomedical",
        name: {
          fa: "مهندسی پزشکی",
          en: "Biomedical engineering",
        },
        summary: {
          fa: "مهندسی و زیست‌شناسی در خدمت تشخیص و درمان",
          en: "Engineering and biology in service of diagnosis and treatment",
        },
        tracks: [
          {
            id: "biomedical-bsc-biomedical-engineering",
            degree: "bsc",
            name: {
              fa: "مهندسی پزشکی",
              en: "Biomedical engineering",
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
        id: "bioelectric",
        key: "bioelectric",
        name: {
          fa: "بیوالکتریک",
          en: "Bioelectric",
        },
        summary: {
          fa: "سیگنال، تصویر و ریزسامانه‌های زیستی",
          en: "Biological signals, images and microsystems",
        },
        tracks: [
          {
            id: "bioelectric-msc-biomedical-engineering-bioelectric",
            degree: "msc",
            name: {
              fa: "مهندسی پزشکی، بیوالکتریک",
              en: "Biomedical engineering, bioelectric",
            },
            note: null,
            files: [
              {
                title: {
                  fa: "چارت",
                  en: "Course chart",
                },
                url: "https://bme.hut.ac.ir/documents/79238/4241122/%DA%86%D8%A7%D8%B1%D8%AA+%D8%AE%D9%84%D8%A7%D8%B5%D9%87+%D8%B4%D8%AF+%D8%A7%D8%B1%D8%B4%D8%AF+%D8%A8%DB%8C%D9%88+%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%DB%8C%DA%A9.pdf/274e17db-37ec-1f90-1aa5-649d10881500?t=1716206778736",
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
        id: "bsc-biomedical-engineering-bsc-chart-from-2024",
        degree: "bsc",
        title: {
          fa: "چارت درسی کارشناسی مهندسی پزشکی، ورودی ۱۴۰۳ به بعد",
          en: "Biomedical engineering BSc chart, from 2024",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://bme.hut.ac.ir/documents/79238/4241122/%DA%86%D8%A7%D8%B1%D8%AA+%D8%AF%D8%B1%D8%B3%DB%8C+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+%D9%85%D9%87%D9%86%D8%AF%D8%B3%DB%8C+%D9%BE%D8%B2.pdf/ccd8e8f7-68d6-d437-7df9-27204ec0d392?t=1748412001015",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-physiology-lab-manual",
        degree: "bsc",
        title: {
          fa: "دستور کار آزمایشگاه فیزیولوژی",
          en: "Physiology lab manual",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://hut.ac.ir/documents/79238/2970725/%D8%AF%D8%B3%D8%AA%D9%88%D8%B1+%DA%A9%D8%A7%D8%B1+%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87+%D9%81%DB%8C%D8%B2%DB%8C%D9%88%D9%84%D9%88%DA%98%DB%8C.pdf/c794d53f-7b76-576a-cec1-a402350d66e5?t=1697971544853&download=true",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-biomedical-engineering-bsc-chart-from-2021",
        degree: "bsc",
        title: {
          fa: "چارت درسی کارشناسی مهندسی پزشکی، ورودی ۱۴۰۰ و بعد از آن",
          en: "Biomedical engineering BSc chart, from 2021",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://bme.hut.ac.ir/documents/79238/4241122/%DA%86%D8%A7%D8%B1%D8%AA+%D8%AF%D8%B1%D8%B3%DB%8C+%DA%A9%D8%A7%D8%B1.pdf/d13ba135-b375-18c2-9928-7052b56bdfe2?t=1716206779137",
            format: "pdf",
          },
        ],
        archived: true,
      },
      {
        id: "bsc-biomedical-engineering-bsc-chart-2017-to",
        degree: "bsc",
        title: {
          fa: "چارت درسی کارشناسی مهندسی پزشکی، ورودی‌های ۱۳۹۶ تا ۱۳۹۹",
          en: "Biomedical engineering BSc chart, 2017 to 2020",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://bme.hut.ac.ir/documents/79238/0/Chart96.pdf/fa5e666a-8968-3e73-d1bd-b7edf03a5861?t=1628487869676",
            format: "pdf",
          },
        ],
        archived: true,
      },
    ],
  },
};
