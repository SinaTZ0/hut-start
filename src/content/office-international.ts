import { z } from "zod";

import { choice, email, HONORIFIC_OPTIONS, link, NAME_MAX_LENGTH, phone, photo, rows, text } from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== International Scientific Cooperation =====*/
// Its page (`/offices/international`): how to reach it, what it is with its head beside that and its people. Its
// `<title>`, search description and name in menus are the registry's (`src/lib/pages.ts`).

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
  about: z.strictObject({
    title: sectionTitle(),
    /** Paragraphs separated by a blank line. With none, the section shows only while editing. */
    intro: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }).nullable(),
  }),
  /** Beside the intro when there is one; otherwise first among the staff. */
  head: person.nullable(),
  people: z.strictObject({
    title: sectionTitle(),
    staff: rows({ label: m.content_label_people, row: person }),
  }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "اداره همکاری‌های علمی بین‌المللی",
    en: "International Scientific Cooperation",
  },
  lede: {
    fa: "همکاری‌های علمی دانشگاه با دانشگاه‌ها و پژوهشگران خارج از کشور.",
    en: "The university's scientific cooperation with universities and researchers abroad.",
  },
  contact: {
    phone: "08138411560",
    fax: "08138411100",
    email: "isco@hut.ac.ir",
    place: null,
    hours: null,
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: null,
  },
  head: {
    id: "hassan-bashiri",
    honorific: "doctor",
    name: {
      fa: "حسن بشیری",
      en: "Hassan Bashiri",
    },
    jobTitle: {
      fa: "رئیس اداره همکاری‌های علمی بین‌المللی",
      en: "Head of international cooperation",
    },
    rank: null,
    degree: null,
    phone: null,
    email: null,
    resumeUrl: null,
    photo: null,
  },
  people: {
    title: {
      fa: "مدیر و کارشناسان",
      en: "Head and staff",
    },
    staff: [
      {
        id: "jafar-lotfian",
        honorific: null,
        name: {
          fa: "جعفر لطفیان",
          en: "Jafar Lotfian",
        },
        jobTitle: {
          fa: "کارشناس",
          en: "Officer",
        },
        rank: null,
        degree: null,
        phone: "08138411560",
        email: "isco@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
