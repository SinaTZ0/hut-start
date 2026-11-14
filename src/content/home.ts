import { z } from "zod";

import { count, link, rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Home =====*/
// The home page's own text (`/`): the hero's lines and each section's heading, the figures, the research units and the
// two help rows. What the sections list is someone else's: the news, notices, achievements, courses and incubator
// stories are the home feed's (`homeFeed.get`), the hero's slides `/admin/hero`'s, the semester's dates the
// calendar's, the systems the services catalogue's and the departments the registry's. The page's `<title>` and
// structured data are the site's name.

/** Each unit's and help row's icon, by name; the page holds the pictures. An admin changes the words, not the picture. */
export const HOME_ICONS = ["book-marked", "sprout", "factory", "flask-conical", "form", "talk"] as const;

/** A section's kicker, heading and lede, as `SectionHead` shows them. */
const sectionHead = () =>
  z.strictObject({
    kicker: text({ label: m.content_label_kicker, max: 60 }),
    title: text({ label: m.content_label_section_title, max: 80 }),
    lede: text({ label: m.content_label_section_lede, max: 300 }).nullable(),
  });

/** A link row with an icon: its title, what's there, and where it leads. */
const iconLink = () =>
  z.strictObject({
    id: z.string(),
    title: text({ label: m.content_label_link_title, max: 120 }),
    description: text({ label: m.content_label_link_text, max: 200 }).nullable(),
    href: link({ label: m.content_label_link, required: true }),
    icon: z.enum(HOME_ICONS),
  });

export const schema = z.strictObject({
  /** The lines under the university's name; the name itself is the site's. */
  hero: z.strictObject({
    slogan: text({ label: m.content_label_slogan, max: 120 }).nullable(),
    ledeFirst: text({ label: m.content_label_lede, max: 120 }),
    ledeSecond: text({ label: m.content_label_lede, max: 120 }).nullable(),
  }),
  news: sectionHead(),
  notices: z.strictObject({
    kicker: text({ label: m.content_label_kicker, max: 60 }),
    title: text({ label: m.content_label_section_title, max: 80 }),
  }),
  term: sectionHead(),
  /** The pine band: its heading's second line (the first is the university's name), the mission and the figures. */
  glance: z.strictObject({
    kicker: text({ label: m.content_label_kicker, max: 60 }),
    title: text({ label: m.content_label_section_title, max: 80 }),
    mission: text({ label: m.content_label_section_text, max: 600 }),
    stats: rows({
      label: m.content_label_figures,
      row: z.strictObject({
        id: z.string(),
        /** Shown as «۲٬۳۰۰+». */
        value: count({ label: m.content_label_figure, max: 10_000_000, message: m.edit_figure }),
        label: text({ label: m.content_label_figure_label, max: 60 }),
      }),
    }),
  }),
  achievements: sectionHead(),
  /** The research and technology units under the achievements. */
  units: z.strictObject({
    title: text({ label: m.content_label_section_title, max: 80 }),
    lede: text({ label: m.content_label_section_lede, max: 300 }).nullable(),
    items: rows({ label: m.content_label_links, row: iconLink() }),
  }),
  incubator: sectionHead(),
  courses: sectionHead(),
  /** The closing card for new students, and the two ways to reach the university beside it. */
  welcome: z.strictObject({
    kicker: text({ label: m.content_label_kicker, max: 60 }),
    title: text({ label: m.content_label_section_title, max: 80 }),
    lede: text({ label: m.content_label_section_lede, max: 300 }).nullable(),
    help: rows({ label: m.content_label_links, row: iconLink() }),
  }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  hero: {
    slogan: {
      fa: "شعار سال: سرمایه‌گذاری برای تولید",
      en: "Slogan of the year: Investment for Production",
    },
    ledeFirst: {
      fa: "جایی برای یادگیری، پژوهش و ساختن.",
      en: "A place to learn, research and build.",
    },
    ledeSecond: {
      fa: "از ایده‌های امروز، تا دنیای فردا.",
      en: "From today's ideas to tomorrow's world.",
    },
  },
  news: {
    kicker: {
      fa: "اخبار و اطلاع‌رسانی",
      en: "News and notices",
    },
    title: {
      fa: "تازه‌های دانشگاه",
      en: "University news",
    },
    lede: {
      fa: "روایت رویدادها، پژوهش‌ها و زندگی جامعه دانشگاهی",
      en: "Events, research and life across the university",
    },
  },
  notices: {
    kicker: {
      fa: "آنچه باید بدانید",
      en: "What you need to know",
    },
    title: {
      fa: "اطلاعیه‌ها",
      en: "Notices",
    },
  },
  term: {
    kicker: {
      fa: "مسیر نیم‌سال",
      en: "The semester",
    },
    title: {
      fa: "تقویم آموزشی دانشگاه",
      en: "Academic calendar",
    },
    lede: {
      fa: "زمان‌بندی انتخاب واحد، کلاس‌ها و امتحانات",
      en: "Dates for registration, classes and exams",
    },
  },
  glance: {
    kicker: {
      fa: "جامعه‌ای برای یادگیری و ساختن",
      en: "A community for learning and building",
    },
    title: {
      fa: "در یک نگاه",
      en: "at a glance",
    },
    mission: {
      fa: "دانشگاهی دولتی و مهندسی‌محور در دامنه الوند که در هشت گروه آموزشی، دانشجو تربیت می‌کند و با صنعت استان همکاری دارد.",
      en: "A public engineering university on the slopes of Mount Alvand, teaching in eight departments and working with the province's industry.",
    },
    stats: [
      {
        id: "students",
        value: 2300,
        label: {
          fa: "دانشجو",
          en: "students",
        },
      },
      {
        id: "masters",
        value: 400,
        label: {
          fa: "دانشجوی ارشد",
          en: "master's students",
        },
      },
      {
        id: "faculty",
        value: 115,
        label: {
          fa: "عضو هیئت علمی",
          en: "faculty members",
        },
      },
      {
        id: "papers",
        value: 2400,
        label: {
          fa: "مقاله علمی",
          en: "research papers",
        },
      },
      {
        id: "alumni",
        value: 2200,
        label: {
          fa: "دانش‌آموخته",
          en: "alumni",
        },
      },
      {
        id: "staff",
        value: 75,
        label: {
          fa: "کارمند",
          en: "staff",
        },
      },
    ],
  },
  achievements: {
    kicker: {
      fa: "ثمره تلاش جامعه دانشگاهی",
      en: "The work of our community",
    },
    title: {
      fa: "دستاوردها و افتخارات",
      en: "Achievements and honours",
    },
    lede: {
      fa: "از پیشرفت‌های علمی تا افتخارآفرینی دانشجویان؛ روایت تلاش‌هایی که به ثمر می‌رسند.",
      en: "From scientific advances to students' honours: work that bears fruit.",
    },
  },
  units: {
    title: {
      fa: "واحدهای پژوهش و فناوری",
      en: "Research and technology units",
    },
    lede: {
      fa: "پژوهش دانشگاه از این واحدها به صنعت و جامعه می‌رسد؛ از نشریه و آزمایشگاه تا شرکت‌های دانش‌بنیان.",
      en: "Through these units the university's research reaches industry and society: from the journal and the laboratory to knowledge-based companies.",
    },
    items: [
      {
        id: "journal",
        title: {
          fa: "نشریه انرژی پایدار و هوش مصنوعی",
          en: "Journal of Sustainable Energy and Artificial Intelligence",
        },
        description: {
          fa: "نشریه علمی‌پژوهشی دانشگاه",
          en: "The university's peer-reviewed journal",
        },
        href: "https://enai.hut.ac.ir/",
        icon: "book-marked",
      },
      {
        id: "incubator",
        title: {
          fa: "مرکز رشد، فناوری و کارآفرینی",
          en: "Technology and entrepreneurship incubator",
        },
        description: {
          fa: "حمایت از ایده‌ها و شرکت‌های دانش‌بنیان",
          en: "Support for ideas and knowledge-based companies",
        },
        href: "https://hut.ac.ir/web/roshd",
        icon: "sprout",
      },
      {
        id: "industry",
        title: {
          fa: "دفتر ارتباط با صنعت",
          en: "Industry liaison office",
        },
        description: {
          fa: "کارآموزی، بورس صنعت و طرح دستیار فناوری",
          en: "Internships, industry scholarships and the technology assistant program",
        },
        href: "/offices/industry",
        icon: "factory",
      },
      {
        id: "central-lab",
        title: {
          fa: "آزمایشگاه مرکزی",
          en: "Central laboratory",
        },
        description: {
          fa: "خدمات آزمایشگاهی برای پژوهشگران و صنعت",
          en: "Laboratory services for researchers and industry",
        },
        href: "/offices/central-lab",
        icon: "flask-conical",
      },
    ],
  },
  incubator: {
    kicker: {
      fa: "از ایده تا شرکت",
      en: "From idea to company",
    },
    title: {
      fa: "مرکز رشد، فناوری و کارآفرینی",
      en: "Technology and entrepreneurship incubator",
    },
    lede: {
      fa: "حمایت از ایده‌ها و شرکت‌های دانش‌بنیان؛ از نخستین جلسه مشاوره تا استقرار در مرکز.",
      en: "Support for ideas and knowledge-based companies, from the first advice session to a desk in the incubator.",
    },
  },
  courses: {
    kicker: {
      fa: "یادگیری ادامه دارد",
      en: "Learning goes on",
    },
    title: {
      fa: "مرکز آموزش‌های آزاد و مجازی",
      en: "Continuing and online education",
    },
    lede: {
      fa: "از کلاس درس تا محیط کار؛ دوره‌های مهارتی و تخصصی در همراهی دانشگاه و صنعت.",
      en: "From the classroom to the workplace: skills and specialist courses, run with industry.",
    },
  },
  welcome: {
    kicker: {
      fa: "شروع یک مسیر تازه",
      en: "The start of something new",
    },
    title: {
      fa: "به جمع ما خوش آمدید",
      en: "Welcome to the university",
    },
    lede: {
      fa: "هر آنچه برای آغاز مسیر دانشگاهی نیاز دارید؛ از آشنایی با گروه‌های آموزشی تا راهنمای ثبت‌نام.",
      en: "Everything you need to get started: from the departments to the registration guide.",
    },
    help: [
      {
        id: "voice",
        title: {
          fa: "صدای شما برای ما مهم است",
          en: "Your voice matters to us",
        },
        description: {
          fa: "ثبت شکایت، پیشنهاد یا انتقاد در نظام پیشنهادات دانشگاه",
          en: "Send a complaint, suggestion or criticism through the university's suggestion system",
        },
        href: "/feedback",
        icon: "form",
      },
      {
        id: "counseling",
        title: {
          fa: "همراه شما در مسیر دانشگاه",
          en: "With you through university",
        },
        description: {
          fa: "مرکز مشاوره و سبک زندگی: پرسش آنلاین از مشاوران دانشگاه",
          en: "Counseling and lifestyle center: Ask the university's advisors online",
        },
        href: "/consultation",
        icon: "talk",
      },
    ],
  },
};
