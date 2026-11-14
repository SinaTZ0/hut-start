import { z } from "zod";

import { file, NAME_MAX_LENGTH, rows, text, textList } from "#/lib/content/field";
import { LAB_FILE_FORMATS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Mining Engineering Labs =====*/
// Its page (`/departments/mining/labs`): what the labs are with the lab experts beside that, each lab with what it's for
// and its equipment, the supervisors, and the labs' files. Its `<title>`, search description and name in menus are the
// registry's (`src/lib/pages.ts`). Its people are the department's (`department-mining.ts`, each member's `lab`); the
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
    fa: "آزمایشگاه‌های مهندسی معدن",
    en: "Mining Engineering labs",
  },
  lede: {
    fa: "آزمایشگاه‌ها و کارگاه‌های گروه مهندسی معدن: کاری که در هرکدام انجام می‌شود، تجهیزاتشان، و سرپرستان و کارشناسانی که پاسخگوی شما هستند.",
    en: "The Mining Engineering department's labs and workshops: what each is for, its equipment, and the supervisors and experts to ask.",
  },
  intro: {
    title: {
      fa: "معرفی",
      en: "About the labs",
    },
    text: {
      fa: "استان همدان دارای ظرفیت بالای اجرایی و تحقیقاتی در صنایع مختلف است و با توجه به روند توسعه صنعتی این استان، نیاز روزافزون به جذب نیروی کارآمد بیش از پیش احساس میشود. آموزشهای ارائه شده به فراگیران کارشناسی معدن موجب میگردد تا فارغ التحصیلان این رشته از دانش و مهارت مناسبی برای پاسخگویی به نیازهای بخشهای مختلف صنعتی برخوردار باشند. در حال حاضر كمبود نيروي انساني متخصص کارامد در این حوزه در استان همدان و منطقه غرب کشور به گونهای است که در صورت عدم توسعه متناسب رشته‌های فنی و مهندسی، نیاز صنایع این استان به نحو مطلوبی مرتفع نخواهد شد. نظر به رسالتی که دانشگاه صنعتی همدان در پیشبرد اهداف توسعه‌ای استان دارد و با توجه به بهره‌مندي از كادر هيئت علمي متخصص و تجهيرات آزمايشگاهي و پژوهشي مناسب، شایسته است این دانشگاه نسبت به تربیت نیروهای متخصص در رشته مهندسی معدن اقدام نماید.",
      en: "Hamedan province has a large mining and industrial base. The mining labs give students the hands-on skills the region's industries need, from rock mechanics and mineral processing to mineralogy, geophysics and surveying.",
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
        id: "rock-mechanics-lab",
        name: {
          fa: "آزمایشگاه مکانیک سنگ",
          en: "Rock mechanics lab",
        },
        description: null,
        equipment: [
          {
            fa: "دستگاه برش مقاطع سنگ و بتن",
            en: "Rock and concrete section saw",
          },
          {
            fa: "دستگاه بار نقطه ایی دیجیتالی",
            en: "Digital point load tester",
          },
          {
            fa: "دستگاه تک محوری سنگ با جک فشاری",
            en: "Uniaxial rock tester with hydraulic jack",
          },
          {
            fa: "دستگاه سه محوری سنگ با جک فشاری",
            en: "Triaxial rock tester with hydraulic jack",
          },
          {
            fa: "دستگاه لس آنجلس با کنترل دور اتوماتیک",
            en: "Los Angeles abrasion machine with automatic speed control",
          },
          {
            fa: "مغزه گیر سنگ",
            en: "Rock core drill",
          },
          {
            fa: "دستگاه تست دوام سنگ",
            en: "Slake durability tester",
          },
          {
            fa: "دستگاه کشش غیر مستقیم برزیلی",
            en: "Brazilian indirect tensile tester",
          },
          {
            fa: "دستگاه برش مستقیم سطوح ضعیف سنگ",
            en: "Direct shear tester for rock discontinuities",
          },
          {
            fa: "دستگاه برش و تسطیح مغزه سنگ",
            en: "Core cutting and lapping machine",
          },
          {
            fa: "میز و سطل ارشمیدس به همراه ترازوی دیجیتال",
            en: "Archimedes table and bucket with digital balance",
          },
          {
            fa: "چکش اشمیت",
            en: "Schmidt hammer",
          },
          {
            fa: "نیمرخ سنج شانه ایی بارتون",
            en: "Barton comb profilometer",
          },
          {
            fa: "دستگاه آزمایش انحراف",
            en: "Deflection tester",
          },
        ],
      },
      {
        id: "mineral-processing-lab",
        name: {
          fa: "آزمایشگاه فراوری مواد معدنی",
          en: "Mineral processing lab",
        },
        description: null,
        equipment: [
          {
            fa: "دستگاه فیلتر پرس 11 لیتری",
            en: "11-litre filter press",
          },
          {
            fa: "دستگاه فلوتاسیون آزمایشگاهی",
            en: "Laboratory flotation cell",
          },
          {
            fa: "مخلوط کن دو دور اتوماتیک",
            en: "Two-speed automatic mixer",
          },
          {
            fa: "سنگ شکن مخروطی",
            en: "Cone crusher",
          },
          {
            fa: "آسیای گلوله ایی خمره ایی",
            en: "Jar ball mill",
          },
          {
            fa: "دستگاه جیگ دنور",
            en: "Denver jig",
          },
          {
            fa: "انواع ریفل آزمایشگاهی",
            en: "Laboratory riffle splitters",
          },
          {
            fa: "شیکر برقی",
            en: "Electric sieve shaker",
          },
          {
            fa: "سری الک 15 عددی",
            en: "Set of 15 sieves",
          },
          {
            fa: "آون آزمایشگاهی دیجیتال 100 لیتری فن دار",
            en: "100-litre digital fan oven",
          },
        ],
      },
      {
        id: "petrology-and-mineralogy",
        name: {
          fa: "آزمایشگاههای سنگ شناسی و کانی شناسی توصیفی و کانی شناسی نوری",
          en: "Petrology and mineralogy lab",
        },
        description: null,
        equipment: [
          {
            fa: "دستگاه پولیشر اتوماتیک",
            en: "Automatic polisher",
          },
          {
            fa: "ست مانت سرد",
            en: "Cold mounting set",
          },
          {
            fa: "قلم سختی",
            en: "Hardness pens",
          },
          {
            fa: "مجموعه اسلاید های آموزشی کانی شناسی",
            en: "Mineralogy teaching slides",
          },
          {
            fa: "نمونه ی آموزشی و آزمایشگاهی کانی شناسی",
            en: "Mineralogy teaching and lab samples",
          },
          {
            fa: "میکروسکوپ پلاریزان دوچشمی",
            en: "Binocular polarizing microscope",
          },
          {
            fa: "مجموعه ی بلورشناسی",
            en: "Crystallography set",
          },
          {
            fa: "مجموعه ی آموزشی کانی های سیلیکاته و غیرسیلیکاته",
            en: "Teaching set of silicate and non-silicate minerals",
          },
          {
            fa: "مجموعه ی اختصاصی سنگ رسوبی و آذرین و دگرگون",
            en: "Sedimentary, igneous and metamorphic rock collection",
          },
          {
            fa: "مجموعه ی جدول سختی موهس",
            en: "Mohs hardness set",
          },
          {
            fa: "مجموعه ی عمومی و اختصاصی مقاطع نازک سنگ آذرین",
            en: "Thin sections of igneous rocks, general and special",
          },
        ],
      },
      {
        id: "geophysics-lab",
        name: {
          fa: "آزمایشگاه ژئوفیزیک",
          en: "Geophysics lab",
        },
        description: null,
        equipment: [
          {
            fa: "دستگاه ژئوالکتریک سس 1000",
            en: "SAS 1000 geoelectric meter",
          },
          {
            fa: "دستگاه لرزه سنج v9000",
            en: "V9000 seismograph",
          },
        ],
      },
      {
        id: "cartography-surveying-and",
        name: {
          fa: "آزمایشگاههای کارتوگرافی و نقشه برداری و طراحی معادن",
          en: "Cartography, surveying and mine design lab",
        },
        description: null,
        equipment: [
          {
            fa: "استریوسکوپ رومیزی آینه دار",
            en: "Tabletop mirror stereoscope",
          },
          {
            fa: "جی پی اس دستی گارمین",
            en: "Garmin handheld GPS",
          },
          {
            fa: "کمپاس برانتون",
            en: "Brunton compass",
          },
          {
            fa: "دوربین تئودولیت دیجیتال",
            en: "Digital theodolite",
          },
          {
            fa: "ترازیاب سوکیا",
            en: "Sokkia level",
          },
          {
            fa: "متر لیزری لایکا",
            en: "Leica laser distance meter",
          },
          {
            fa: "ژالون تلسکوپی",
            en: "Telescopic ranging pole",
          },
          {
            fa: "شاخص کشویی آلومینیومی 5 متری",
            en: "5-metre aluminium sliding staff",
          },
        ],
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
