import { z } from "zod";

import { file, NAME_MAX_LENGTH, rows, text, textList } from "#/lib/content/field";
import { LAB_FILE_FORMATS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Mechanical Engineering Labs =====*/
// Its page (`/departments/mech/labs`): what the labs are with the lab experts beside that, each lab with what it's for
// and its equipment, the supervisors, and the labs' files. Its `<title>`, search description and name in menus are the
// registry's (`src/lib/pages.ts`). Its people are the department's (`department-mech.ts`, each member's `lab`); the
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
    fa: "آزمایشگاه‌های مهندسی مکانیک",
    en: "Mechanical Engineering labs",
  },
  lede: {
    fa: "آزمایشگاه‌ها و کارگاه‌های گروه مهندسی مکانیک: کاری که در هرکدام انجام می‌شود، تجهیزاتشان، و سرپرستان و کارشناسانی که پاسخگوی شما هستند.",
    en: "The Mechanical Engineering department's labs and workshops: what each is for, its equipment, and the supervisors and experts to ask.",
  },
  intro: {
    title: {
      fa: "معرفی",
      en: "About the labs",
    },
    text: {
      fa: "هم‌زمان با تأسیس گروه مهندسی مکانیک در سال 1397 در دانشگاه صنعتی همدان، آزمایشگاه‌ها و کارگاه‌های آموزشی و پژوهشی گروه مهندسی مکانیک شروع به فعالیت کردند. هم اکنون مجموعه آزمایشگاه‌ها و کارگاه‌های گروه مهندسی مکانیک با در اختیار داشتن فضایی بیش از 350 متر مربع که شامل دو مجموعه‌ی آزمایشگاهی‌ در ساختمان فرشچیان طبقه چهارم، یک مجموعه کارگاهی و یک سایت مدرن نقشه‌کشی، آماده بهره‌گیری از دانش و تجربه اساتید هیئت علمی و دانشجویان این دانشگاه است. گروه مهندسی مکانیک تلاش نموده ‌است با تهیه تجهیزات استاندارد و دقیق، زمینه‌های تحقیقاتی و آزمایشگاهی مهندسی مکانیک را پوشش داده و در جهت رفع نیازهای علمی و آزمایشگاهی دانشجویان گام بردارد. هم‌اکنون آزمایشگاههای این گروه به صورت آموزشی و پژوهشی بوده و با دارا بودن تجهیزات دقیق و استاندارد آماده انجام کلیه دروس آزمایشگاهی است.",
      en: "The mechanical engineering labs and workshops opened with the department in 2018. They take up more than 350 square metres: two lab suites on the fourth floor of the Farshchian building, a workshop and a modern drawing room.",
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
        id: "strength-of-materials",
        name: {
          fa: "آزمایشگاه مقاومت مصالح",
          en: "Strength of materials lab",
        },
        description: null,
        equipment: [],
      },
      {
        id: "machine-dynamics-and",
        name: {
          fa: "آزمایشگاه دینامیک ماشین و ارتعاشات",
          en: "Machine dynamics and vibration lab",
        },
        description: null,
        equipment: [],
      },
      {
        id: "fluid-mechanics-lab",
        name: {
          fa: "آزمایشگاه مکانیک سیالات",
          en: "Fluid mechanics lab",
        },
        description: null,
        equipment: [],
      },
      {
        id: "robotics-lab",
        name: {
          fa: "آزمایشگاه رباتیک",
          en: "Robotics lab",
        },
        description: null,
        equipment: [],
      },
      {
        id: "engineering-drawing-room",
        name: {
          fa: "سایت نقشه‌کشی صنعتی",
          en: "Engineering drawing room",
        },
        description: null,
        equipment: [],
      },
      {
        id: "machine-tools-workshop",
        name: {
          fa: "کارگاه ماشین‌ابزار و ابزارسازی",
          en: "Machine tools workshop",
        },
        description: null,
        equipment: [],
      },
      {
        id: "welding-and-sheet",
        name: {
          fa: "کارگاه جوشکاری و ورق‌کاری",
          en: "Welding and sheet-metal workshop",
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
    items: [
      {
        id: "machine-dynamics-and-vibration-lab",
        title: {
          fa: "معرفی آزمایشگاه دینامیک ماشین و ارتعاشات",
          en: "Machine dynamics and vibration lab: introduction",
        },
        file: {
          url: "https://hut.ac.ir/documents/79231/3167184/%D9%85%D8%B9%D8%B1%D9%81%DB%8C+%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87+%D8%AF%DB%8C%D9%86%D8%A7%D9%85%DB%8C%DA%A9+%D9%85%D8%A7%D8%B4%DB%8C%D9%86+%D9%88+%D8%A7%D8%B1%D8%AA%D8%B9%D8%A7%D8%B4%D8%A7%D8%AA.pdf/d885abbc-b7aa-5d2e-545c-856efcb5f007",
          format: "pdf",
        },
      },
      {
        id: "robotics-lab-introduction",
        title: {
          fa: "معرفی آزمایشگاه رباتیک",
          en: "Robotics lab: introduction",
        },
        file: {
          url: "https://hut.ac.ir/documents/79231/3167184/%D9%85%D8%B9%D8%B1%D9%81%DB%8C+%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87+%D8%B1%D8%A8%D8%A7%D8%AA%DB%8C%DA%A9.pdf/a85667a1-8caf-c10a-d5a7-cb4964ba73a8",
          format: "pdf",
        },
      },
      {
        id: "strength-of-materials-lab-introduction",
        title: {
          fa: "معرفی آزمایشگاه مقاومت مصالح",
          en: "Strength of materials lab: introduction",
        },
        file: {
          url: "https://hut.ac.ir/documents/79231/3167184/%D9%85%D8%B9%D8%B1%D9%81%DB%8C+%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87+%D9%85%D9%82%D8%A7%D9%88%D9%85%D8%AA+%D9%85%D8%B5%D8%A7%D9%84%D8%AD.pdf/4be2e143-5365-c7b1-7050-e655e89b4df6",
          format: "pdf",
        },
      },
      {
        id: "engineering-drawing-room-introduction",
        title: {
          fa: "معرفی سایت نقشه‌کشی صنعتی",
          en: "Engineering drawing room: introduction",
        },
        file: {
          url: "https://hut.ac.ir/documents/79231/3167184/%D9%85%D8%B9%D8%B1%D9%81%DB%8C+%D8%B3%D8%A7%DB%8C%D8%AA+%D9%86%D9%82%D8%B4%D9%87%E2%80%8C%DA%A9%D8%B4%DB%8C+%D8%B5%D9%86%D8%B9%D8%AA%DB%8C.pdf/9d60cd28-ac53-e865-e8e2-5699166a3b65",
          format: "pdf",
        },
      },
      {
        id: "welding-and-sheet-metal-workshop",
        title: {
          fa: "معرفی کارگاه جوشکاری و ورق‌کاری",
          en: "Welding and sheet-metal workshop: introduction",
        },
        file: {
          url: "https://hut.ac.ir/documents/79231/3167184/%D9%85%D8%B9%D8%B1%D9%81%DB%8C+%DA%A9%D8%A7%D8%B1%DA%AF%D8%A7%D9%87+%D8%AC%D9%88%D8%B4%DA%A9%D8%A7%D8%B1%DB%8C+%D9%88+%D9%88%D8%B1%D9%82%DA%A9%D8%A7%D8%B1%DB%8C+%28%D8%B9%D9%85%D9%88%D9%85%DB%8C%29.pdf/a11d82f2-be5c-4b70-2ed5-9105691140ca",
          format: "pdf",
        },
      },
      {
        id: "machine-tools-workshop-introduction",
        title: {
          fa: "معرفی کارگاه ماشین‌ابزار و ابزارسازی",
          en: "Machine tools workshop: introduction",
        },
        file: {
          url: "https://hut.ac.ir/documents/79231/3167184/%D9%85%D8%B9%D8%B1%D9%81%DB%8C+%DA%A9%D8%A7%D8%B1%DA%AF%D8%A7%D9%87+%D9%85%D8%A7%D8%B4%DB%8C%D9%86%E2%80%8C%D8%A7%D8%A8%D8%B2%D8%A7%D8%B1+%D9%88+%D8%A7%D8%A8%D8%B2%D8%A7%D8%B1%D8%B3%D8%A7%D8%B2%DB%8C.pdf/12724c51-7be8-09ca-7df6-21d31ca04917",
          format: "pdf",
        },
      },
      {
        id: "santam-machine-manuals-strength-of",
        title: {
          fa: "دستورکارهای دستگاه سنتام، آزمایشگاه مقاومت مصالح",
          en: "Santam machine manuals, strength of materials lab",
        },
        file: {
          url: "https://hut.ac.ir/documents/79231/3167049/%D8%AF%D8%B3%D8%AA%D9%88%D8%B1%DA%A9%D8%A7%D8%B1%D9%87%D8%A7%DB%8C+%D8%B3%D9%86%D8%AA%D8%A7%D9%85-%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87+%D9%85%D9%82%D8%A7%D9%88%D9%85%D8%AA+%D9%85%D8%B5%D8%A7%D9%84%D8%AD.rar/8334fafe-9baa-7139-26ae-7da1f74641fe",
          format: "rar",
        },
      },
      {
        id: "machine-dynamics-and-vibration-lab-2",
        title: {
          fa: "دستورکارهای آزمایشگاه دینامیک ماشین و ارتعاشات",
          en: "Machine dynamics and vibration lab manuals",
        },
        file: {
          url: "https://hut.ac.ir/documents/79231/3167049/%D8%AF%D8%B3%D8%AA%D9%88%D8%B1%DA%A9%D8%A7%D8%B1%D9%87%D8%A7%DB%8C+%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87+%D8%AF%DB%8C%D9%86%D8%A7%D9%85%DB%8C%DA%A9+%D9%85%D8%A7%D8%B4%DB%8C%D9%86+%D9%88+%D8%A7%D8%B1%D8%AA%D8%B9%D8%A7%D8%B4%D8%A7%D8%AA.rar/f7e78d86-a81e-b2e3-737b-0a3235bb11cd",
          format: "rar",
        },
      },
      {
        id: "strength-of-materials-lab-manual",
        title: {
          fa: "دستورکار آزمایشگاه مقاومت مصالح",
          en: "Strength of materials lab manual",
        },
        file: {
          url: "https://hut.ac.ir/documents/79231/3167049/%D8%AF%D8%B3%D8%AA%D9%88%D8%B1%DA%A9%D8%A7%D8%B1+%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87+%D9%85%D9%82%D8%A7%D9%88%D9%85%D8%AA+%D9%85%D8%B5%D8%A7%D9%84%D8%AD+%28%D8%AF%D8%A7%D9%86%D8%B4%DA%AF%D8%A7%D9%87+%D8%B5%D9%86%D8%B9%D8%AA%DB%8C+%D9%87%D9%85%D8%AF%D8%A7%D9%86%29.pdf/4759eb6c-ec77-e7df-925d-0f5e9ab9131f",
          format: "pdf",
        },
      },
    ],
  },
};
