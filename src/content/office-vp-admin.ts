import { z } from "zod";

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
  textList,
} from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/lib/university/academic";
import { OFFICE_LINK_ICONS } from "#/lib/university/office-icons";
import { m } from "#/paraglide/messages";

/*===== Vice-Presidency for Administration and Finance =====*/
// Its page (`/offices/vp-admin`): how to reach it, its systems and links, what it is and does with its head beside
// that, its notices and its people. Its `<title>`, search description and name in menus are the registry's
// (`src/lib/pages.ts`).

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
    /** Paragraphs separated by a blank line. With none and no duties, the section shows only while editing. */
    intro: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }).nullable(),
  }),
  /** Numbered under the intro, in the same section. */
  duties: z.strictObject({
    title: sectionTitle(),
    items: textList({ label: m.office_edit_label_duty, max: 1000, addLabel: m.office_edit_add_duty }),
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
    fa: "معاونت اداری و مالی",
    en: "Vice-Presidency for Administration and Finance",
  },
  lede: {
    fa: "امور اداری، پشتیبانی و مالی دانشگاه، بودجه و سامانه‌های کارکنان.",
    en: "The university's administration, support services, finances and budget, and the staff systems.",
  },
  contact: {
    phone: "08138380420",
    fax: null,
    email: "adminvice@hut.ac.ir",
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
        id: "attendance",
        icon: "system",
        title: {
          fa: "سامانه حضور و غیاب",
          en: "Attendance",
        },
        description: {
          fa: "ورود و خروج کارکنان",
          en: "Staff clock-in",
        },
        href: "http://io.hut.ac.ir/eosLogin.aspx",
      },
      {
        id: "office-automation",
        icon: "system",
        title: {
          fa: "اتوماسیون اداری",
          en: "Office automation",
        },
        description: {
          fa: "نامه‌ها و گردش کار",
          en: "Letters and workflow",
        },
        href: "https://eoffice.hut.ac.ir/",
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
  duties: {
    title: {
      fa: "وظایف اداره",
      en: "What the office does",
    },
    items: [
      {
        fa: "ابلاغ مصوبات، مقررات و آیین‌نامه‌های ابلاغی رئیس دانشگاه به واحدهای مربوط و نظارت بر اجرای آن‌ها",
        en: "Passing the president's decisions, rules and regulations to the offices concerned and overseeing how they are applied",
      },
      {
        fa: "تدوین آیین‌نامه‌ها، دستورالعمل‌ها و دستور جلسات مرتبط با وظایف معاونت برای تصویب",
        en: "Drafting the vice-presidency's regulations, instructions and meeting agendas for approval",
      },
      {
        fa: "نظارت بر واحدهای تابعه برای اطمینان از اجرای درست وظایف آن‌ها",
        en: "Overseeing the offices under it to make sure they do their work properly",
      },
      {
        fa: "ارائه گزارش‌های لازم درباره واحدهای تحت نظر به رئیس دانشگاه",
        en: "Reporting to the president on the offices it oversees",
      },
      {
        fa: "پیشنهاد افراد شایسته برای سمت‌های مدیریتی حوزه معاونت به رئیس دانشگاه",
        en: "Proposing qualified people for the vice-presidency's management posts",
      },
      {
        fa: "همکاری با معاونت‌های دیگر برای اجرای اهداف، وظایف و برنامه‌های دانشگاه",
        en: "Working with the other vice-presidencies on the university's aims and plans",
      },
      {
        fa: "اداره امور اداری، پشتیبانی و مالی دانشگاه مطابق مصوبات و مقررات",
        en: "Running the university's administration, support services and finances under its rules",
      },
      {
        fa: "هماهنگی گردش کار و روش‌های کاری واحدها در راستای اهداف اجرایی دانشگاه",
        en: "Keeping the offices' workflows and methods in step with the university's goals",
      },
      {
        fa: "نظارت بر مصرف اعتبارات واحدها بر اساس بودجه تفصیلی مصوب هیئت امنا و گزارش آن به هیئت امنا",
        en: "Overseeing each office's spending against the budget approved by the board of trustees, and reporting it to the board",
      },
      {
        fa: "شناسایی نقاط قوت، تنگناها، فرصت‌ها و تهدیدها برای پیشنهاد راهبردهای بهبود",
        en: "Naming strengths, bottlenecks, opportunities and threats to propose ways forward",
      },
      {
        fa: "تشکیل کمیته تدوین روش‌های اجرایی برای بهبود تعاملات اداری میان واحدها",
        en: "Setting up a committee on procedures to improve how the offices work together",
      },
      {
        fa: "شناسایی درآمدها و کنترل چرخه مالی برای گزارش‌های مدیریتی و انضباط مالی",
        en: "Tracking income and controlling the financial cycle for management reports and financial discipline",
      },
      {
        fa: "شرکت در جلسات و کمیسیون‌های تصمیم‌گیری درباره مسائل مالی و اداری دانشگاه",
        en: "Taking part in the meetings and committees that decide the university's financial and administrative matters",
      },
    ],
  },
  head: {
    id: "abbas-fattahi",
    honorific: "doctor",
    name: {
      fa: "عباس فتاحی",
      en: "Abbas Fattahi",
    },
    jobTitle: {
      fa: "معاون اداری و مالی",
      en: "Vice-president for administration and finance",
    },
    rank: "assistant",
    degree: {
      fa: "دکتری مهندسی برق",
      en: "PhD in electrical engineering",
    },
    phone: null,
    email: "fatahi@hut.ac.ir",
    resumeUrl: "https://ee.hut.ac.ir/~fattahi/home",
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
        id: "amir-namdarmanesh",
        honorific: null,
        name: {
          fa: "امیر نامدارمنش",
          en: "Amir Namdarmanesh",
        },
        jobTitle: {
          fa: "مسئول دفتر",
          en: "Head of the vice-president's office",
        },
        rank: null,
        degree: null,
        phone: "08138380420",
        email: null,
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
