import { z } from "zod";

import { file, NAME_MAX_LENGTH, rows, text, textList } from "#/lib/content/field";
import { LAB_FILE_FORMATS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Biomedical Engineering Labs =====*/
// Its page (`/departments/bme/labs`): what the labs are with the lab experts beside that, each lab with what it's for
// and its equipment, the supervisors, and the labs' files. Its `<title>`, search description and name in menus are the
// registry's (`src/lib/pages.ts`). Its people are the department's (`department-bme.ts`, each member's `lab`); the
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
    fa: "آزمایشگاه‌های مهندسی پزشکی",
    en: "Biomedical Engineering labs",
  },
  lede: {
    fa: "آزمایشگاه‌ها و کارگاه‌های گروه مهندسی پزشکی: کاری که در هرکدام انجام می‌شود، تجهیزاتشان، و سرپرستان و کارشناسانی که پاسخگوی شما هستند.",
    en: "The Biomedical Engineering department's labs and workshops: what each is for, its equipment, and the supervisors and experts to ask.",
  },
  intro: {
    title: {
      fa: "معرفی",
      en: "About the labs",
    },
    text: {
      fa: "محصولات و تجهیزات پزشکی همواره تاثیر بسزایی در زندگی انسان داشته و دارد. تاکنون دستگاه‌هایی از جمله سامانه‌های تصویربرداری، سامانه‌های پرتوپزشکی، تجهیزات توانبخشی ، تجهیزات ثبت سیگنال، دندان پزشکی و جراحی، نرم افزارهای مرتبط با تشخیص و درمان و ... کمک بزرگی به پزشکی نموده و تجهیزات و ملزومات پزشکی نیز هم راستای علم پزشکی گسترش یافته است. لذا آشنایی دانشجویان این رشته با عملکرد بدن انسان، طراحی ، تعمیر و نگهداشت، کالیبراسیون تجهیزات پزشکی و همین طور آشنایی با علم روز دنیا در این حوزه بسیار حائز اهمیت است.",
      en: "Medical devices shape modern care. To learn how the body works and how medical equipment is designed, repaired, maintained and calibrated, the department has a physiology lab, a medical equipment workshop, a microprocessor lab, a project room and a research lab.",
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
        id: "microprocessors-lab",
        name: {
          fa: "آزمایشگاه میکرو پروسسور",
          en: "Microprocessors lab",
        },
        description: {
          fa: "در این آزمایشگاه دانشجویان با نحوه ی برنامه نویسی ، شبیه سازی و پیاده سازی مدارات مبتنی بر ریزپردازنده ها آشنا می شوند که این کار با تمرکز بر پروژه های مرتبط با حوزه ی بیوالکتریک انجام می گیرد.",
          en: "Students learn to program, simulate and build microprocessor-based circuits, through projects in bioelectrics.",
        },
        equipment: [],
      },
      {
        id: "physiology-lab",
        name: {
          fa: "آزمایشگاه فیزیولوژی",
          en: "Physiology lab",
        },
        description: {
          fa: "در این آزمایشگاه دانشجویان در عمل با فیزیولوژی بدن انسان و همچنین اندازه گیری مواردی مانند فشار خون، قند خون، اکسیژن خون و بررسی ضربان قلب و شمارش سلول های خون و اندازه گیری انواع پارامترهای خونی و .... آشنا می شوند.وهمین طور دانشجویان با تجهیزاتی نظیر الکتروکاردیوگراف، مانیتور علائم حیاتی و تجهیزات معاینه ی عمومی و... آشنا می شوند.",
          en: "Hands-on human physiology: measuring blood pressure, blood sugar and blood oxygen, checking the heart rate, counting blood cells and measuring other blood parameters. Students also work with equipment such as electrocardiographs, vital-signs monitors and general examination tools.",
        },
        equipment: [],
      },
      {
        id: "medical-equipment-workshop",
        name: {
          fa: "کارگاه تجهیزات پزشکی",
          en: "Medical equipment workshop",
        },
        description: {
          fa: "در این کارگاه آشنایی دانشجو با انواع تجهیزات وملزومات پزشکی ودندان پزشکی ، روش های کنترل کیفی، قوانین و استاندارد های این حوزه و ثبت سیگنالهای حیاتی مد نظر قرار می گیرد.",
          en: "The workshop introduces medical and dental equipment and supplies, quality-control methods, the field's regulations and standards, and recording vital signals.",
        },
        equipment: [],
      },
      {
        id: "project-room",
        name: {
          fa: "اتاق پروژه",
          en: "Project room",
        },
        description: null,
        equipment: [],
      },
      {
        id: "research-lab",
        name: {
          fa: "آزمایشگاه تحقیقاتی",
          en: "Research lab",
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
        id: "physiology-lab-manual",
        title: {
          fa: "دستور کار آزمایشگاه فیزیولوژی",
          en: "Physiology lab manual",
        },
        file: {
          url: "https://hut.ac.ir/documents/79238/2970725/%D8%AF%D8%B3%D8%AA%D9%88%D8%B1+%DA%A9%D8%A7%D8%B1+%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87+%D9%81%DB%8C%D8%B2%DB%8C%D9%88%D9%84%D9%88%DA%98%DB%8C.pdf/c794d53f-7b76-576a-cec1-a402350d66e5",
          format: "pdf",
        },
      },
    ],
  },
};
