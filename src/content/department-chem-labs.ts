import { z } from "zod";

import { file, NAME_MAX_LENGTH, rows, text, textList } from "#/lib/content/field";
import { LAB_FILE_FORMATS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Chemical Engineering Labs =====*/
// Its page (`/departments/chem/labs`): what the labs are with the lab experts beside that, each lab with what it's for
// and its equipment, the supervisors, and the labs' files. Its `<title>`, search description and name in menus are the
// registry's (`src/lib/pages.ts`). Its people are the department's (`department-chem.ts`, each member's `lab`); the
// department's page reads the labs' names from here.

const sectionTitle = () => text({ label: m.content_label_section_title, max: 80 });

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }),
  intro: z.strictObject({
    title: sectionTitle(),
    /** Paragraphs separated by a blank line. With none, the section shows only while editing. */
    text: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }).nullable(),
  }),
  experts: z.strictObject({ title: sectionTitle() }),
  labs: z.strictObject({
    title: sectionTitle(),
    items: rows({
      label: m.content_label_labs,
      add: true,
      remove: true,
      row: z.strictObject({
        id: z.string(),
        name: text({ label: m.department_edit_label_lab_name, max: NAME_MAX_LENGTH }),
        description: text({ label: m.department_edit_label_lab_description, max: 1000 }).nullable(),
        equipment: textList({
          label: m.department_edit_label_equipment,
          max: 300,
          addLabel: m.department_edit_add_equipment,
        }),
      }),
    }),
  }),
  supervisors: z.strictObject({ title: sectionTitle() }),
  /** For the labs as a whole: a weekly schedule, a lab manual, safety rules. */
  files: z.strictObject({
    title: sectionTitle(),
    items: rows({
      label: m.content_label_lab_files,
      add: true,
      remove: true,
      row: z.strictObject({
        id: z.string(),
        title: text({ label: m.department_edit_label_document_title, max: 200 }),
        file: file({ label: m.department_edit_label_file, formats: LAB_FILE_FORMATS }),
      }),
    }),
  }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "آزمایشگاه‌های مهندسی شیمی",
    en: "Chemical Engineering labs",
  },
  lede: {
    fa: "آزمایشگاه‌ها و کارگاه‌های گروه مهندسی شیمی: کاری که در هرکدام انجام می‌شود، تجهیزاتشان، و سرپرستان و کارشناسانی که پاسخگوی شما هستند.",
    en: "The Chemical Engineering department's labs and workshops: what each is for, its equipment, and the supervisors and experts to ask.",
  },
  intro: {
    title: {
      fa: "معرفی",
      en: "About the labs",
    },
    text: {
      fa: "اين گروه دارای پنج آزمايشگاه تخصصی در مقطع کارشناسی شامل عمليات واحد، مکانیک سیالات، انتقال حرارت و کنترل فرآیند میباشد. همچنین یک آزمایشگاه تحقیقاتی مجهز برای دانشجویان کارشناسی ارشد دارد. با توجه به تجهیزات موجود در اين آزمايشگاهها، پتانسیل انجام پروژههاي پژوهشي در سطح كارشناسي و کارشناسی ارشد موجود است. از فعاليتهای تحقيقاتی اين گروه چندین مقاله در مجلات شناخته شده جهانی منتشر و يا در مجامع علمی ارائه شده است.",
      en: "The department has specialised undergraduate labs in unit operations, fluid mechanics, heat transfer and process control, and an equipped research lab for master's students, enough for research projects at both levels.",
    },
  },
  experts: {
    title: {
      fa: "کارشناسان آزمایشگاه",
      en: "Lab experts",
    },
  },
  labs: {
    title: {
      fa: "آزمایشگاه‌ها و کارگاه‌ها",
      en: "Labs and workshops",
    },
    items: [
      {
        id: "unit-operations-lab",
        name: {
          fa: "آزمایشگاه عمليات واحد",
          en: "Unit operations lab",
        },
        description: {
          fa: "هدف از ارائه این آزمایشگاه آشنایی دانشجویان با تجهیزات و فرآیندهای جداسازی در مقیاس نیمه صنعتی و کاربرد آموخته‌های دانشجویان است. تجهیزاتی که در حال حاضر در حال سرویس‌دهی به دانشجویان هستند عبارتند از:",
          en: "The lab introduces separation equipment and processes at pilot scale, where students apply what they have learned. The equipment now in service:",
        },
        equipment: [
          {
            fa: "برج استخراج مایع-مایع آکنده",
            en: "Packed liquid–liquid extraction column",
          },
          {
            fa: "برج تقطیر سینی‌دار",
            en: "Tray distillation column",
          },
          {
            fa: "برج جذب گاز آکنده",
            en: "Packed gas absorption column",
          },
        ],
      },
      {
        id: "fluid-mechanics-lab",
        name: {
          fa: "آزمایشگاه مکانیک سیالات",
          en: "Fluid mechanics lab",
        },
        description: {
          fa: "هدف از این آزمایشگاه درک مفاهیم مکانیک سیالات، ویژگیهای سیال، بکارگیری قوانین اساسی مکانیک و همچنین انجام محاسبات با استفاده از اطلاعات تجربی بدست آمده در آزمایشگاه میباشد. برخی از مهمترین تجهیزات موجود در این آزمایشگاه عبارتند از:",
          en: "The lab covers fluid mechanics, the properties of fluids and the basic laws of mechanics, with calculations from the data measured here. Its main equipment:",
        },
        equipment: [
          {
            fa: "دستگاه اندازه گیری نرخ حجمی سیال در سرریزهای مستطیلی و مثلثی",
            en: "Flow rate over rectangular and triangular weirs",
          },
          {
            fa: "دستگاه تونل باد: جهت بررسی میزان فشار و سرعت در ایرفویلها",
            en: "Wind tunnel, for pressure and velocity over airfoils",
          },
          {
            fa: "دستگاه تعیین عدد رینولدز: جهت بررسی نوع رژیم جریان سیال",
            en: "Reynolds number apparatus, for the flow regime",
          },
          {
            fa: "اندازهگیری دبی در اریفیس و ونتوری",
            en: "Flow measurement with orifice and venturi meters",
          },
          {
            fa: "دستگاه تعیین ویسکوزیته: تعیین گرانروی سیال به کمک روش گلوله غوطهور",
            en: "Falling-ball viscometer",
          },
          {
            fa: "بررسی عملکرد پمپها در شرایط سری و موازی",
            en: "Pumps in series and in parallel",
          },
          {
            fa: "دستگاه تعیین نیروی هیدروستاتیکی: بررسی غوطهوری نسبی و کامل یک جسم در آب",
            en: "Hydrostatic force apparatus, for partly and fully submerged bodies",
          },
        ],
      },
      {
        id: "heat-transfer-lab",
        name: {
          fa: "آزمایشگاه انتقال حرارت",
          en: "Heat transfer lab",
        },
        description: {
          fa: "هدف از این آزمایشگاه مشاهده‌ی انواع مکانیزمهای انتقال حرارت شامل هدایتی، جابجایی و تشعشعی و انجام محاسبات مربوطه با استفاده از اطلاعات تجربی بدست آمده در آزمایشگاه میباشد. تجهیزات موجود در آزمایشگاه عبارتند از:",
          en: "Students observe heat transfer by conduction, convection and radiation and work out the calculations from the data measured here. The equipment:",
        },
        equipment: [
          {
            fa: "دستگاه انتقال حرارت هدایتی: تعیین میزان حرارت در دو جهت طولی و شعاعی",
            en: "Conduction apparatus, for heat flow along a bar and radially",
          },
          {
            fa: "دستگاه انتقال حرارت جابجایی: بررسی انتقال حرارت بین سیال و جامد داغ",
            en: "Convection apparatus, for heat transfer between a fluid and a hot solid",
          },
          {
            fa: "دستگاه انتقال حرارت تشعشعی: تعیین میزان شدت تشعشع",
            en: "Radiation apparatus, for radiation intensity",
          },
          {
            fa: "مبدل حرارتی: به دو صورت پوسته- لوله و صفحهای جهت اندازهگیری میزان تبادل حرارتی",
            en: "Shell-and-tube and plate heat exchangers",
          },
        ],
      },
      {
        id: "process-control-lab",
        name: {
          fa: "آزمایشگاه کنترل فرایند",
          en: "Process control lab",
        },
        description: {
          fa: "هدف از ارائه این آزمایشگاه بکارگیری آموخته‌های دانشجویان در درسهای کنترل فرآیندهای 1 و 2 است. آزمایش‌هایی که در حال حاضر در سرویس هستند عبارتند از:",
          en: "Students apply what they learned in Process Control 1 and 2. The experiments now in service:",
        },
        equipment: [
          {
            fa: "آزمایش کنترل دما: کنترل دمای فرآیند در میله عایق توسط المان پلتیر",
            en: "Temperature control of an insulated rod with a Peltier element",
          },
          {
            fa: "آزمایش کنترل دبی: کنترل جریان سیال توسط شیر کنترل",
            en: "Flow control with a control valve",
          },
          {
            fa: "آزمایش کنترل فشار: تنظیم فشار در دو مخزن متوالی",
            en: "Pressure control in two tanks in series",
          },
          {
            fa: "آزمایش کنترل سطح: تنظیم سطح به صورت پسخور و پیشخور",
            en: "Level control, feedback and feedforward",
          },
        ],
      },
      {
        id: "research-lab",
        name: {
          fa: "آزمایشگاه تحقیقاتی",
          en: "Research lab",
        },
        description: {
          fa: "دانشجویان کارشناسی ارشد پس از گذراندن دروس تئوری برای انجام پروژه کارشناسی خود وارد آزمایشگاه تحقیقاتی می شوند و از تجهیزات و امکانات زیر در جهت پیش برد پروژه خود استفاده خواهند کرد.",
          en: "After their coursework, master's students carry out their projects in the research lab, with the equipment below.",
        },
        equipment: [
          {
            fa: "دستگاه اندازه گیری دانسیته تا 5 رقم اعشار",
            en: "Density meter, to five decimal places",
          },
          {
            fa: "دستگاه اندازه گیری ویسکوزیته",
            en: "Viscometer",
          },
          {
            fa: "دستگاه اندازه گیری ضریب شکست تا دقت 6 رقم اعشار",
            en: "Refractometer, to six decimal places",
          },
          {
            fa: "دستگاه اندازه گیری کشش سطحی (تنسیومتر)",
            en: "Surface tension meter (tensiometer)",
          },
          {
            fa: "دستگاه اسپکتروفوتومتر UV-Visible",
            en: "UV-Visible spectrophotometer",
          },
          {
            fa: "ترازوی چهار رقم اعشار",
            en: "Analytical balance, four decimal places",
          },
          {
            fa: "هدایت سنج، pH متر",
            en: "Conductivity meter and pH meter",
          },
          {
            fa: "دستگاه آب مقطر دوبار تقطیر",
            en: "Double-distilled water still",
          },
          {
            fa: "خشک کن نانو",
            en: "Nano dryer",
          },
          {
            fa: "جداسازی گازها",
            en: "Gas separation",
          },
          {
            fa: "دستگاه اندازه گیری حلالیت داروها و",
            en: "Drug solubility apparatus",
          },
          {
            fa: "سیرکولاتور با دقت 01/0 درجه",
            en: "Circulator, accurate to 0.01 °C",
          },
        ],
      },
      {
        id: "computer-aided-design",
        name: {
          fa: "آزمایشگاه محاسبات به کمک کامپیوتر (CAD)",
          en: "Computer-aided design (CAD) lab",
        },
        description: {
          fa: "این آزمایشگاه مجهز به 4 سیستم پر قدرت با هارد SSD برای انجام سریع پروژهای شبیه سازی به کمک نرم افزارهای COMSOL، ANSYS، MATLAB، ASPEN-HYSYS و ... می باشد. دانشجویانی که پروژه آن ها شبیه سازی و ... می باشد می تواند از این آزمایشگاه بهره ببرند.",
          en: "Four powerful SSD workstations for fast simulation with COMSOL, ANSYS, MATLAB, Aspen HYSYS and more, open to students whose projects are simulations.",
        },
        equipment: [],
      },
    ],
  },
  supervisors: {
    title: {
      fa: "سرپرستان",
      en: "Supervisors",
    },
  },
  files: {
    title: {
      fa: "دستورکارها و فایل‌ها",
      en: "Manuals and files",
    },
    items: [],
  },
};
