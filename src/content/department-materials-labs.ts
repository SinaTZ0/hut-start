import { z } from "zod";

import { file, NAME_MAX_LENGTH, rows, text, textList } from "#/lib/content/field";
import { LAB_FILE_FORMATS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Materials Engineering Labs =====*/
// Its page (`/departments/materials/labs`): what the labs are with the lab experts beside that, each lab with what it's for
// and its equipment, the supervisors, and the labs' files. Its `<title>`, search description and name in menus are the
// registry's (`src/lib/pages.ts`). Its people are the department's (`department-materials.ts`, each member's `lab`); the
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
    fa: "آزمایشگاه‌های مهندسی مواد",
    en: "Materials Engineering labs",
  },
  lede: {
    fa: "آزمایشگاه‌ها و کارگاه‌های گروه مهندسی مواد: کاری که در هرکدام انجام می‌شود، تجهیزاتشان، و سرپرستان و کارشناسانی که پاسخگوی شما هستند.",
    en: "The Materials Engineering department's labs and workshops: what each is for, its equipment, and the supervisors and experts to ask.",
  },
  intro: {
    title: {
      fa: "معرفی",
      en: "About the labs",
    },
    text: {
      fa: "مهندسي مواد يكي از رشته هاي مهندسي است كه به درستي لقب مادر رشته هاي مهندسي را به خود اختصاص داده است.اين رشته به عنوان يك رشته مستقل،قدمتي حدود هفتاد ساله دارد. در ايران نيز از حدود40سال قبل اين رشته در دانشگاههاي كشور تدريس ميشود. تحولاتي كه در عرصه علم و صنعت صورت گرفته، بطور مستقيم يا غير مستقيم حاصل تلاش و پيشرفت در اين رشته مهندسي است. علم مواد شامل پژوهش و تحقیق برای دستیابی به دانش پایه و اساسی در مورد ساختار درونی، خواص و فرآیند بهینه‌سازی مواد جهت استفاده نمودن آن‌‌‌هاست. در حالی که مهندسی مواد اصولاً در ارتباط با استفاده عملی از دانش پایه مواد (علم مواد) است، به گونه‌ای که بتوان مواد را به محصولات دلخواه یا مورد نیاز جامعه تبدیل کرد.",
      en: "Materials engineering is often called the mother of engineering. Its labs serve teaching and research in mechanical properties, heat treatment, metallography and extractive metallurgy, with a research lab for graduate work.",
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
        id: "mechanical-properties-lab",
        name: {
          fa: "آزمایشگاه خواص مکانیکی",
          en: "Mechanical properties lab",
        },
        description: {
          fa: "آزمایشگاه خواص مکانیکی مواد مجهز به دستگاه کشش و فشار (سنتام 5 تن) با قابلیت تغییر شکل گرم، دستگاه ضربه شارپی، سختی سنج برینل، راکول و ویکرز؛",
          en: "Equipped with a 5-tonne Santam tensile and compression tester capable of hot deformation, a Charpy impact tester, and Brinell, Rockwell and Vickers hardness testers.",
        },
        equipment: [],
      },
      {
        id: "heat-treatment-lab",
        name: {
          fa: "آزمایشگاه عملیات حرارتی",
          en: "Heat treatment lab",
        },
        description: {
          fa: "آزمایشگاه عملیات حرارتی مجهز به انواع کوره ها تا دمای 1700 درجه سانتیگراد، کوره القایی با قابلیت انجام عملیات حرارتی، کوره القایی ذوب؛",
          en: "Equipped with furnaces up to 1700 °C, an induction furnace for heat treatment and an induction melting furnace.",
        },
        equipment: [],
      },
      {
        id: "metallography-lab",
        name: {
          fa: "آزمایشگاه متالوگرافی",
          en: "Metallography lab",
        },
        description: {
          fa: "آزمایشگاه متالوگرافی مجهز به کاتر، مانت گرم، سمباده زنی و پولیشر اتوماتیک و دستی، انواع میکروسکوپهای نوری، نرم افزارهای تحلیل ساختار؛",
          en: "Equipped with a cutter, hot mounting, automatic and manual grinding and polishing machines, optical microscopes and structure-analysis software.",
        },
        equipment: [],
      },
      {
        id: "extractive-metallurgy-lab",
        name: {
          fa: "آزمایشگاه استخراج فلزات",
          en: "Extractive metallurgy lab",
        },
        description: {
          fa: "آزمایشگاه استخراج فلزات مجهز به انواع تجهیزات فرایند های پیرومتالورژی، هیدرومتالورژی و الکترومتالورژی (سنگ شکن، آسیای فست میل، آسیای پر انرژی، الک و شیکر، انواع کوره های باکسی و تیوپی تا دمای 1700 درجه سانتیگراد، کوره القایی ذوب، رکتیفایر، انواع pH متر و ...).",
          en: "Equipped for pyrometallurgy, hydrometallurgy and electrometallurgy: a crusher, a fast mill, a high-energy mill, sieves and a shaker, box and tube furnaces up to 1700 °C, an induction melting furnace, a rectifier, pH meters and more.",
        },
        equipment: [],
      },
      {
        id: "materials-research-lab",
        name: {
          fa: "آزمایشگاه تحقیقاتی مواد",
          en: "Materials research lab",
        },
        description: null,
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
