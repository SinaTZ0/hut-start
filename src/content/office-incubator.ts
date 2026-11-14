import { z } from "zod";

import { choice, email, HONORIFIC_OPTIONS, link, NAME_MAX_LENGTH, phone, photo, rows, text } from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Incubator, Technology and Entrepreneurship Centre =====*/
// Its page (`/offices/incubator`): how to reach it, what it is with its head beside that, its notices and its people.
// Its `<title>`, search description and name in menus are the registry's (`src/lib/pages.ts`).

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
    fa: "مرکز رشد، فناوری و کارآفرینی",
    en: "Incubator, Technology and Entrepreneurship Centre",
  },
  lede: {
    fa: "فضای کار، مشاوره و خدمات برای کسب‌وکارهای نوپا و صاحبان ایده، از ایده تا راه‌اندازی.",
    en: "Space, advice and services for start-ups and people with an idea, from the idea to launch.",
  },
  contact: {
    phone: "08138411464",
    fax: null,
    email: null,
    place: null,
    hours: {
      fa: "۸ تا ۱۶، روزهای غیرتعطیل",
      en: "8:00 to 16:00 on working days",
    },
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "مراکز رشد برای آماده‌سازی کسب‌وکارهای نوپا و آسان کردن رشد آن‌ها کار می‌کنند. هیچ کسب‌وکار تازه‌ای نمی‌تواند از روز اول همه امکانات و تجهیزات را فراهم کند؛ مرکز رشد برای مدتی مکان و ابزار کار را در اختیار صاحبان ایده می‌گذارد تا برای فعالیت در بازار واقعی آماده شوند.\n\nدر کنار فضای کار اشتراکی، مرکز رشد دسترسی به فناوری‌های تازه، دفتر کار، تسهیلات مالی و مشاوره در بازاریابی، خدمات فنی، مدیریت و منابع انسانی، امور حقوقی و مالی را فراهم می‌کند تا کسب‌وکارها راحت‌تر و سریع‌تر به مرحله راه‌اندازی برسند.\n\nمرکز رشد دانشگاه صنعتی همدان در ۱۳ بهمن ۱۴۰۲ با حضور وزیر علوم، تحقیقات و فناوری و رئیس دانشگاه افتتاح شد. اکنون فضایی به مساحت ۵۰۰ متر مربع در داخل و خارج دانشگاه برای استقرار واحدهای فناور و دفتر مرکز در نظر گرفته شده است.",
      en: "Incubators prepare new businesses and ease their growth. No new venture can have every facility from day one, so the incubator lends founders a place and the tools to work with for a while, until they are ready for the real market.\n\nBeside the shared workspace, it gives access to new technology, offices, funding and advice on marketing, technical services, management and staffing, legal and financial matters, so ventures reach launch sooner and more easily.\n\nThe university's incubator was opened on 2 February 2024 by the Minister of Science, Research and Technology and the university's president. It has 500 square metres on and off campus for its technology units and its office.",
    },
  },
  head: {
    id: "mohammad-hossein-doostmohammadi",
    honorific: "engineer",
    name: {
      fa: "محمدحسین دوست‌محمدی",
      en: "Mohammad Hossein Doostmohammadi",
    },
    jobTitle: {
      fa: "رئیس مرکز رشد، فناوری و کارآفرینی",
      en: "Head of the centre",
    },
    rank: null,
    degree: {
      fa: "مهندسی برق، گرایش الکترونیک",
      en: "Electrical engineering (electronics)",
    },
    phone: "08138411464",
    email: "doost.nohammadi@gmail.com",
    resumeUrl: "https://ee.hut.ac.ir/~doost.nohammadi",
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
        id: "mohammad-amin-ranjbaran",
        honorific: null,
        name: {
          fa: "محمدامین رنجبران",
          en: "Mohammad Amin Ranjbaran",
        },
        jobTitle: {
          fa: "کارشناس مرکز",
          en: "Centre officer",
        },
        rank: null,
        degree: null,
        phone: "08138411112",
        email: null,
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
