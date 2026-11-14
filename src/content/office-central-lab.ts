import { z } from "zod";

import { choice, email, HONORIFIC_OPTIONS, link, NAME_MAX_LENGTH, phone, photo, rows, text } from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Central Laboratory =====*/
// Its page (`/offices/central-lab`): how to reach it, what it is with its head beside that, its card lists, its files
// and its people. Its `<title>`, search description and name in menus are the registry's (`src/lib/pages.ts`).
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
    fa: "آزمایشگاه مرکزی",
    en: "Central Laboratory",
  },
  lede: {
    fa: "تجهیزات پیشرفته آزمایشگاهی دانشگاه در دو سطح، برای پژوهشگران دانشگاه و بیرون از آن، صنایع و بخش خصوصی.",
    en: "The university's advanced lab equipment, at two levels, for researchers inside and outside the university, industry and private clients.",
  },
  contact: {
    phone: "08138411446",
    fax: null,
    email: "Centrallab@hut.ac.ir",
    place: null,
    hours: {
      fa: "شنبه تا چهارشنبه، به‌جز روزهای تعطیل",
      en: "Saturday to Wednesday, except holidays",
    },
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "آزمایشگاه مرکزی دانشگاه صنعتی همدان در سال ۱۳۹۵، در راستای سند راهبردی دانشگاه، برای ارائه خدمات پژوهشی به اعضای هیئت علمی، پژوهشگران و دانشجویان تحصیلات تکمیلی دانشگاه، پژوهشگران و صنعتگران کشور و مؤسسات بیرون از دانشگاه راه‌اندازی شد. این مجموعه می‌کوشد نیازهای تحقیقاتی پژوهشگران را نه‌تنها در دانشگاه و استان، که در سطح کشور برآورده کند.\n\nتجهیزات آزمایشگاه در دو سطح است: سطح A تجهیزات پیشرفته (Hi-Tech) و سطح B تجهیزات عمومی آزمایشگاهی. متمرکز کردن تجهیزات مورد نیاز رشته‌های مختلف، بهره‌وری بیشتر از آن‌ها، صرفه‌جویی در هزینه پروژه‌ها، ارتباط بیشتر میان پژوهشگران و پرهیز از انحصاری شدن دستگاه‌ها از اهداف آن است.\n\nخدمات آزمایشگاه برای همه دانشگاه‌ها، مؤسسات علمی و تحقیقاتی، صنایع و بخش خصوصی است: هر شخص حقیقی یا حقوقی می‌تواند با مراجعه یا تماس تلفنی از آن استفاده کند. برای ثبت درخواست، فرم سطح A یا B را از بخش فایل‌ها بگیرید و پس از تکمیل به ایمیل آزمایشگاه بفرستید.",
      en: "The central laboratory opened in 2016, as part of the university's strategic plan, to serve the university's faculty, researchers and graduate students, researchers and industry across Iran, and outside institutions. It aims to meet researchers' needs not only at the university and in the province but nationally.\n\nIts equipment is at two levels: level A is high-tech instruments, level B general lab equipment. Keeping the instruments different fields need in one place lets them be used more, saves projects money, brings researchers together and keeps any machine from becoming one group's own.\n\nIts services are open to every university, research institute, company and private client: anyone can come in or call. To book a test, fill in the level A or B request form from the files below and email it to the lab.",
    },
  },
  head: {
    id: "ahmad-ghaderi-hamidi",
    honorific: "doctor",
    name: {
      fa: "احمد قادری حمیدی",
      en: "Ahmad Ghaderi Hamidi",
    },
    jobTitle: {
      fa: "مدیر آزمایشگاه مرکزی",
      en: "Director of the central laboratory",
    },
    rank: "assistant",
    degree: {
      fa: "دکتری مهندسی مواد",
      en: "PhD in materials engineering",
    },
    phone: "08138411446",
    email: "Centrallab@hut.ac.ir",
    resumeUrl: null,
    photo: null,
  },
  lists: [
    {
      id: "research-labs",
      title: {
        fa: "آزمایشگاه‌های تحقیقاتی",
        en: "Research labs",
      },
      items: [
        {
          id: "chemistry-research-lab",
          title: {
            fa: "آزمایشگاه تحقیقاتی شیمی",
            en: "Chemistry research lab",
          },
          text: null,
          href: null,
        },
        {
          id: "materials-research-lab",
          title: {
            fa: "آزمایشگاه تحقیقاتی مواد",
            en: "Materials research lab",
          },
          text: null,
          href: null,
        },
        {
          id: "mining-research-lab",
          title: {
            fa: "آزمایشگاه تحقیقاتی معدن",
            en: "Mining research lab",
          },
          text: null,
          href: null,
        },
      ],
    },
    {
      id: "level-a-equipment",
      title: {
        fa: "تجهیزات سطح A",
        en: "Level A equipment",
      },
      items: [
        {
          id: "gas-chromatograph",
          title: {
            fa: "کروماتوگرافی گازی",
            en: "Gas chromatograph",
          },
          text: {
            fa: "7890 B · Agilent technologies",
          },
          href: "https://lab.hut.ac.ir/%DA%A9%D8%B1%D9%88%D9%85%D8%A7%D8%AA%D9%88%DA%AF%D8%B1%D8%A7%D9%81%DB%8C-%DA%AF%D8%A7%D8%B2%DB%8C",
        },
        {
          id: "atomic-absorption-spectrometer",
          title: {
            fa: "جذب اتمی",
            en: "Atomic absorption spectrometer",
          },
          text: {
            fa: "Agilent technologies 200 series AA · Agilent technologies",
          },
          href: "https://lab.hut.ac.ir/%D8%AC%D8%B0%D8%A8-%D8%A7%D8%AA%D9%85%DB%8C",
        },
        {
          id: "vibrating-sample-magnetometer-vsm",
          title: {
            fa: "مغناطومتر نمونه مرتعش VSM",
            en: "Vibrating sample magnetometer (VSM)",
          },
          text: {
            fa: "FORC-MDKF · مغناطیس دانش پژوه کاشان",
          },
          href: "https://lab.hut.ac.ir/%D9%85%D8%BA%D9%86%D8%A7%D8%B7%D9%88%D9%85%D8%AA%D8%B1-%D9%86%D9%85%D9%88%D9%86%D9%87-%D9%85%D8%B1%D8%AA%D8%B9%D8%B4-vsm",
        },
        {
          id: "thermal-analysis-sdt",
          title: {
            fa: "آنالیز حرارتی",
            en: "Thermal analysis (SDT)",
          },
          text: {
            fa: "SDT-Q600 · TA Instrument",
          },
          href: "https://lab.hut.ac.ir/%D9%85%D8%AC%D9%85%D9%88%D8%B9%D9%87-%D8%A2%D9%86%D8%A7%D9%84%DB%8C%D8%B2%D9%87%D8%A7%DB%8C-%D8%AD%D8%B1%D8%A7%D8%B1%D8%AA%DB%8C",
        },
        {
          id: "electrochemical-workstation-potentiostat",
          title: {
            fa: "مشخصه‌یابی الکتروشیمیایی (پتانسیواستات)",
            en: "Electrochemical workstation (potentiostat)",
          },
          text: {
            fa: "CompactStat, 20250h · Ivium",
          },
          href: "https://lab.hut.ac.ir/%D9%85%D8%AC%D9%85%D9%88%D8%B9%D9%87-%D9%85%D8%B4%D8%AE%D8%B5%D9%87%C2%AC%DB%8C%D8%A7%D8%A8%DB%8C-%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%D9%88%D8%B4%DB%8C%D9%85%DB%8C%D8%A7%DB%8C%DB%8C-%D9%BE%D8%AA%D8%A7%D9%86%D8%B3%DB%8C%D9%88%D8%A7%D8%B3%D8%AA%D8%A7%D8%AA-",
        },
        {
          id: "density-meter",
          title: {
            fa: "دانسیتومتر",
            en: "Density meter",
          },
          text: {
            fa: "DMA 4500 M · Anton paar",
          },
          href: "https://lab.hut.ac.ir/%D8%AF%D8%A7%D9%86%D8%B3%DB%8C%D8%AA%D9%88%D9%85%D8%AA%D8%B1",
        },
        {
          id: "viscometer",
          title: {
            fa: "ویسکومتر",
            en: "Viscometer",
          },
          text: {
            fa: "Lovis 2000 M · Anton paar",
          },
          href: "https://lab.hut.ac.ir/%D9%88%DB%8C%D8%B3%DA%A9%D9%88%D9%85%D8%AA%D8%B1",
        },
        {
          id: "tensiometer",
          title: {
            fa: "تنسیومتر",
            en: "Tensiometer",
          },
          text: {
            fa: "TD4 · لاودا",
          },
          href: "https://lab.hut.ac.ir/%D8%AA%D9%86%D8%B3%DB%8C%D9%88%D9%85%D8%AA%D8%B1",
        },
        {
          id: "wear-tester",
          title: {
            fa: "آزمون سایش",
            en: "Wear tester",
          },
          text: {
            fa: "Pin on disc · دانشگاه صنعتی مالک اشتر",
          },
          href: "https://lab.hut.ac.ir/%D8%A2%D8%B2%D9%85%D9%88%D9%86-%D8%B3%D8%A7%DB%8C%D8%B4",
        },
        {
          id: "wire-edm",
          title: {
            fa: "وایرکات",
            en: "Wire EDM",
          },
          text: {
            fa: "DK7740Z · Suzhou baoma",
          },
          href: "https://lab.hut.ac.ir/%D9%88%D8%A7%DB%8C%D8%B1%DA%A9%D8%A7%D8%AA",
        },
        {
          id: "vickers-microhardness-tester",
          title: {
            fa: "میکروسختی ویکرز",
            en: "Vickers microhardness tester",
          },
          text: {
            fa: "MH4 · کوپا پژوهش",
          },
          href: "https://lab.hut.ac.ir/%D9%85%DB%8C%DA%A9%D8%B1%D9%88-%D8%B3%D8%AE%D8%AA%DB%8C-%D9%88%DB%8C%DA%A9%D8%B1%D8%B2",
        },
        {
          id: "universal-testing-machine-25",
          title: {
            fa: "کشش ۲۵ تن",
            en: "Universal testing machine, 25 t",
          },
          text: {
            fa: "STM-250 · SANTAM",
          },
          href: "https://lab.hut.ac.ir/%DA%A9%D8%B4%D8%B4-25-%D8%AA%D9%86",
        },
        {
          id: "uv-vis-spectrophotometer",
          title: {
            fa: "اسپکتروفتومتر فرابنفش‌مرئی (UV-Vis)",
            en: "UV-Vis spectrophotometer",
          },
          text: {
            fa: "1280 · Shimadzu",
          },
          href: "https://lab.hut.ac.ir/%D8%A7%D8%B3%D9%BE%DA%A9%D8%AA%D8%B1%D9%81%D9%88%D8%AA%D9%88%D9%85%D8%AA%D8%B1-%D9%81%D8%B1%D8%A7%D8%A8%D9%86%D9%81%D8%B4-%D9%85%D8%B1%D8%A6%DB%8C-uv-visible-",
        },
        {
          id: "universal-testing-machine-2",
          title: {
            fa: "کشش ۲ تن",
            en: "Universal testing machine, 2 t",
          },
          text: {
            fa: "STM-20 · SANTAM",
          },
          href: "https://lab.hut.ac.ir/%DA%A9%D8%B4%D8%B4-2-%D8%AA%D9%86",
        },
        {
          id: "thermal-camera",
          title: {
            fa: "دوربین حرارتی",
            en: "Thermal camera",
          },
          text: {
            fa: "IR802-M · Dali-Tech",
          },
          href: "https://lab.hut.ac.ir/%D8%AF%D9%88%D8%B1%D8%A8%DB%8C%D9%86-%D8%AD%D8%B1%D8%A7%D8%B1%D8%AA%DB%8C",
        },
        {
          id: "industrial-acoustic-imager",
          title: {
            fa: "تصویرساز آکوستیک صنعتی",
            en: "Industrial acoustic imager",
          },
          text: {
            fa: "CRY2623 · CRYSOUND",
          },
          href: "https://lab.hut.ac.ir/%D8%AA%D8%B5%D9%88%DB%8C%D8%B1%D8%B3%D8%A7%D8%B2-%D8%A2%DA%A9%D9%88%D8%B3%D8%AA%DB%8C%DA%A9-%D8%B5%D9%86%D8%B9%D8%AA%DB%8C",
        },
        {
          id: "electrical-measurement-kit",
          title: {
            fa: "تجهیزات اندازه‌گیری الکتریکی",
            en: "Electrical measurement kit",
          },
          text: {
            fa: "PQ3198 · HIOKI ژاپن",
          },
          href: "https://lab.hut.ac.ir/%D8%AA%D8%AC%D9%87%DB%8C%D8%B2%D8%A7%D8%AA-%D8%A7%D9%86%D8%AF%D8%A7%D8%B2%D9%87-%DA%AF%DB%8C%D8%B1%DB%8C-%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%DB%8C%DA%A9%DB%8C",
        },
        {
          id: "power-analyser",
          title: {
            fa: "پاورآنالایزر",
            en: "Power analyser",
          },
          text: {
            fa: "PQ3198 · HIOKI ژاپن",
          },
          href: "https://lab.hut.ac.ir/%D9%BE%D8%A7%D9%88%D8%B1%D8%A2%D9%86%D8%A7%D9%84%D8%A7%DB%8C%D8%B2%D8%B1",
        },
        {
          id: "vibration-analyser",
          title: {
            fa: "آنالیز ارتعاشات",
            en: "Vibration analyser",
          },
          text: {
            fa: "3 channel Leonova Emerald Portable Vibration Analyzer · Leonova Emerald سوئد",
          },
          href: "https://lab.hut.ac.ir/%D8%A2%D9%86%D8%A7%D9%84%DB%8C%D8%B2-%D8%A7%D8%B1%D8%AA%D8%B9%D8%A7%D8%B4%D8%A7%D8%AA",
        },
        {
          id: "dynamic-light-scattering-dls",
          title: {
            fa: "دستگاه پراکندگی نور پویا (DLS)",
            en: "Dynamic light scattering (DLS)",
          },
          text: {
            fa: "SZ-100V2 · HORIBA",
          },
          href: "https://lab.hut.ac.ir/%D8%AF%D8%B3%D8%AA%DA%AF%D8%A7%D9%87-%D9%BE%D8%B1%D8%A7%DA%A9%D9%86%D8%AF%DA%AF%DB%8C-%D9%86%D9%88%D8%B1-%D9%BE%D9%88%DB%8C%D8%A7-dls-",
        },
      ],
    },
    {
      id: "level-b-equipment",
      title: {
        fa: "تجهیزات سطح B",
        en: "Level B equipment",
      },
      items: [
        {
          id: "centrifuge",
          title: {
            fa: "سانتریفیوژ",
            en: "Centrifuge",
          },
          text: {
            fa: "HS18500 · فرزانه آرمان",
          },
          href: "https://lab.hut.ac.ir/%D8%B3%D8%A7%D9%86%D8%AA%D8%B1%DB%8C%D9%81%DB%8C%D9%88%DA%98",
        },
        {
          id: "centrifuge-t-16",
          title: {
            fa: "سانتریفیوژ T.16",
            en: "Centrifuge T.16",
          },
          text: {
            fa: "T.16 · اروم تجهیز گستر",
          },
          href: "https://lab.hut.ac.ir/%D8%B3%D8%A7%D9%86%D8%AA%D8%B1%DB%8C%D9%81%DB%8C%D9%88%DA%98-t.16",
        },
        {
          id: "water-deioniser",
          title: {
            fa: "دیونایزر آب",
            en: "Water deioniser",
          },
          text: {
            fa: "Water purification system pure 2000 IN · AQUA ARA. ARA TADJHIZ",
          },
          href: "https://lab.hut.ac.ir/%D8%AF%DB%8C%D9%88%D9%86%D8%A7%DB%8C%D8%B2%D8%B1-%D8%A2%D8%A8-%D9%85%D9%82%D8%B7%D8%B1-%DA%AF%DB%8C%D8%B1%DB%8C",
        },
        {
          id: "water-distiller",
          title: {
            fa: "آب‌مقطرگیر",
            en: "Water distiller",
          },
          text: {
            fa: "DW 3000 · اروم تجهیز",
          },
          href: "https://lab.hut.ac.ir/%D8%A2%D8%A8-%C2%AC%D9%85%D9%82%D8%B7%D8%B1%DA%AF%DB%8C%D8%B1%DB%8C",
        },
        {
          id: "incubator",
          title: {
            fa: "انکوباتور",
            en: "Incubator",
          },
          text: {
            fa: "PAAT ARIYA Co.",
          },
          href: "https://lab.hut.ac.ir/incubator",
        },
        {
          id: "ultrasonic-homogeniser",
          title: {
            fa: "هموژنایزر اولتراسونیک آزمایشگاهی",
            en: "Ultrasonic homogeniser",
          },
          text: {
            fa: "Instruction ultrasonic Homogenizer [400W-20kHz] · شرکت توسعه فناوری مافوق صوت",
          },
          href: "https://lab.hut.ac.ir/%D9%87%D9%85%D9%88%DA%98%D9%86%D8%A7%DB%8C%D8%B2%D8%B1-%D8%A7%D9%88%D9%84%D8%AA%D8%B1%D8%A7%D8%B3%D9%88%D9%86%DB%8C%DA%A9-%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87%DB%8C",
        },
        {
          id: "vacuum-oven",
          title: {
            fa: "آون خلأ",
            en: "Vacuum oven",
          },
          text: {
            fa: "AFE200LV · آترا",
          },
          href: "https://lab.hut.ac.ir/%D8%A2%D9%88%D9%86-%D8%AE%D9%84%D8%A3",
        },
        {
          id: "digital-balance",
          title: {
            fa: "ترازوی دیجیتال",
            en: "Digital balance",
          },
          text: {
            fa: "AS 220.R2 · RADWAG",
          },
          href: "https://lab.hut.ac.ir/%D8%AA%D8%B1%D8%A7%D8%B2%D9%88%DB%8C-%D8%AF%DB%8C%D8%AC%DB%8C%D8%AA%D8%A7%D9%84",
        },
        {
          id: "hot-plate-stirrer",
          title: {
            fa: "هات‌پلیت مگنت (هیتر استیرر)",
            en: "Hot plate stirrer",
          },
          text: {
            fa: "HPMT700 · فرزانه آرمان",
          },
          href: "https://lab.hut.ac.ir/%D9%87%D8%A7%D8%AA-%D9%BE%D9%84%DB%8C%D8%AA-%D9%85%DA%AF%D9%86%D8%AA-%D9%87%DB%8C%D8%AA%D8%B1-%D8%A7%D8%B3%D8%AA%DB%8C%D8%B1%D8%B1-",
        },
        {
          id: "ph-meter",
          title: {
            fa: "pH متر",
            en: "pH meter",
          },
          text: {
            fa: "a-AB33PH-F · Ohaus سوئیس",
          },
          href: "https://lab.hut.ac.ir/%D9%BE%DB%8C-%D8%A7%DA%86-%D9%85%D8%AA%D8%B1",
        },
        {
          id: "laboratory-furnace",
          title: {
            fa: "کوره الکتریکی آزمایشگاهی",
            en: "Laboratory furnace",
          },
          text: {
            fa: "AFE1200L/18DU · ATRA",
          },
          href: "https://lab.hut.ac.ir/%DA%A9%D9%88%D8%B1%D9%87-%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%DB%8C%DA%A9%DB%8C-%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87%DB%8C",
        },
        {
          id: "planetary-ball-mill",
          title: {
            fa: "آسیاب گلوله‌ای سیاره‌ای",
            en: "Planetary ball mill",
          },
          text: {
            fa: "PM100 · RETSCH آلمان",
          },
          href: "https://lab.hut.ac.ir/-%D8%A2%D8%B3%DB%8C%D8%A7%D8%A8-%DA%AF%D9%84%D9%88%D9%84%D9%87-%D8%A7%DB%8C-%D8%B3%DB%8C%D8%A7%D8%B1%D9%87-%D8%A7%DB%8C-planetary-ball-mill-",
        },
        {
          id: "refractometer",
          title: {
            fa: "رفرکتومتر",
            en: "Refractometer",
          },
          text: {
            fa: "Abbemat 300 · Anton paar",
          },
          href: "https://lab.hut.ac.ir/%D8%B1%D9%81%D8%B1%DA%A9%D8%AA%D9%88%D9%85%D8%AA%D8%B1",
        },
        {
          id: "tube-furnace",
          title: {
            fa: "کوره تیوبی آزمایشگاهی",
            en: "Tube furnace",
          },
          text: {
            fa: "TF5/40-1500 · آذر کوره",
          },
          href: "https://lab.hut.ac.ir/%DA%A9%D9%88%D8%B1%D9%87-%D8%AA%DB%8C%D9%88%D8%A8%DB%8C-%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87%DB%8C",
        },
      ],
    },
  ],
  files: ["central-lab-files"],
  people: {
    title: {
      fa: "کارشناسان",
      en: "Staff",
    },
    staff: [
      {
        id: "masoumeh-balali",
        honorific: "doctor",
        name: {
          fa: "معصومه بلالی",
          en: "Masoumeh Balali",
        },
        jobTitle: {
          fa: "کارشناس آزمایشگاه مرکزی",
          en: "Laboratory expert",
        },
        rank: null,
        degree: {
          fa: "دکتری شیمی معدنی (نانو)",
          en: "PhD in inorganic chemistry (nano)",
        },
        phone: "08138411217",
        email: "Centrallab@hut.ac.ir",
        resumeUrl: null,
        photo: null,
      },
      {
        id: "leila-vatannavaz",
        honorific: null,
        name: {
          fa: "لیلا وطن‌نواز",
          en: "Leila Vatannavaz",
        },
        jobTitle: {
          fa: "کارشناس آزمایشگاه مرکزی",
          en: "Laboratory expert",
        },
        rank: null,
        degree: null,
        phone: null,
        email: null,
        resumeUrl: null,
        photo: null,
      },
      {
        id: "mohaddeseh-mahdian",
        honorific: null,
        name: {
          fa: "محدثه مهدیان",
          en: "Mohaddeseh Mahdian",
        },
        jobTitle: {
          fa: "کارشناس آزمایشگاه مرکزی",
          en: "Laboratory expert",
        },
        rank: null,
        degree: null,
        phone: null,
        email: null,
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
