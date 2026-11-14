import { z } from "zod";

import { choice, email, HONORIFIC_OPTIONS, link, NAME_MAX_LENGTH, phone, photo, rows, text } from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/lib/university/academic";
import { OFFICE_LINK_ICONS } from "#/lib/university/office-icons";
import { m } from "#/paraglide/messages";

/*===== Research Affairs =====*/
// Its page (`/offices/research-affairs`): how to reach it, its systems and links, what it is with its head beside that,
// its card lists, its notices, its files and its people. Its `<title>`, search description and name in menus are the
// registry's (`src/lib/pages.ts`).
// Its files are the forms library's (`src/orpc/library/`), named here by section.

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
  /** Each a section of its own. */
  lists: rows({
    label: m.content_label_lists,
    row: z.strictObject({
      id: z.string(),
      title: text({ label: m.office_edit_label_list_title, max: NAME_MAX_LENGTH }),
      items: rows({
        label: m.content_label_list_items,
        row: z.strictObject({
          id: z.string(),
          title: text({ label: m.office_edit_label_item_title, max: 300 }),
          text: text({ label: m.office_edit_label_item_text, max: 1000 }).nullable(),
          /** A page of this site or another one; with none, the entry is a plain numbered row. */
          href: link({ label: m.edit_label_link }).nullable(),
        }),
      }),
    }),
  }),
  /** The archive's posts of the category the page names (`NOTICE_CATEGORY` in its slice). */
  notices: z.strictObject({ title: sectionTitle() }),
  /** The forms library's sections shown here, by key; each is a section of the page under its own title. */
  files: z.array(z.string()),
  people: z.strictObject({
    title: sectionTitle(),
    staff: rows({ label: m.content_label_people, row: person }),
  }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "مدیریت امور پژوهشی",
    en: "Research Affairs",
  },
  lede: {
    fa: "طرح‌های پژوهشی، گرنت‌ها و هزینه شرکت در همایش‌ها، و گزارش‌های JCR.",
    en: "Research projects, grants, conference funding and the JCR reports.",
  },
  contact: {
    phone: "08138411546",
    fax: null,
    email: null,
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
        id: "research-forms-and-regulations",
        icon: "regulations",
        title: {
          fa: "فرم‌ها و آیین‌نامه‌های پژوهشی",
          en: "Research forms and regulations",
        },
        description: {
          fa: "همایش‌ها، طرح‌ها و گرنت‌ها",
          en: "Conferences, projects and grants",
        },
        href: "/documents#forms-research",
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
    id: "hamidreza-shahdoosti",
    honorific: "doctor",
    name: {
      fa: "حمیدرضا شاه‌دوستی",
      en: "Hamidreza Shahdoosti",
    },
    jobTitle: {
      fa: "مدیر امور پژوهشی",
      en: "Director of research affairs",
    },
    rank: "associate",
    degree: null,
    phone: null,
    email: null,
    resumeUrl: null,
    photo: null,
  },
  lists: [
    {
      id: "units",
      title: {
        fa: "زیرمجموعه‌ها",
        en: "Units",
      },
      items: [
        {
          id: "central-library",
          title: {
            fa: "کتابخانه مرکزی",
            en: "Central Library",
          },
          text: null,
          href: "/offices/library",
        },
        {
          id: "industry-liaison",
          title: {
            fa: "گروه تحقیقات کاربردی و ارتباط با صنعت",
            en: "Industry Liaison",
          },
          text: null,
          href: "/offices/industry",
        },
        {
          id: "central-laboratory",
          title: {
            fa: "آزمایشگاه مرکزی",
            en: "Central Laboratory",
          },
          text: null,
          href: "/offices/central-lab",
        },
        {
          id: "university-press",
          title: {
            fa: "اداره انتشارات",
            en: "University Press",
          },
          text: null,
          href: "/offices/press",
        },
      ],
    },
  ],
  notices: {
    title: {
      fa: "اطلاعیه‌ها",
      en: "Notices",
    },
  },
  files: ["research-affairs-jcr"],
  people: {
    title: {
      fa: "مدیر و کارشناسان",
      en: "Head and staff",
    },
    staff: [
      {
        id: "arezoo-ansari-delshad",
        honorific: null,
        name: {
          fa: "آرزو انصاری دلشاد",
          en: "Arezoo Ansari Delshad",
        },
        jobTitle: {
          fa: "کارشناس امور پژوهشی",
          en: "Research affairs officer",
        },
        rank: null,
        degree: null,
        phone: "08138411546",
        email: null,
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
