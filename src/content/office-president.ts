import { z } from "zod";

import { toLatinDigits } from "#/lib/digits";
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
  value,
} from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/lib/university/academic";
import { OFFICE_LINK_ICONS } from "#/lib/university/office-icons";
import { m } from "#/paraglide/messages";

/*===== President's Office =====*/
// The president's office's page (`/offices/president`): how to reach it, its systems, what it is, the university's
// notices, the president and the office's staff, and the former presidents. Its `<title>`, search description and name
// in menus are the registry's (`src/lib/pages.ts`). Its notices are the archive's «university» posts, named in its route.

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

const TERM_FORMAT = /^\d{4}-\d{4}$/;

/** Stored «1398-1400»; the page shows «۱۳۹۸–۱۴۰۰», so what's typed comes back to the stored form. */
const term = value({
  label: m.office_edit_label_term,
  format: TERM_FORMAT,
  parse: (typed) => {
    const years = toLatinDigits(typed.trim()).replace("–", "-");
    if (!years) return { kind: "ok", value: null };
    return TERM_FORMAT.test(years) ? { kind: "ok", value: years } : { kind: "invalid", message: m.office_edit_term() };
  },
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
    /** Paragraphs separated by a blank line. With none, the section shows only while editing. */
    intro: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }).nullable(),
  }),
  /** Beside the intro when there is one; otherwise first among the staff. */
  head: person.nullable(),
  notices: z.strictObject({ title: sectionTitle() }),
  people: z.strictObject({
    title: sectionTitle(),
    staff: rows({ label: m.content_label_people, row: person }),
  }),
  /** Newest first, each placed by their years; one whose years aren't known shows their rank instead. */
  former: z.strictObject({
    title: sectionTitle(),
    people: rows({ label: m.content_label_former, row: person.extend({ term: term.nullable() }) }),
  }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "ریاست دانشگاه",
    en: "Office of the President",
  },
  lede: {
    fa: "رئیس دانشگاه صنعتی همدان، دفتر ریاست و رؤسای پیشین دانشگاه.",
    en: "The president of Hamedan University of Technology, the president's office, and the university's former presidents.",
  },
  contact: {
    phone: "08138411564",
    fax: "08138380660",
    email: "info@hut.ac.ir",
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
        id: "write-to-the-president",
        icon: "contact",
        title: {
          fa: "ارتباط مستقیم با ریاست",
          en: "Write to the president",
        },
        description: {
          fa: "پیام شما مستقیم به دفتر ریاست می‌رسد",
          en: "Your message goes straight to the president's office",
        },
        href: "https://hut.ac.ir/connect-us",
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
  head: {
    id: "mahmoud-paripour",
    honorific: "doctor",
    name: {
      fa: "محمود پری‌پور",
      en: "Mahmoud Paripour",
    },
    jobTitle: {
      fa: "رئیس دانشگاه",
      en: "President",
    },
    rank: "associate",
    degree: {
      fa: "دکتری ریاضی کاربردی (آنالیز عددی)",
      en: "PhD in applied mathematics (numerical analysis)",
    },
    phone: "08138411551",
    email: "paripour@hut.ac.ir",
    resumeUrl: "https://hut.ac.ir/documents/38165/55248/PARIPOUR+CV..pdf/c268c31d-14da-33dc-ae35-1c2bf4d6d9fa",
    photo: null,
  },
  notices: {
    title: {
      fa: "اطلاعیه‌ها",
      en: "Notices",
    },
  },
  people: {
    title: {
      fa: "مدیر و کارشناسان",
      en: "Head and staff",
    },
    staff: [
      {
        id: "lotfollah-karimi",
        honorific: "doctor",
        name: {
          fa: "لطف‌الله کریمی",
          en: "Lotfollah Karimi",
        },
        jobTitle: {
          fa: "رئیس دفتر",
          en: "Head of the president's office",
        },
        rank: null,
        degree: null,
        phone: "08138411564",
        email: "info@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
      {
        id: "mohammad-bakhshandeh",
        honorific: null,
        name: {
          fa: "محمد بخشنده",
          en: "Mohammad Bakhshandeh",
        },
        jobTitle: {
          fa: "کارشناس حوزه ریاست",
          en: "President's office officer",
        },
        rank: null,
        degree: null,
        phone: "08138411551",
        email: null,
        resumeUrl: null,
        photo: null,
      },
    ],
  },
  former: {
    title: {
      fa: "رؤسای پیشین دانشگاه",
      en: "Former presidents",
    },
    people: [
      {
        id: "amir-momeni",
        honorific: "doctor",
        name: {
          fa: "امیر مومنی",
          en: "Amir Momeni",
        },
        jobTitle: null,
        rank: "associate",
        degree: {
          fa: "دکتری مهندسی متالورژی و مواد",
          en: "PhD in metallurgy and materials engineering",
        },
        phone: null,
        email: null,
        resumeUrl: null,
        photo: null,
        term: "1400-1404",
      },
      {
        id: "hassan-khotanlou",
        honorific: "doctor",
        name: {
          fa: "حسن ختن‌لو",
          en: "Hassan Khotanlou",
        },
        jobTitle: null,
        rank: "professor",
        degree: {
          fa: "دکتری مهندسی کامپیوتر",
          en: "PhD in computer engineering",
        },
        phone: null,
        email: null,
        resumeUrl: null,
        photo: null,
        term: "1398-1400",
      },
      {
        id: "mahmoud-nili",
        honorific: "doctor",
        name: {
          fa: "محمود نیلی",
          en: "Mahmoud Nili",
        },
        jobTitle: null,
        rank: "associate",
        degree: {
          fa: "دکتری مهندسی عمران",
          en: "PhD in civil engineering",
        },
        phone: null,
        email: null,
        resumeUrl: null,
        photo: null,
        term: "1393-1398",
      },
      {
        id: "hassan-keypour",
        honorific: "doctor",
        name: {
          fa: "حسن کی‌پور",
          en: "Hassan Keypour",
        },
        jobTitle: null,
        rank: "professor",
        degree: {
          fa: "دکتری شیمی معدنی",
          en: "PhD in inorganic chemistry",
        },
        phone: null,
        email: null,
        resumeUrl: null,
        photo: null,
        term: "1387-1393",
      },
      {
        id: "mohammad-hossein-moradi",
        honorific: "doctor",
        name: {
          fa: "محمدحسین مرادی",
          en: "Mohammad Hossein Moradi",
        },
        jobTitle: null,
        rank: "professor",
        degree: {
          fa: "دکتری مهندسی برق",
          en: "PhD in electrical engineering",
        },
        phone: null,
        email: null,
        resumeUrl: null,
        photo: null,
        term: null,
      },
    ],
  },
};
