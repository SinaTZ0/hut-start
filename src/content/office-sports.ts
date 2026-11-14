import { z } from "zod";

import { choice, email, HONORIFIC_OPTIONS, link, NAME_MAX_LENGTH, phone, photo, rows, text } from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Physical Education Office =====*/
// Its page (`/offices/sports`): how to reach it, what it is with its head beside that, its notices and its people. Its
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
  /** The archive's posts of the category the page names (`NOTICE_CATEGORY` in its slice). */
  notices: z.strictObject({ title: sectionTitle() }),
  people: z.strictObject({
    title: sectionTitle(),
    staff: rows({ label: m.content_label_people, row: person }),
  }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "اداره تربیت بدنی",
    en: "Physical Education Office",
  },
  lede: {
    fa: "کلاس‌های ورزشی، سالن تندرستی و مسابقات ورزشی برای دانشجویان، کارکنان و استادان.",
    en: "Sports classes, the fitness hall and competitions for students, staff and faculty.",
  },
  contact: {
    phone: "08138411551",
    fax: null,
    email: null,
    place: {
      fa: "سالن تندرستی، ساختمان فرشچیان",
      en: "Fitness hall, Farshchian building",
    },
    hours: null,
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "ورزش بر سلامت و شادابی اثر روشنی دارد و جامعه‌ای که نیروی انسانی سالم و شادابی داشته باشد، سریع‌تر به سوی توسعه گام برمی‌دارد. اداره تربیت بدنی دانشگاه، در چارچوب برنامه‌های تربیت بدنی و ورزش دانشگاه‌ها، فعالیت‌های ورزشی و فوق‌برنامه را برای دانشجویان، کارکنان و اعضای هیئت علمی فراهم می‌کند تا به رشد معنوی، جسمی، عاطفی، عقلانی و اجتماعی آنان کمک کند.\n\nامیدواریم با همراهی جامعه دانشگاهی، در بهبود کیفیت تحصیلی دانشجویان، که هدف اصلی دانشگاه است، گام‌های مؤثری برداریم.",
      en: "Sport has a clear effect on health and well-being, and a community of healthy, lively people moves faster toward real progress. Within the national programme for university sport, the office runs sports and extracurricular activities for students, staff and faculty, to help them grow in spirit, body, mind and as members of a community.\n\nWith the whole university's help, we hope to take real steps toward the university's main aim: the quality of its students' studies.",
    },
  },
  head: {
    id: "mohammad-bakhshandeh",
    honorific: null,
    name: {
      fa: "محمد بخشنده",
      en: "Mohammad Bakhshandeh",
    },
    jobTitle: {
      fa: "رئیس اداره تربیت بدنی",
      en: "Head of physical education",
    },
    rank: null,
    degree: null,
    phone: "08138411551",
    email: null,
    resumeUrl: null,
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
      fa: "کارشناسان",
      en: "Staff",
    },
    staff: [
      {
        id: "ali-akbar-naseri",
        honorific: null,
        name: {
          fa: "علی‌اکبر ناصری",
          en: "Ali Akbar Naseri",
        },
        jobTitle: {
          fa: "کارشناس تربیت بدنی",
          en: "Physical education officer",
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
};
