import { z } from "zod";

import { file, NAME_MAX_LENGTH, rows, text, textList } from "#/lib/content/field";
import { LAB_FILE_FORMATS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Electrical Engineering Labs =====*/
// Its page (`/departments/ee/labs`): what the labs are with the lab experts beside that, each lab with what it's for
// and its equipment, the supervisors, and the labs' files. Its `<title>`, search description and name in menus are the
// registry's (`src/lib/pages.ts`). Its people are the department's (`department-ee.ts`, each member's `lab`); the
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
    fa: "آزمایشگاه‌های مهندسی برق",
    en: "Electrical Engineering labs",
  },
  lede: {
    fa: "آزمایشگاه‌ها و کارگاه‌های گروه مهندسی برق: کاری که در هرکدام انجام می‌شود، تجهیزاتشان، و سرپرستان و کارشناسانی که پاسخگوی شما هستند.",
    en: "The Electrical Engineering department's labs and workshops: what each is for, its equipment, and the supervisors and experts to ask.",
  },
  intro: {
    title: {
      fa: "معرفی",
      en: "About the labs",
    },
    text: {
      fa: "آزمایشگاههای گروه برق فعالیت خود را از سال ۱۳85 با هدف ارائه خدمات آموزشی به دانشجویان محترم آغاز نموده ‌است. گروه مهندسی برق تلاش نموده‌است با تهیه تجهیزات استاندارد و دقیق، زمینه‌های تحقیقاتی و آزمایشگاهی مهندسی برق را پوشش داده و در جهت رفع نیازهای علمی و آزمایشگاهی دانشجویان گام بردارد. هم‌اکنون آزمایشگاههای این گروه با دارا بودن تجهیزات دقیق و استاندارد آماده انجام کلیه دروس آزمایشگاهی می‌باشد که شامل آزمایشگاه‌های ذیل است.",
      en: "The department's labs opened in 2006 to support teaching. With standard, precise equipment they cover electrical engineering's research and lab work, and are ready for every lab course the department teaches.",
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
        id: "circuits-and-electronics",
        name: {
          fa: "آزمایشگاه مدار و الکترونیک",
          en: "Circuits and electronics lab",
        },
        description: {
          fa: "دراین آزمایشگاه دانشجویان، جنبه های عملی و نرم افزاری مفاهیم و کاربردهای دانش مدارو الکترونیک در طراحی وآزمایش مدارها و سیستم های الکترونیکی پایه را که به صورت تئوری در دروس مدارهای الکتریکی و الکترونیک 1، 2 و3 فرا گرفته اند، مورد بررسی قرار می دهند.",
          en: "Students work through the practical and software side of circuits and electronics, designing and testing the basic circuits and electronic systems they studied in theory in Electric Circuits and Electronics 1, 2 and 3.",
        },
        equipment: [],
      },
      {
        id: "digital-systems-lab",
        name: {
          fa: "آزمایشگاه سیستم های دیجیتال",
          en: "Digital systems lab",
        },
        description: {
          fa: "در این آزمایشگاه دانشجویان بصورت عملی با روش‌های تحلیل و طراحی مدارهای منطقی و سیستم‌های دیجیتال از طریق آشنایی با سخت افزار، نرم‌افزار و زبان توصیف سخت‌افزار سیستم‌های دیجیتال توسط ست آموزشی FPGA آشنا می شوند.",
          en: "Hands-on analysis and design of logic circuits and digital systems: students learn the hardware, the software and a hardware description language on FPGA training kits.",
        },
        equipment: [],
      },
      {
        id: "industrial-electronics-lab",
        name: {
          fa: "آزمایشگاه الکترونیک صنعتی",
          en: "Industrial electronics lab",
        },
        description: {
          fa: "الکترونیک صنعتی ترکیبی از قدرت,الکترونیک و کنترل است. کنترل به بررسی مشخصه های دینامیک و حالت پایدار سیستم با حلقه بسته می پردازد.",
          en: "Industrial electronics brings together power, electronics and control; the control side studies the dynamic and steady-state behaviour of closed-loop systems.",
        },
        equipment: [],
      },
      {
        id: "digital-signal-processing",
        name: {
          fa: "آزمایشگاه پردازش سیگنال های دیجیتال",
          en: "Digital signal processing lab",
        },
        description: {
          fa: "آشنایی با پردازنده های DSP و چگونگی پیاده سازی الگوریتمهای ریاضی بر روی آنها مد نظر بوده است. تست انواع الگوریتمهای پردازش سیگنال با استفاده از دو عدد A to D و D to A که تنظیم آنها به آسانی قابل انجام است.",
          en: "An introduction to DSP processors and how mathematical algorithms are implemented on them. Signal-processing algorithms are tested through an A/D and a D/A converter that are easy to configure.",
        },
        equipment: [],
      },
      {
        id: "electric-machines-lab",
        name: {
          fa: "آزمایشگاه ماشین های الکتریکی",
          en: "Electric machines lab",
        },
        description: {
          fa: "در این آزمایشگاه دانشجویان ماشینهای DC را در حالتهای ژنراتوری و موتوری در اتصالا ت مختلف می بندند. سپس ماشینهای جریان متناوب سنکرون و آسنکرون و موتورهای تکفاز را مورد آزمایش قرار می دهند. ترانسفورماتورهای تکفاز و سه فاز از دیگر آزمایشهای قابل انجام در این آزمایشگاه می باشد. همچنین دانشجویان در این کارگاه راه اندازی الکتروموتورهای تکفاز و سه فاز و کنترل آنها را فراگرفته و با مدارات قدرت و فرمان آشنا می شوند.",
          en: "Students wire DC machines as generators and motors in different connections, then test synchronous and induction AC machines and single-phase motors. Single- and three-phase transformers are tested here too, and students learn to start and control single- and three-phase motors and to build power and control circuits.",
        },
        equipment: [],
      },
      {
        id: "linear-control-lab",
        name: {
          fa: "آزمایشگاه کنترل خطی",
          en: "Linear control lab",
        },
        description: {
          fa: "در این آزمایشگا ه دانشجویان با سیستمهای کنترل خطی آشنا خواهند شد . در این راستا آزمایشهایی طراحی شده اند که دانشجویان را با تحلیل، پیاده سازی و شناسایی فرایندها و کنترل کننده های مختلف آشنا نموده و پس از آن با کاربرد این سیستمها در کنترل چند فرایند آشنا خواهند شد",
          en: "An introduction to linear control systems. The experiments take students through analysing, building and identifying processes and different controllers, and then through using them to control several processes.",
        },
        equipment: [],
      },
      {
        id: "industrial-control-lab",
        name: {
          fa: "آزمایشگاه کنترل صنعتی",
          en: "Industrial control lab",
        },
        description: {
          fa: "هدف از این آزمایشگاه، آشنایی عملی دانشجویان با مباحث فنی پیاده سازی کنترل¬ کننده¬ ها در محیط صنعتی است. در این راستا، آموزش و برنامه ¬نویسی کنترل¬ کننده¬ های منطقی برنامه¬ پذیر PLC (Programmable Logic Controller) بطور خاص مورد توجه قرار گرفته است.",
          en: "Practical work on implementing controllers in an industrial setting, with a focus on learning and programming programmable logic controllers (PLCs).",
        },
        equipment: [],
      },
      {
        id: "instrumentation-lab",
        name: {
          fa: "آزمایشگاه ابزار دقیق",
          en: "Instrumentation lab",
        },
        description: {
          fa: "آزمایشگاه ابزار دقیق با استفاده از مجموعه های آزمایشگاهی و خطوط تولید و کنترل صنعتی شبیه سازی شده ؛ سنسور های صنعتی که در صنعت استفاده می شود را مورد بررسی قرار می دهد. در این آزمایشگاه می توان با استفاده از سنسورهای موجود و بردهای میکرو کنترلر و PLC موجود در آزمایشگاه پروژه های تحقیقاتی مورد نیاز در بخش صنعت را انجام داد و سنسورهای خاص را در بخش تحقیق طراحی و سپس به مرحله تولید صنعتی رساند.",
          en: "Using lab kits and simulated industrial production and control lines, the instrumentation lab studies the sensors used in industry. With its sensors, microcontroller boards and PLCs, it also takes on research projects for industry, and special sensors designed here can be taken through to production.",
        },
        equipment: [],
      },
      {
        id: "communication-circuits-lab",
        name: {
          fa: "آزمایشگاه مدارهای مخابراتی",
          en: "Communication circuits lab",
        },
        description: {
          fa: "در این آزمایشگاه دانشجویان با عملکرد مدارات و سیستم های مخابراتی آنالوگ بصورت عملی در قالب مجموعه برد های آموزشی آشنا می شونددر این آزمایشگاه به",
          en: "Students learn how analog communication circuits and systems work, hands-on, on a set of training boards.",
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
