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
import { ACADEMIC_RANKS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Faculty Recruitment Board =====*/
// Its page (`/offices/recruitment`): how to reach it, what it is and does with its secretary beside that, how an
// application goes, its files and its staff. Its `<title>`, search description and name in menus are the registry's
// (`src/lib/pages.ts`). Its files are the forms library's (`src/orpc/library/`), named here by section.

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
    /** Paragraphs separated by a blank line. With none and no duties, the section shows only while editing. */
    intro: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }).nullable(),
  }),
  /** Numbered under the intro, in the same section. */
  duties: z.strictObject({
    title: sectionTitle(),
    items: textList({ label: m.office_edit_label_duty, max: 1000, addLabel: m.office_edit_add_duty }),
  }),
  /** Beside the intro and duties when there are any; otherwise first among the staff. */
  head: person.nullable(),
  /** What an applicant must know (how an application goes), as callouts in a section of their own. */
  notes: z.strictObject({
    title: sectionTitle(),
    items: textList({ label: m.office_edit_label_note, max: 1000, addLabel: m.office_edit_add_note }),
  }),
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
    fa: "هیئت اجرایی جذب اعضای هیئت علمی",
    en: "Faculty Recruitment Board",
  },
  lede: {
    fa: "فراخوان جذب، بررسی صلاحیت علمی و عمومی متقاضیان، و استخدام و تبدیل وضعیت اعضای هیئت علمی.",
    en: "Calls for faculty, the review of applicants' academic and general standing, and faculty hiring and tenure.",
  },
  contact: {
    phone: "08138411539",
    fax: null,
    email: "jazb@hut.ac.ir",
    place: null,
    hours: null,
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "شورای عالی انقلاب فرهنگی در سال ۱۳۸۶ با تصویب آیین‌نامه‌ای، ساختار تازه‌ای برای جذب و تبدیل وضعیت استخدامی اعضای هیئت علمی دانشگاه‌ها و مراکز تحقیقاتی تعریف کرد تا از توان دانش‌آموختگان کارآمد بهره بگیرد، نیروهای جوان داخل و خارج کشور را جذب کند، شیوه جذب را یکسان کند و دیوان‌سالاری را کاهش دهد.\n\nدر این ساختار سه سطح وجود دارد: هیئت عالی جذب زیر نظر شورای عالی انقلاب فرهنگی؛ هیئت مرکزی جذب در وزارت علوم، تحقیقات و فناوری و وزارت بهداشت، که بر جذب و تبدیل وضعیت نظارت می‌کند؛ و هیئت‌های اجرایی جذب در هر دانشگاه، که صلاحیت علمی و عمومی متقاضیان را بررسی می‌کنند.\n\nترکیب هیئت اجرایی جذب دانشگاه: رئیس دانشگاه (رئیس هیئت)، مسئول نهاد نمایندگی مقام معظم رهبری در دانشگاه، و پنج تا هفت عضو هیئت علمی به پیشنهاد رئیس دانشگاه و انتخاب هیئت عالی جذب. دبیر هیئت از میان اعضا و با حکم رئیس دانشگاه منصوب می‌شود.",
      en: "In 2007 the Supreme Council of the Cultural Revolution set out a new way to hire faculty and change their employment status at universities and research centres: to draw on able graduates, attract young researchers from Iran and abroad, make hiring the same everywhere and cut red tape.\n\nIt has three levels: the high board under the Council; a central board in each of the two ministries (science, and health), which oversees hiring and tenure; and an executive board at each university, which reviews applicants' academic and general standing.\n\nThe university's executive board is the president (who chairs it), the head of the Supreme Leader's representative office at the university, and five to seven faculty members proposed by the president and chosen by the high board. Its secretary is one of the members, appointed by the president.",
    },
  },
  duties: {
    title: {
      fa: "وظایف اداره",
      en: "What the office does",
    },
    items: [
      {
        fa: "شناسایی و تعیین نیازهای جذب هیئت علمی در گروه‌های آموزشی و پژوهشی",
        en: "Identifying where the departments need new faculty",
      },
      {
        fa: "فراخوان عمومی برای جذب اعضای هیئت علمی",
        en: "Publishing calls for faculty",
      },
      {
        fa: "تصمیم‌گیری درباره نوع استخدام (قراردادی، پیمانی، رسمی آزمایشی، رسمی قطعی، طرح سربازی، مأموریت و انتقال)",
        en: "Deciding the kind of employment (contract, fixed-term, probationary, permanent, military-service scheme, secondment, transfer)",
      },
      {
        fa: "اعلام نظر درباره توانایی علمی و صلاحیت عمومی متقاضیان استخدام و متقاضیان راتبه تحصیلی",
        en: "Ruling on the academic ability and general standing of applicants and of scholarship candidates",
      },
      {
        fa: "نظارت بر اجرای قوانین و مقررات استخدام اعضای هیئت علمی",
        en: "Overseeing the rules on hiring faculty",
      },
      {
        fa: "ارائه گزارش سالانه به هیئت مرکزی جذب وزارت علوم",
        en: "Reporting every year to the ministry's central board",
      },
    ],
  },
  head: {
    id: "hadi-delavari",
    honorific: "doctor",
    name: {
      fa: "هادی دلاوری",
      en: "Hadi Delavari",
    },
    jobTitle: {
      fa: "دبیر هیئت اجرایی جذب",
      en: "Secretary of the recruitment board",
    },
    rank: "associate",
    degree: {
      fa: "دکتری مهندسی برق",
      en: "PhD in electrical engineering",
    },
    phone: "08138411539",
    email: "jazb@hut.ac.ir",
    resumeUrl: null,
    photo: null,
  },
  notes: {
    title: {
      fa: "به خاطر داشته باشید",
      en: "Remember",
    },
    items: [
      {
        fa: "۱. دریافت درخواست متقاضیان، ۲. بررسی اولیه پرونده در هیئت اجرایی، ۳. تکمیل پرونده و ارسال به کارگروه‌های توانایی علمی و صلاحیت عمومی، ۴. بررسی در کارگروه‌ها، ۵. ارسال نتایج به هیئت اجرایی، ۶. تصمیم هیئت اجرایی، ۷. ارسال خلاصه پرونده به هیئت مرکزی جذب، ۸. تصمیم نهایی هیئت مرکزی، ۹. اعلام نتیجه به متقاضی.",
        en: "1. Applications come in, 2. the board looks at each file, 3. complete files go to the academic and general standing panels, 4. the panels meet, 5. their findings go to the board, 6. the board decides, 7. a summary goes to the ministry's central board, 8. the central board decides, 9. the university tells the applicant.",
      },
    ],
  },
  files: ["recruitment-files"],
  people: {
    title: {
      fa: "کارشناسان",
      en: "Staff",
    },
    staff: [
      {
        id: "seyed-mohammad-amir-hosseinipanah",
        honorific: null,
        name: {
          fa: "سید محمد امیرحسینی‌پناه",
          en: "Seyed Mohammad Amir Hosseinipanah",
        },
        jobTitle: {
          fa: "کارشناس دبیرخانه",
          en: "Secretariat officer",
        },
        rank: null,
        degree: null,
        phone: "08138411539",
        email: "jazb@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
