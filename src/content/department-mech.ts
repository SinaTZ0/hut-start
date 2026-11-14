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

/*===== Mechanical Engineering Department =====*/
// Its page (`/departments/mech`): its name over its drawing with its figures, what it is and who runs it, its fields, its
// faculty, its labs, its curriculum files. Its `<title>`, search description and name in menus and lists are the
// registry's (`src/lib/pages.ts`). Its people are here, the labs page's too: a member's part there is `lab`. The labs
// themselves are the labs page's document (`department-mech-labs.ts`), which this page reads for their names.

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
          /** Names the field's drawing (`/images/departments/mech/field-<key>.webp`). */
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
    fa: "مهندسی مکانیک",
    en: "Mechanical Engineering",
  },
  lede: {
    fa: "طراحی، تحلیل و ساخت سیستم‌های مکانیکی و فرایندهای گرمایی؛ از نیرو و حرکت تا انرژی و گرما.",
    en: "The design, analysis and making of mechanical systems and thermal processes, from force and motion to energy and heat.",
  },
  quote: {
    fa: "نه تنها صنعتی را نمی‌توان یافت که از مهندسی مکانیک بی‌نیاز باشد، بلکه بخش مهمی از توسعه همه صنایع مرهون پیشرفت‌های این رشته است.",
    en: "No industry can do without mechanical engineering, and much of every industry's progress rests on advances made in this field.",
  },
  about: {
    title: {
      fa: "معرفی گروه",
      en: "About the department",
    },
    intro: {
      fa: "مهندسی مکانیک یکی از شاخه‌های کهن مهندسی است که کاربرد وسیعی در تمام بخش‌های صنعتی جهان امروز دارد و نقشی شایسته و بارز در توسعه دانش و فناوری ایفا می‌کند. مهندسان این رشته، اصول اساسی نیرو، انرژی، حرکت و گرما را به کار می‌برند و با دانش تخصصی خود به طراحی، تحلیل و ساخت سیستم‌های مکانیکی و دستگاه‌ها و فرایندهای گرمایی می‌پردازند.\n\nحوزه فعالیت مهندسی مکانیک آن‌قدر گسترده است که نه تنها صنعتی را نمی‌توان یافت که از آن بی‌نیاز باشد، بلکه بخش مهمی از توسعه همه صنایع مرهون پیشرفت‌های به‌دست‌آمده در این رشته است. گروه مهندسی مکانیک دانشگاه صنعتی همدان دانشجو را در دوره‌های کارشناسی و کارشناسی ارشد می‌پذیرد و آزمایشگاه‌هایی برای مقاومت مصالح، دینامیک ماشین و ارتعاشات، رباتیک، ماشین‌ابزار و جوشکاری دارد.",
      en: "Mechanical engineering is one of the oldest branches of engineering, used across every industrial sector today and central to the growth of science and technology. Its engineers apply the basic principles of force, energy, motion and heat to design, analyse and build mechanical systems, machines and thermal processes.\n\nThe field is so broad that no industry can do without it, and much of every industry's progress rests on advances made in mechanical engineering. The Department of Mechanical Engineering at Hamedan University of Technology admits BSc and MSc students, and runs laboratories for strength of materials, machine dynamics and vibration, robotics, machine tools and welding.",
    },
  },
  milestones: [],
  studentCount: null,
  headId: "javad-payandeh-peyman",
  members: [
    {
      id: "javad-payandeh-peyman",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "جواد پاینده پیمان",
        en: "Javad Payandeh Peyman",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411440",
      email: "j.payandeh@hut.ac.ir",
      office: {
        fa: "ساختمان فرشچیان، طبقه ۴، اتاق ۴۱۴",
        en: "Farshchian building, 4th floor, room 414",
      },
      homepageUrl: "https://mech.hut.ac.ir/~j.payandehpeyman",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "naemeh-fakhar",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "نعیمه فخار",
        en: "Naemeh Fakhar",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411402",
      email: "n.fakhar@hut.ac.ir",
      office: {
        fa: "ساختمان اصلی، طبقه ۳، اتاق ۳۰۱",
        en: "Main building, 3rd floor, room 301",
      },
      homepageUrl: "https://mech.hut.ac.ir/~naemeh.fakhar",
      scholarUrl: "https://scholar.google.com/citations?user=TSMeyS4AAAAJ",
      photo: null,
      lab: {
        role: "supervisor",
        note: {
          fa: "سرپرست آزمایشگاه‌ها؛ ساختمان اصلی، طبقه سوم، اتاق ۳۰۱",
          en: "Labs supervisor; main building, room 301",
        },
      },
    },
    {
      id: "payam-varshovi-jaghargh",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "پیام ورشوی جاغرق",
        en: "Payam Varshovi Jaghargh",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411439",
      email: "varshovi@hut.ac.ir",
      office: {
        fa: "ساختمان فرشچیان، طبقه ۳",
        en: "Farshchian building, 3rd floor",
      },
      homepageUrl: "https://mech.hut.ac.ir/~varshovi",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "najmeh-hajialigol",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "نجمه حاجی‌علی‌گل",
        en: "Najmeh Hajialigol",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411100",
      email: "n.hajialigol@hut.ac.ir",
      office: {
        fa: "ساختمان اصلی، طبقه ۱، اتاق ۱۰۲",
        en: "Main building, 1st floor, room 102",
      },
      homepageUrl: "https://mech.hut.ac.ir/~n.hajialigol",
      scholarUrl: "https://scholar.google.com/scholar?q=najmeh+hajialigol",
      photo: null,
      lab: null,
    },
    {
      id: "mohammad-mahdi-rezaei",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "محمدمهدی رضائی",
        en: "Mohammad Mahdi Rezaei",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411532",
      email: "mmrezaei@hut.ac.ir",
      office: {
        fa: "ساختمان اصلی، طبقه ۴، اتاق ۴۰۳",
        en: "Main building, 4th floor, room 403",
      },
      homepageUrl: "https://mech.hut.ac.ir/~mmrezaei.mech",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "amir-basiri-parsa",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "امیر بصیری پارسا",
        en: "Amir Basiri Parsa",
      },
      rank: "assistant",
      jobTitle: null,
      phone: "08138411444",
      email: "amirbparsa@hut.ac.ir",
      office: {
        fa: "ساختمان اصلی، طبقه ۳",
        en: "Main building, 3rd floor",
      },
      homepageUrl: "https://mech.hut.ac.ir/~amirbparsa",
      scholarUrl: "https://scholar.google.com/citations?user=yk9lqyUAAAAJ",
      photo: null,
      lab: null,
    },
    {
      id: "seyed-sajjad-jafari",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "سیدسجاد جعفری",
        en: "Seyed Sajjad Jafari",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: {
        fa: "ساختمان اصلی، طبقه ۳",
        en: "Main building, 3rd floor",
      },
      homepageUrl: "https://mech.hut.ac.ir/~s.jafari",
      scholarUrl: null,
      photo: null,
      lab: null,
    },
    {
      id: "alireza-masoumi",
      kind: "faculty",
      honorific: "doctor",
      name: {
        fa: "علیرضا معصومی",
        en: "Alireza Masoumi",
      },
      rank: "assistant",
      jobTitle: null,
      phone: null,
      email: null,
      office: null,
      homepageUrl: "https://mech.hut.ac.ir/~aerosina90",
      scholarUrl: null,
      photo: null,
      lab: null,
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
        fa: "کارشناس گروه و آزمایشگاه",
        en: "Department and laboratory officer",
      },
      phone: "08138411221",
      email: "mech.eng@hut.ac.ir",
      office: {
        fa: "ساختمان اصلی، طبقه ۱، اتاق ۱۰۷",
        en: "Main building, 1st floor, room 107",
      },
      homepageUrl: null,
      scholarUrl: null,
      photo: null,
      lab: {
        role: "expert",
        note: {
          fa: "ساختمان اصلی، طبقه اول، اتاق ۱۰۷",
          en: "Main building, room 107",
        },
      },
    },
    {
      id: "behnam-rafiei",
      kind: "staff",
      honorific: null,
      name: {
        fa: "بهنام رفیعی",
        en: "Behnam Rafiei",
      },
      rank: null,
      jobTitle: {
        fa: "کارشناس آزمایشگاه",
        en: "Lab expert",
      },
      phone: "08138411429",
      email: "mech.eng@hut.ac.ir",
      office: null,
      homepageUrl: null,
      scholarUrl: null,
      photo: null,
      lab: {
        role: "expert",
        note: {
          fa: "ساختمان فرشچیان، طبقه چهارم، اتاق ۴۰۵",
          en: "Farshchian building, room 405",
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
      fa: "۱ حوزه و دو مقطع. هر کارت نشان می‌دهد آن حوزه در کدام مقطع دانشجو می‌پذیرد.",
      en: "1 field, two degrees. Each card shows the degrees it admits students to.",
    },
    items: [
      {
        id: "mechanical",
        key: "mechanical",
        name: {
          fa: "مهندسی مکانیک",
          en: "Mechanical engineering",
        },
        summary: {
          fa: "طراحی، ساخت و تحلیل ماشین‌ها و سیستم‌های گرمایی",
          en: "Designing, building and analysing machines and thermal systems",
        },
        tracks: [
          {
            id: "mechanical-bsc-mechanical-engineering",
            degree: "bsc",
            name: {
              fa: "مهندسی مکانیک",
              en: "Mechanical engineering",
            },
            note: null,
            files: [],
          },
          {
            id: "mechanical-msc-mechanical-engineering",
            degree: "msc",
            name: {
              fa: "مهندسی مکانیک",
              en: "Mechanical engineering",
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
        id: "bsc-bsc-course-chart-students-admitted-from",
        degree: "bsc",
        title: {
          fa: "چارت دروس کارشناسی، ورودی ۱۴۰۱ به بعد",
          en: "BSc course chart, students admitted from 2022",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://mech.hut.ac.ir/documents/79231/3424418/%DA%86%D8%A7%D8%B1%D8%AA+%D8%AF%D8%B1%D9%88%D8%B3+%D9%85%D9%82%D8%B7%D8%B9+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+%D9%85%D9%87%D9%86%D8%AF%D8%B3%DB%8C+%D9%85%DA%A9%D8%A7%D9%86%DB%8C%DA%A9+%D8%AF%D8%A7%D9%86%D8%B4%DA%AF%D8%A7%D9%87+%D8%B5%D9%86%D8%B9%D8%AA%DB%8C+%D9%87%D9%85%D8%AF%D8%A7%D9%86-+%D9%88%D8%B1%D9%88%D8%AF%DB%8C+%DB%B1%DB%B4%DB%B0%DB%B1+%D9%88+%D8%A8%D8%B9%D8%AF.pdf/1e88197d-cd1d-17fa-56e2-e21254c825d7?t=1700633693234",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-suggested-eight-semester-bsc-plan-from",
        degree: "bsc",
        title: {
          fa: "برنامه پیشنهادی هشت‌ترمی کارشناسی، ورودی ۱۴۰۱ به بعد",
          en: "Suggested eight-semester BSc plan, from 2022",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://mech.hut.ac.ir/documents/79231/3424418/%D8%A8%D8%B1%D9%86%D8%A7%D9%85%D9%87+%D9%BE%DB%8C%D8%B4%D9%86%D9%87%D8%A7%D8%AF%DB%8C+%D9%87%D8%B4%D8%AA+%D8%AA%D8%B1%D9%85%DB%8C+%D9%85%D9%87%D9%86%D8%AF%D8%B3%DB%8C+%D9%85%DA%A9%D8%A7%D9%86%DB%8C%DA%A9+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+-+%D9%85%D8%AE%D8%B5%D9%88%D8%B5+%D9%88%D8%B1%D9%88%D8%AF%DB%8C+%DB%B1%DB%B4%DB%B0%DB%B1+%D9%88+%D8%A8%D8%B9%D8%AF.pdf/ce2a4ed6-270f-67d9-16c3-a489cdfe6238?t=1700633692981",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-ministry-approved-bsc-curriculum-from-2022",
        degree: "bsc",
        title: {
          fa: "برنامه آموزشی مصوب دفتر گسترش، کارشناسی، ورودی ۱۴۰۱ به بعد",
          en: "Ministry-approved BSc curriculum, from 2022",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://mech.hut.ac.ir/documents/79231/3424418/%D8%A8%D8%B1%D9%86%D8%A7%D9%85%D9%87+%D8%A2%D9%85%D9%88%D8%B2%D8%B4%DB%8C+%D9%85%DA%A9%D8%A7%D9%86%DB%8C%DA%A9+%D9%85%D8%B5%D9%88%D8%A8+%D8%AF%D9%81%D8%AA%D8%B1+%DA%AF%D8%B3%D8%AA%D8%B1%D8%B4+%D8%A8%D8%B1%D8%A7%DB%8C+%D8%AF%D9%88%D8%B1%D9%87+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+-+%D9%85%D8%AE%D8%B5%D9%88%D8%B5+%D9%88%D8%B1%D9%88%D8%AF%DB%8C+%DB%B1%DB%B4%DB%B0%DB%B1+%D9%88+%D8%A8%D8%B9%D8%AF.pdf/018026f5-009d-772d-8371-0b2ba4ffe6e9?t=1700633689939",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "bsc-bsc-course-chart-students-admitted-before",
        degree: "bsc",
        title: {
          fa: "چارت دروس کارشناسی، ورودی پیش از ۱۴۰۱",
          en: "BSc course chart, students admitted before 2022",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://mech.hut.ac.ir/documents/79231/3424310/%DA%86%D8%A7%D8%B1%D8%AA+%D8%AF%D8%B1%D9%88%D8%B3+%D9%85%D9%82%D8%B7%D8%B9+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+%D9%85%D9%87%D9%86%D8%AF%D8%B3%DB%8C+%D9%85%DA%A9%D8%A7%D9%86%DB%8C%DA%A9+%D8%AF%D8%A7%D9%86%D8%B4%DA%AF%D8%A7%D9%87+%D8%B5%D9%86%D8%B9%D8%AA%DB%8C+%D9%87%D9%85%D8%AF%D8%A7%D9%86-+%D9%88%D8%B1%D9%88%D8%AF%DB%8C+%D9%82%D8%A8%D9%84+%D8%A7%D8%B2+%DB%B1%DB%B4%DB%B0%DB%B1.pdf/89aafac7-2add-21aa-171e-e46765712b0d?t=1700633710047",
            format: "pdf",
          },
        ],
        archived: true,
      },
      {
        id: "bsc-suggested-eight-semester-bsc-plan-before",
        degree: "bsc",
        title: {
          fa: "برنامه پیشنهادی هشت‌ترمی کارشناسی، ورودی پیش از ۱۴۰۱",
          en: "Suggested eight-semester BSc plan, before 2022",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://mech.hut.ac.ir/documents/79231/3424310/%D8%A8%D8%B1%D9%86%D8%A7%D9%85%D9%87+%D9%BE%DB%8C%D8%B4%D9%86%D9%87%D8%A7%D8%AF%DB%8C+%D9%87%D8%B4%D8%AA+%D8%AA%D8%B1%D9%85%DB%8C+%D9%85%D9%87%D9%86%D8%AF%D8%B3%DB%8C+%D9%85%DA%A9%D8%A7%D9%86%DB%8C%DA%A9+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+-+%D9%85%D8%AE%D8%B5%D9%88%D8%B5+%D9%88%D8%B1%D9%88%D8%AF%DB%8C+%D9%82%D8%A8%D9%84+%D8%A7%D8%B2+%DB%B1%DB%B4%DB%B0%DB%B1.pdf/a5d8be48-61e3-8e84-26b9-a6cac23c52e9?t=1700633709794",
            format: "pdf",
          },
        ],
        archived: true,
      },
      {
        id: "bsc-ministry-approved-bsc-curriculum-before-2022",
        degree: "bsc",
        title: {
          fa: "برنامه آموزشی مصوب دفتر گسترش، کارشناسی، ورودی پیش از ۱۴۰۱",
          en: "Ministry-approved BSc curriculum, before 2022",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://mech.hut.ac.ir/documents/79231/3424310/%D8%A8%D8%B1%D9%86%D8%A7%D9%85%D9%87+%D8%A2%D9%85%D9%88%D8%B2%D8%B4%DB%8C+%D9%85%DA%A9%D8%A7%D9%86%DB%8C%DA%A9+%D9%85%D8%B5%D9%88%D8%A8+%D8%AF%D9%81%D8%AA%D8%B1+%DA%AF%D8%B3%D8%AA%D8%B1%D8%B4+%D8%A8%D8%B1%D8%A7%DB%8C+%D8%AF%D9%88%D8%B1%D9%87+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+-+%D9%85%D8%AE%D8%B5%D9%88%D8%B5+%D9%88%D8%B1%D9%88%D8%AF%DB%8C%E2%80%8C%D9%87%D8%A7%DB%8C+%D9%82%D8%A8%D9%84+%D8%A7%D8%B2+%DB%B1%DB%B4%DB%B0%DB%B1.pdf/0d827f0c-6780-71a0-ee66-c3467d58ec0e?t=1700633709561",
            format: "pdf",
          },
        ],
        archived: true,
      },
      {
        id: "bsc-education-regulations-for-associate-and-bsc",
        degree: "bsc",
        title: {
          fa: "آیین‌نامه آموزشی دوره‌های کاردانی و کارشناسی، پیوسته و ناپیوسته",
          en: "Education regulations for associate and BSc programmes",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://mech.hut.ac.ir/documents/79231/3424526/%D8%A2%DB%8C%DB%8C%D9%86+%D9%86%D8%A7%D9%85%D9%87++%D8%AC%D8%AF%DB%8C%D8%AF+%D8%A2%D9%85%D9%88%D8%B2%D8%B4%DB%8C+%D8%AF%D9%88%D8%B1%D9%87+%D9%87%D8%A7%DB%8C+%DA%A9%D8%A7%D8%B1%D8%AF%D8%A7%D9%86%DB%8C+%D9%88+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+-+%D9%BE%DB%8C%D9%88%D8%B3%D8%AA%D9%87+%D9%88%D9%86%D8%A7%D9%BE%DB%8C%D9%88%D8%B3%D8%AA%D9%87.pdf/7e2a3d30-8e4a-0332-dad2-6ca476d71390?t=1700633676612",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "msc-department-approved-msc-plan",
        degree: "msc",
        title: {
          fa: "برنامه پیشنهادی مصوب گروه، کارشناسی ارشد",
          en: "Department-approved MSc plan",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://mech.hut.ac.ir/documents/79231/3424202/%D8%A8%D8%B1%D9%86%D8%A7%D9%85%D9%87+%D8%A2%D9%85%D9%88%D8%B2%D8%B4%DB%8C+%D9%85%DA%A9%D8%A7%D9%86%DB%8C%DA%A9+%D9%85%D8%B5%D9%88%D8%A8+%D8%AF%D9%81%D8%AA%D8%B1+%DA%AF%D8%B3%D8%AA%D8%B1%D8%B4+%D8%A8%D8%B1%D8%A7%DB%8C+%D8%AF%D9%88%D8%B1%D9%87+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+%D8%A7%D8%B1%D8%B4%D8%AF.pdf/2c15109b-18ef-21cb-e080-b3426734171d?t=1700633726341",
            format: "pdf",
          },
        ],
        archived: false,
      },
      {
        id: "msc-ministry-approved-msc-curriculum",
        degree: "msc",
        title: {
          fa: "برنامه آموزشی مصوب دفتر گسترش، کارشناسی ارشد",
          en: "Ministry-approved MSc curriculum",
        },
        note: null,
        files: [
          {
            title: {
              fa: "دریافت",
              en: "Download",
            },
            url: "https://mech.hut.ac.ir/documents/79231/3424202/%D8%A8%D8%B1%D9%86%D8%A7%D9%85%D9%87+%D9%BE%DB%8C%D8%B4%D9%86%D9%87%D8%A7%D8%AF%DB%8C+%D9%85%D8%B5%D9%88%D8%A8+%DA%AF%D8%B1%D9%88%D9%87+%D9%85%D9%87%D9%86%D8%AF%D8%B3%DB%8C+%D9%85%DA%A9%D8%A7%D9%86%DB%8C%DA%A9+%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C+%D8%A7%D8%B1%D8%B4%D8%AF.pdf/f4a93bfe-c4a6-bc24-9c83-6cdb1eae1999?t=1700633727126",
            format: "pdf",
          },
        ],
        archived: false,
      },
    ],
  },
};
