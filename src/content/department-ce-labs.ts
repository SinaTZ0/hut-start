import { z } from "zod";

import { file, NAME_MAX_LENGTH, rows, text, textList } from "#/lib/content/field";
import { LAB_FILE_FORMATS } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";

/*===== Computer Engineering Labs =====*/
// Its page (`/departments/ce/labs`): what the labs are with the lab experts beside that, each lab with what it's for
// and its equipment, the supervisors, and the labs' files. Its `<title>`, search description and name in menus are the
// registry's (`src/lib/pages.ts`). Its people are the department's (`department-ce.ts`, each member's `lab`); the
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
    fa: "آزمایشگاه‌های مهندسی کامپیوتر",
    en: "Computer Engineering labs",
  },
  lede: {
    fa: "آزمایشگاه‌ها و کارگاه‌های گروه مهندسی کامپیوتر: کاری که در هرکدام انجام می‌شود، تجهیزاتشان، و سرپرستان و کارشناسانی که پاسخگوی شما هستند.",
    en: "The Computer Engineering department's labs and workshops: what each is for, its equipment, and the supervisors and experts to ask.",
  },
  intro: {
    title: {
      fa: "معرفی",
      en: "About the labs",
    },
    text: {
      fa: "گروه مهندسی فناوری اطلاعات یکی از جدیدترین و به‌روزترین بخش‌های دانشگاه صنعتی همدان می‌باشد. این بخش با توجه به نفوذ روز‌افزون فناوری اطلاعات در همه ابعاد زندگی بشر و احساس نیاز مبرم کشور به فارغ‌التحصیلان آن، با هدف آموزش و تعلیم دانشجویان و انجام تحقیقات گسترده و روزآمد در حوزه پر‌ رونق و پویای فناوری اطلاعات و ارتباطات فعالیت می‌نماید. گروه مهندسی نرم‌افزار دانشگاه صنعتی همدان جزء گروه‌های پیشتاز دانشگاه بوده و با تمرکز بر حوزه‌های مرتبط با مهندسی نرم‌افزار و تعامل با گروه‌هایی نظیر مهندسی فناوری اطلاعات و هوش ماشین و رباتیک، زمینه‌های متعدد همکاری میان‌گروهی را فراهم نموده است.",
      en: "The computer engineering labs serve teaching and research across computer engineering, IT and software: networks, databases, operating systems, logic circuits and architecture, and microprocessors.",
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
        id: "computer-networks-lab",
        name: {
          fa: "آزمایشگاه شبکه های کامپیوتری",
          en: "Computer networks lab",
        },
        description: {
          fa: "تاریخ بشر پر از رویدادهای بزرگ است و هر قرن از زندگی بشر، با یک فناوری شاخص شناخته می‌شود. برای مثال، قرن هجدهم عصر سیستم‌های بزرگ مکانیکی و انقلاب صنعتی بود، قرن نوزدهم عصر بخار نامیده شد، و قرن بیستم که برای ما قرن آشناتری است، عصر جمع‌آوری، پردازش و توزیع اطلاعات بود و تلفن، رادیو، تلویزیون، کامپیوتر و ماهواره‌های مخابراتی همه از اختراعات این قرن بودند که تحول بسیاری را در زندگی بشر ایجاد کرده است.",
          en: "Each century is known for a defining technology: the eighteenth for large mechanical systems and the industrial revolution, the nineteenth for steam, and the twentieth for gathering, processing and distributing information, with the telephone, radio, television, the computer and communication satellites. This lab covers computer networks, the technology that grew out of that last one.",
        },
        equipment: [
          {
            fa: "آشنایی با انواع شبکه‌ها",
            en: "Types of networks",
          },
          {
            fa: "آشنایی با مفهوم IP Address",
            en: "IP addresses",
          },
          {
            fa: "بررسی توپولوژی‌های مختلف شبکه و ساختار آن",
            en: "Network topologies and their structure",
          },
          {
            fa: "بررسی سیستم عامل شبکه",
            en: "Network operating systems",
          },
          {
            fa: "بررسی تجهیزات شبکه",
            en: "Network equipment",
          },
          {
            fa: "راه‌اندازی شبکه Workgroup و نحوه به اشتراک گذاشتن داده‌ها",
            en: "Setting up a workgroup network and sharing data",
          },
          {
            fa: "امنیت فایل‌ها و داده‌ها در شبکه",
            en: "File and data security on a network",
          },
          {
            fa: "آشنایی با سرورها و کلاینت‌ها",
            en: "Servers and clients",
          },
          {
            fa: "آشنایی با شبکه داخلی (Intranet)، شبکه خارجی (Extranet) و شبکه اینترنت (Internet)",
            en: "Intranets, extranets and the internet",
          },
          {
            fa: "آشنایی با تکرارگر (Repeater)، هاب (Hub)، پل (Bridge)، راهگزین (Switch) و مسیریاب (Router)",
            en: "Repeaters, hubs, bridges, switches and routers",
          },
        ],
      },
      {
        id: "databases-lab",
        name: {
          fa: "آزمایشگاه پایگاه داده ها",
          en: "Databases lab",
        },
        description: {
          fa: "نیاز به تحقیق در مورد علوم و فناوری‌های پیشرفته مرتبط با پایگاه داده از اهداف اصلی این آزمایشگاه می‌باشد. اهمیت فناوری‌های پیشرفته پایگاه داده در سیستم‌های اطلاعاتی بر کسی پوشیده نیست و روز به روز نیز بیشتر نمایان می‌شود. پایگاه داده سالهاست که مورد توجه محققین زیادی در سراسر دنیا می‌باشد و تحقیقات زیادی در این شاخه از مهندسی صورت گرفته است.",
          en: "The lab researches advanced database science and technology. Advanced database technology matters more every year to information systems, and it has drawn researchers around the world for decades.",
        },
        equipment: [
          {
            fa: "پژوهش و تحقیق در مورد فناوری‌های روز دنیا",
            en: "Research on current technologies",
          },
          {
            fa: "جهت‌دهی آموزش دانشجویان در زمینه‌های جدید فناوری پایگاه داده‌ها",
            en: "Guiding students into new areas of database technology",
          },
          {
            fa: "بیوانفورماتیک و شبکه های اجتماعی",
            en: "Bioinformatics and social networks",
          },
          {
            fa: "پردازش موازی و سیستم‌های توزیع یافته",
            en: "Parallel processing and distributed systems",
          },
          {
            fa: "داده کاوی و انباره‌های داده",
            en: "Data mining and data warehouses",
          },
          {
            fa: "بازیابی هوشمند اطلاعات",
            en: "Intelligent information retrieval",
          },
          {
            fa: "مدیریت پایگاه‌های داده (Object Rel ,Object Oriented , XML و Relational)",
            en: "Database management (object-relational, object-oriented, XML and relational)",
          },
          {
            fa: "بهینه‌سازی سیستم‌هاِی اطلاعاتی (GIS, MIS, ERP)",
            en: "Optimizing information systems (GIS, MIS, ERP)",
          },
          {
            fa: "روش‌های هوشمند ارتقاء معماری داده و ارتقاء معماری نرم‌افزار",
            en: "Intelligent methods for improving data and software architecture",
          },
          {
            fa: "سیستم‌های خبره و چندعاملی",
            en: "Expert and multi-agent systems",
          },
        ],
      },
      {
        id: "operating-systems-lab",
        name: {
          fa: "آزمایشگاه سیستم عامل",
          en: "Operating systems lab",
        },
        description: {
          fa: "سیستم عامل نرم‌افزاری سیستمی است که اجرای برنامه‌های کاربردی را کنترل کرده و به عنوان واسط بین نرم‌افزار و سخت‌افزار کامپیوتر عمل می‌نماید. وظیفه سیستم عامل استفاده و کنترل سخت‌افزار کامپیوتر و ایجاد یک محیط نرم‌افزاری قدرتمند و در عین حال ساده، برای انجام کارهای کاربر است. در آزمایشگاه سیستم عامل بسیاری از مفاهیم عملی سیستم عامل، همراه با کد‌نویسی آموزش داده می‌شود.",
          en: "An operating system is the system software that controls how applications run and sits between software and the computer's hardware, giving the user a powerful yet simple environment. The lab teaches many of its practical concepts, with coding.",
        },
        equipment: [
          {
            fa: "استفاده بهینه‌تر از منابع و جلوگیری از به هدر رفتن آن‌ها",
            en: "Using resources efficiently and without waste",
          },
          {
            fa: "تخصیص و آزادسازی منابع",
            en: "Allocating and releasing resources",
          },
          {
            fa: "اداره صف‌ها و زمان‌بندی استفاده از منابع",
            en: "Managing queues and scheduling resource use",
          },
          {
            fa: "حسابداری میزان استفاده از منابع",
            en: "Accounting for resource use",
          },
          {
            fa: "ایجاد امنیت",
            en: "Security",
          },
          {
            fa: "ایجاد، حذف و اداره فرایندها",
            en: "Creating, removing and managing processes",
          },
          {
            fa: "ایجاد مکانیسم‌های ارتباط بین فرایندها و همگام‌سازی آن‌ها",
            en: "Inter-process communication and synchronization",
          },
          {
            fa: "مدیریت فایل‌ها و پوشه‌ها",
            en: "Managing files and folders",
          },
          {
            fa: "مدیریت حافظه‌های اصلی و جانبی",
            en: "Managing main and secondary memory",
          },
          {
            fa: "برقراری امکان دسترسی چندتایی و اجرای هم‌روند فرایندها",
            en: "Multiple access and concurrent processes",
          },
          {
            fa: "به اشتراک‌گذاری منابع",
            en: "Sharing resources",
          },
          {
            fa: "تعیین راهکارهایی برای اداره بن‌بست",
            en: "Handling deadlock",
          },
          {
            fa: "جلوگیری از وضعیت رقابتی و تداخل یا در هم قفل شدن فرایندها",
            en: "Preventing race conditions and processes locking each other",
          },
        ],
      },
      {
        id: "logic-circuits-and",
        name: {
          fa: "آزمایشگاه مدارمنطقی و معماری",
          en: "Logic circuits and computer architecture lab",
        },
        description: {
          fa: 'دنیای امروز به سرعت به سمت "دیجیتال شدن" حرکت می‌کند. در دنیای آنالوگ با مقدارهای پیوسته‌ای روبه‌رو می‌شویم اما در دنیای دیجیتال فقط دو مقدار صفر و یک وجود دارد. سیستم‌های دیجیتال و آنالوگ در کنار یکدیگر یک سیستم بزرگ‌تر را ساخته و امکان انجام کارهای گسترده‌ای را به ما می‌دهد.',
          en: "The world is fast going digital. Analog systems deal with continuous values, digital ones with only zero and one; together they make larger systems that can do a great deal.",
        },
        equipment: [],
      },
      {
        id: "microprocessors-lab",
        name: {
          fa: "آزمایشگاه ریزپردازنده",
          en: "Microprocessors lab",
        },
        description: {
          fa: "میکروپروسسور یا ریز‌پردازنده، یک پردازنده همه کاره قابل برنامه‌ریزی است که داده‌های دیجیتال را از ورودی خوانده و بر اساس دستورالعمل‌هایی که در حافظه دارد، داده‌ها را پردازش کرده و نتایج را در خروجی به صورت دیجیتال ارائه می‌دهد. ریزپردازنده‌ها در منطق باینری کار کرده و اطلاعات را بر اساس این منطق دریافت و پردازش می‌نمایند.",
          en: "A microprocessor is a general-purpose programmable processor: it reads digital input, processes it by the instructions in its memory and gives digital output, all in binary logic.",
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
