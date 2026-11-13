import { z } from "zod";

import { choice, email, HONORIFIC_OPTIONS, link, NAME_MAX_LENGTH, phone, photo, rows, text } from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== University Press =====*/
// Its page (`/offices/press`): how to reach it, what it is and how a book gets published, with its head beside that,
// then its books on a shelf, its council and its files. Its `<title>`, search description and name in menus are the
// registry's (`src/lib/pages.ts`); its files are the forms library's.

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
    /** Paragraphs separated by a blank line. With none and no head, the section shows only while editing. */
    intro: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }).nullable(),
  }),
  /** Beside the intro; the press has no other staff. */
  head: person.nullable(),
  /** Each a section of its own: books standing on a shelf, cover first. */
  shelves: rows({
    label: m.content_label_shelves,
    row: z.strictObject({
      id: z.string(),
      title: text({ label: m.office_edit_label_list_title, max: NAME_MAX_LENGTH }),
      books: rows({
        label: m.content_label_books,
        row: z.strictObject({
          id: z.string(),
          title: text({ label: m.office_edit_label_item_title, max: 300 }),
          /** Who wrote or translated it, and when. */
          text: text({ label: m.office_edit_label_item_text, max: 1000 }).nullable(),
          /** The book's page on the press's old site. */
          href: link({ label: m.edit_label_link }).nullable(),
          cover: photo({ label: m.office_edit_label_cover }).nullable(),
        }),
      }),
    }),
  }),
  /** Each a section of its own: the council, as a numbered index. */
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
  /** The forms library's sections shown here, by key; each is a section of the page under its own title. */
  files: z.array(z.string()),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "اداره انتشارات",
    en: "University Press",
  },
  lede: {
    fa: "کتاب‌های تألیفی و ترجمه دانشگاه در فنی‌مهندسی، علوم پایه و مدیریت، و راه چاپ کتاب در مرکز نشر.",
    en: "The university's books, written and translated, in engineering, the sciences and management, and how to publish one with it.",
  },
  contact: {
    phone: "08138411546",
    fax: null,
    email: "entesharat.hut2025@gmail.com",
    place: null,
    hours: null,
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "نشر کتاب از نشانه‌های توسعه یک مجموعه دانشگاهی است. مرکز نشر دانشگاه صنعتی همدان با پیشینه‌ای حدود ده‌ساله در انتشار کتاب‌های فنی‌مهندسی، علوم پایه و مدیریت صنایع، با چاپ بیش از ۵۰ عنوان کتاب تألیفی و ترجمه، در ارتقای جامعه علمی کشور سهم دارد.\n\nکتاب‌های پذیرفته‌شده پس از بررسی در شورای چاپ و نشر دانشگاه برای داوری فرستاده می‌شوند. داوران از میان استادان صاحب‌نظر دانشگاه‌های کشور در موضوع هر کتاب انتخاب می‌شوند و اگر نتیجه داوری ارزش علمی، آموزشی و پژوهشی کتاب را تأیید کند، کتاب با نشان دانشگاه صنعتی همدان چاپ می‌شود.",
      en: "Publishing books is one of the marks of a growing university. The press has published engineering, science and industrial management books for about ten years, more than 50 titles written or translated by the university's people.\n\nA proposed book is first reviewed by the university's publishing council and then sent to referees: professors from universities across Iran who know its subject. If they confirm its scientific, teaching and research value, the book is printed under the university's name.",
    },
  },
  head: {
    id: "arezoo-ansari-delshad",
    honorific: null,
    name: {
      fa: "آرزو انصاری دلشاد",
      en: "Arezoo Ansari Delshad",
    },
    jobTitle: {
      fa: "رئیس اداره انتشارات و دبیر شورای انتشارات",
      en: "Head of the press and secretary of its council",
    },
    rank: null,
    degree: null,
    phone: "08138411546",
    email: "entesharat.hut2025@gmail.com",
    resumeUrl: null,
    photo: null,
  },
  shelves: [
    {
      id: "our-books",
      title: {
        fa: "کتاب‌های دانشگاه",
        en: "Our books",
      },
      books: [
        {
          id: "carbocationha",
          title: {
            fa: "کربوکاتیون‌ها و کاربرد کاتالیزگری آنها در واکنش‌های آلی",
            en: "Carbocations and their catalytic use in organic reactions",
          },
          text: {
            fa: "ترجمه سید احمدرضا موسوی زارع، ۱۴۰۳",
          },
          href: "https://press.hut.ac.ir/carbocationha",
          cover: null,
        },
        {
          id: "fazmax",
          title: {
            fa: "فازهای مکس (MAX) خواص نیتریدها و کاربیدهای سه‌تایی قابل ماشین‌کاری",
            en: "MAX phases",
          },
          text: {
            fa: "ترجمه اکبر حیدرپور، امیر الحاجی، امیر حسین حقیقی رفیگر، ۱۳۹۹",
          },
          href: "https://press.hut.ac.ir/fazmax",
          cover: null,
        },
        {
          id: "aspenplus",
          title: {
            fa: "کاربرد اسپن پلاس در آموزش ترمودینامیک",
            en: "Teaching thermodynamics with Aspen Plus",
          },
          text: {
            fa: "ترجمه ابوالفضل شجاعیان، ۱۳۹۷",
          },
          href: "https://press.hut.ac.ir/aspenplus",
          cover: null,
        },
        {
          id: "kasri",
          title: {
            fa: "کنترل غیر خطی مرتبه کسری کاربردی",
            en: "Applied fractional-order nonlinear control",
          },
          text: {
            fa: "تألیف هادی دلاوری، حمید حیدری‌نژاد، ۱۳۹۸",
          },
          href: "https://press.hut.ac.ir/kasri",
          cover: null,
        },
        {
          id: "takhrib",
          title: {
            fa: "مروری بر روش استخراج تخریب بزرگ",
            en: "A review of block caving",
          },
          text: {
            fa: "ترجمه مصطفی اسدی زاده، بهنام علی پنهانی، ۱۳۹۸",
          },
          href: "https://press.hut.ac.ir/takhrib",
          cover: null,
        },
        {
          id: "tahlil2",
          title: {
            fa: "تحلیل مدارهای الکتریکی۲",
            en: "Electric circuit analysis 2",
          },
          text: {
            fa: "ترجمه محمدحسین دوست محمدی، حمید جنتی، ۱۳۹۹",
          },
          href: "https://press.hut.ac.ir/Tahlil2",
          cover: null,
        },
        {
          id: "tahlil1",
          title: {
            fa: "تحلیل مدارهای الکتریکی جلد اول",
            en: "Electric circuit analysis 1",
          },
          text: {
            fa: "ترجمه محمدحسین دوست محمدی، حمید جنتی، ۱۳۹۹",
          },
          href: "https://press.hut.ac.ir/Tahlil1",
          cover: null,
        },
        {
          id: "bioelecricity",
          title: {
            fa: "بیوالکتریسیته با رویکرد کمی",
            en: "Bioelectricity: a quantitative approach",
          },
          text: {
            fa: "ترجمه سمیرا عباسی، کیان اسماعیلیان، شیرکو رسولی، ۱۳۹۹",
          },
          href: "https://press.hut.ac.ir/bioelecricity",
          cover: null,
        },
        {
          id: "ms-j1",
          title: {
            fa: "مکانیک سیالات کاربردی برای مهندسان شیمی جلد اول",
            en: "Applied fluid mechanics for chemical engineers, vol. 1",
          },
          text: {
            fa: "تألیف علیرضا بهرامیان، ۱۴۰۲",
          },
          href: "https://press.hut.ac.ir/MS-j1",
          cover: null,
        },
        {
          id: "titanium",
          title: {
            fa: "ساخت افزایشی آلیاژهای تیتانیوم",
            en: "Additive manufacturing of titanium alloys",
          },
          text: {
            fa: "ترجمه امید بیات، مرتضی هادی، ۱۴۰۱",
          },
          href: "https://press.hut.ac.ir/Titanium",
          cover: null,
        },
        {
          id: "tarahi-s-d",
          title: {
            fa: "طراحی سیستم‌های دیجیتال",
            en: "Digital systems design",
          },
          text: {
            fa: "ترجمه محسن احمدوند، ۱۴۰۲",
          },
          href: "https://press.hut.ac.ir/tarahi-s-d",
          cover: null,
        },
        {
          id: "ms-j2",
          title: {
            fa: "مکانیک سیالات کاربردی برای مهندسان شیمی جلد دوم",
            en: "Applied fluid mechanics for chemical engineers, vol. 2",
          },
          text: {
            fa: "تألیف علیرضا بهرامیان، ۱۴۰۲",
          },
          href: "https://press.hut.ac.ir/MS-j2",
          cover: null,
        },
        {
          id: "shatcreit",
          title: {
            fa: "شاتکریت پاشی در استرالیا",
            en: "Shotcreting in Australia",
          },
          text: {
            fa: "ترجمه وهاب سرفرازی، کاوه عسگره، صدیقه کردشولی",
          },
          href: "https://press.hut.ac.ir/shatcreit",
          cover: null,
        },
        {
          id: "control-gh",
          title: {
            fa: "کنترل غیر خطی مبتنی بر داده کاربردی",
            en: "Applied data-driven nonlinear control",
          },
          text: {
            fa: "ترجمه هادی دلاوری، امیر ویسی، ۱۴۰۴",
          },
          href: "https://press.hut.ac.ir/Control-gh",
          cover: null,
        },
        {
          id: "moghayese",
          title: {
            fa: "مقایسه و ارزیابی نتایج نرم افزار کامسول (COMSOL) با نتایج تحلیلی و آزمایشگاهی",
            en: "COMSOL results against analytical and lab results",
          },
          text: {
            fa: "تألیف جابر یوسفی سیف، حمیدرضا شمس زرندی، ۱۳۹۹",
          },
          href: "https://press.hut.ac.ir/moghayese",
          cover: null,
        },
        {
          id: "bazyabi",
          title: {
            fa: "بازیابی و بازسازی برجای فلزات",
            en: "In-situ recovery of metals",
          },
          text: {
            fa: "ترجمه وهاب سرفرازی، کاوه عسگره، صدیقه کردشولی",
          },
          href: "https://press.hut.ac.ir/bazyabi",
          cover: null,
        },
        {
          id: "riyaziat",
          title: {
            fa: "ریاضیات عمومی ۲ برای رشته های مهندسی",
            en: "Engineering mathematics 2",
          },
          text: {
            fa: "ترجمه وانیا خداکرمی، ۱۴۰۴",
          },
          href: "https://press.hut.ac.ir/Riyaziat",
          cover: null,
        },
        {
          id: "mabani-olom",
          title: {
            fa: "مبانی علوم و مهندسی پلیمر",
            en: "Fundamentals of polymer science and engineering",
          },
          text: {
            fa: "ترجمه محمد باقر سبحانی متین، ۱۴۰۴",
          },
          href: "https://press.hut.ac.ir/Mabani-olom",
          cover: null,
        },
      ],
    },
  ],
  lists: [
    {
      id: "publishing-council",
      title: {
        fa: "شورای انتشارات",
        en: "Publishing council",
      },
      items: [
        {
          id: "dr-mehdi-pourabdoli",
          title: {
            fa: "دکتر مهدی پورعبدلی",
            en: "Dr Mehdi Pourabdoli",
          },
          text: {
            fa: "رئیس شورا",
            en: "Chair",
          },
          href: null,
        },
        {
          id: "dr-hamidreza-shahdoosti",
          title: {
            fa: "دکتر حمیدرضا شاه‌دوستی",
            en: "Dr Hamidreza Shahdoosti",
          },
          text: {
            fa: "عضو شورا",
            en: "Member",
          },
          href: null,
        },
        {
          id: "dr-payam-varshovi",
          title: {
            fa: "دکتر پیام ورشوی",
            en: "Dr Payam Varshovi",
          },
          text: {
            fa: "عضو شورا",
            en: "Member",
          },
          href: null,
        },
        {
          id: "dr-hadi-delavari",
          title: {
            fa: "دکتر هادی دلاوری",
            en: "Dr Hadi Delavari",
          },
          text: {
            fa: "عضو شورا",
            en: "Member",
          },
          href: null,
        },
        {
          id: "dr-mazdak-izadi",
          title: {
            fa: "دکتر مزدک ایزدی",
            en: "Dr Mazdak Izadi",
          },
          text: {
            fa: "عضو شورا",
            en: "Member",
          },
          href: null,
        },
        {
          id: "dr-mojgan-najafi",
          title: {
            fa: "دکتر مژگان نجفی",
            en: "Dr Mojgan Najafi",
          },
          text: {
            fa: "عضو شورا",
            en: "Member",
          },
          href: null,
        },
        {
          id: "dr-masoumeh-ashourirad",
          title: {
            fa: "دکتر معصومه آشوری‌راد",
            en: "Dr Masoumeh Ashourirad",
          },
          text: {
            fa: "عضو شورا",
            en: "Member",
          },
          href: null,
        },
        {
          id: "arezoo-ansari-delshad",
          title: {
            fa: "آرزو انصاری دلشاد",
            en: "Arezoo Ansari Delshad",
          },
          text: {
            fa: "دبیر شورا",
            en: "Secretary",
          },
          href: null,
        },
      ],
    },
  ],
  files: ["press-files"],
};
