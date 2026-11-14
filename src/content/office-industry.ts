import { z } from "zod";

import {
  choice,
  email,
  HONORIFIC_OPTIONS,
  link,
  NAME_MAX_LENGTH,
  phone,
  photo,
  rows,
  text,
  textList,
} from "#/lib/content/field";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/lib/university/academic";
import { OFFICE_LINK_ICONS } from "#/lib/university/office-icons";
import { m } from "#/paraglide/messages";

/*===== Industry Liaison and Applied Research =====*/
// Its page (`/offices/industry`): how to reach it, its systems and links, what it is and does with its head beside
// that, its card lists, its notices, its files and its people. Its `<title>`, search description and name in menus are
// the registry's (`src/lib/pages.ts`).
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
  tools: z.strictObject({
    title: sectionTitle(),
    /** The systems a person signs in to, on the desk; each says what it's for. */
    systemsTitle: sectionTitle(),
    systems: rows({
      label: m.office_tools_systems,
      row: z.strictObject({
        id: z.string(),
        icon: z.enum(OFFICE_LINK_ICONS),
        title: text({ label: m.office_edit_label_link_title, max: NAME_MAX_LENGTH }),
        description: text({ label: m.office_edit_label_link_description, max: 500 }),
        href: link({ label: m.edit_label_link, required: true }),
      }),
    }),
    linksTitle: sectionTitle(),
    links: rows({
      label: m.office_tools_links,
      row: z.strictObject({
        id: z.string(),
        icon: z.enum(OFFICE_LINK_ICONS),
        title: text({ label: m.office_edit_label_link_title, max: NAME_MAX_LENGTH }),
        href: link({ label: m.edit_label_link, required: true }),
      }),
    }),
  }),
  about: z.strictObject({
    title: sectionTitle(),
    /** Paragraphs separated by a blank line. With none and no duties, the section shows only while editing. */
    intro: text({ label: m.department_edit_label_intro, max: 8000, multiline: true }).nullable(),
  }),
  /** Numbered under the intro, in the same section. */
  duties: z.strictObject({
    title: sectionTitle(),
    items: textList({ label: m.office_edit_label_duty, max: 1000, addLabel: m.office_edit_add_duty }),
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
  /** The archive's posts of the category the page names (`NOTICE_CATEGORY` in its slice). */
  notices: z.strictObject({ title: sectionTitle() }),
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
    fa: "گروه تحقیقات کاربردی و ارتباط با صنعت",
    en: "Industry Liaison and Applied Research",
  },
  lede: {
    fa: "پل دانشگاه با صنایع و سازمان‌ها: طرح‌های صنعتی، تفاهم‌نامه‌ها، کارآموزی و فرصت مطالعاتی در صنعت.",
    en: "The university's bridge to industry: industrial projects, agreements, internships and faculty sabbaticals in industry.",
  },
  contact: {
    phone: "08138411517",
    fax: "08138380520",
    email: "IRIE@hut.ac.ir",
    place: {
      fa: "ساختمان فرشچیان، طبقه پنجم",
      en: "Farshchian building, fifth floor",
    },
    hours: null,
  },
  tools: {
    title: {
      fa: "سامانه‌ها و پیوندها",
      en: "Systems and links",
    },
    systemsTitle: {
      fa: "سامانه‌ها",
      en: "Systems",
    },
    systems: [],
    linksTitle: {
      fa: "پیوندها",
      en: "Links",
    },
    links: [
      {
        id: "innovation-centre",
        icon: "website",
        title: {
          fa: "مرکز نوآوری",
          en: "Innovation centre",
        },
        href: "https://industry.hut.ac.ir/",
      },
      {
        id: "internships",
        icon: "guide",
        title: {
          fa: "کارآموزی",
          en: "Internships",
        },
        href: "https://industry.hut.ac.ir/",
      },
    ],
  },
  about: {
    title: {
      fa: "معرفی و وظایف",
      en: "About the office",
    },
    intro: {
      fa: "با همکاری مؤثر دانشگاه و صنعت، دانشگاه‌ها و پژوهشگران می‌توانند به حل مشکلات پژوهشی و صنعتی کشور کمک کنند. این واحد پل ارتباطی دانشگاه با سازمان‌ها، صنایع و معادن کشور در پژوهش و فناوری است.\n\nرسالت دیگر این واحد، تقویت روحیه کارآفرینی در دانشجویان، استادان و دانش‌آموختگان، افزایش دانش کسب‌وکار، و بهره‌گیری از توانمندی‌های جامعه دانشگاه برای ایجاد و توسعه کسب‌وکار، به‌ویژه کسب‌وکار دانش‌بنیان است.",
      en: "When the university and industry work together well, researchers can help solve the country's research and industrial problems. This office is the university's bridge to organisations, industry and mining in research and technology.\n\nIt also builds an entrepreneurial spirit in students, faculty and graduates, teaches business, and puts the university's skills to work in new businesses, above all knowledge-based ones.",
    },
  },
  duties: {
    title: {
      fa: "وظایف اداره",
      en: "What the office does",
    },
    items: [
      {
        fa: "برنامه‌ریزی برای توسعه پژوهش‌های کاربردی و فناوری متناسب با اولویت‌های تحقیقاتی کشور",
        en: "Planning applied research and technology to match the country's research priorities",
      },
      {
        fa: "نیازسنجی صنایع و سازمان‌های بیرون از دانشگاه",
        en: "Finding out what industry and outside organisations need",
      },
      {
        fa: "فرهنگ‌سازی و ایجاد بستر برای ارجاع پروژه‌های صنعتی به دانشگاه",
        en: "Making it usual and easy for industry to bring its projects to the university",
      },
      {
        fa: "افزایش تعامل اعضای هیئت علمی و دانشجویان با مراکز صنعتی",
        en: "Bringing faculty and students closer to industry",
      },
      {
        fa: "حمایت از ابتکارات و اختراعات و ارتباط با بنیاد ملی نخبگان، صندوق حمایت از پژوهشگران و نهادهای حامی",
        en: "Supporting inventions and linking them to the National Elites Foundation, the researchers' support fund and other backers",
      },
      {
        fa: "گسترش ارتباطات ملی و بین‌المللی دانشگاه با صنایع",
        en: "Widening the university's national and international ties with industry",
      },
      {
        fa: "شناسایی مراکز صنعتی و ارتباط مستمر با آن‌ها برای اعزام کارآموزان",
        en: "Finding industrial sites and keeping in touch with them to place interns",
      },
      {
        fa: "دعوت از مسئولان و متخصصان صنایع برای بازدید از دانشگاه، و هماهنگی بازدید دانشگاه از صنایع",
        en: "Inviting industry managers and experts to the university, and arranging visits the other way",
      },
      {
        fa: "انعقاد تفاهم‌نامه‌های همکاری علمی، پژوهشی و فناوری با صنایع و سازمان‌ها",
        en: "Signing research and technology agreements with industry and organisations",
      },
      {
        fa: "برگزاری کارگاه‌های آموزشی کارآفرینی برای دانشجویان و دانش‌آموختگان",
        en: "Running entrepreneurship workshops for students and graduates",
      },
      {
        fa: "حمایت از ایده‌ها و طرح‌های خلاقانه دانشجویان در کانون شکوفایی خلاقیت و نوآوری",
        en: "Backing students' new ideas in the creativity and innovation hub",
      },
    ],
  },
  head: {
    id: "mohammad-bagher-sobhani-matin",
    honorific: "doctor",
    name: {
      fa: "محمدباقر سبحانی متین",
      en: "Mohammad Bagher Sobhani Matin",
    },
    jobTitle: {
      fa: "رئیس گروه تحقیقات کاربردی و ارتباط با صنعت",
      en: "Head of industry liaison and applied research",
    },
    rank: "assistant",
    degree: null,
    phone: "08138411448",
    email: null,
    resumeUrl: "https://industry.hut.ac.ir/documents/79167/0/DrSobhani.pdf/c77275b1-27e0-c102-4dff-25fed68392c9",
    photo: null,
  },
  lists: [
    {
      id: "cooperation-agreements",
      title: {
        fa: "تفاهم‌نامه‌های همکاری",
        en: "Cooperation agreements",
      },
      items: [
        {
          id: "acecr-hamedan-branch",
          title: {
            fa: "جهاد دانشگاهی واحد استان همدان",
            en: "ACECR, Hamedan branch",
          },
          text: null,
          href: null,
        },
        {
          id: "hegmatan-cement",
          title: {
            fa: "شرکت سیمان هگمتان",
            en: "Hegmatan Cement",
          },
          text: null,
          href: null,
        },
        {
          id: "hamedan-telecommunication-company",
          title: {
            fa: "شرکت مخابرات استان همدان",
            en: "Hamedan Telecommunication Company",
          },
          text: null,
          href: null,
        },
        {
          id: "hamedan-science-and-technology",
          title: {
            fa: "پارک علم و فناوری همدان، طرح دستیار فناوری",
            en: "Hamedan Science and Technology Park: technology assistant scheme",
          },
          text: null,
          href: null,
        },
        {
          id: "hamedan-gas-company",
          title: {
            fa: "شرکت گاز استان همدان",
            en: "Hamedan Gas Company",
          },
          text: null,
          href: null,
        },
        {
          id: "hamedan-water-and-wastewater",
          title: {
            fa: "شرکت آب و فاضلاب استان همدان",
            en: "Hamedan Water and Wastewater Company",
          },
          text: null,
          href: null,
        },
        {
          id: "hamrahan-modir-eshraf",
          title: {
            fa: "شرکت همراهان مدیر اشراف",
            en: "Hamrahan Modir Eshraf",
          },
          text: null,
          href: null,
        },
        {
          id: "behyar-sanat-sepahan",
          title: {
            fa: "شرکت دانش‌بنیان بهیار صنعت سپاهان",
            en: "Behyar Sanat Sepahan",
          },
          text: null,
          href: null,
        },
        {
          id: "national-iranian-oil-products",
          title: {
            fa: "شرکت ملی پخش فراورده‌های نفتی منطقه همدان",
            en: "National Iranian Oil Products Distribution Company, Hamedan",
          },
          text: null,
          href: null,
        },
        {
          id: "hamadan-university-of-medical",
          title: {
            fa: "دانشگاه علوم پزشکی همدان",
            en: "Hamadan University of Medical Sciences",
          },
          text: null,
          href: null,
        },
        {
          id: "avicenna-technology-tower-design",
          title: {
            fa: "مجتمع (برج) فناوری ابن سینا: طراحی، ساخت، راه‌اندازی و مدیریت",
            en: "Avicenna Technology Tower: design, building, launch and management",
          },
          text: null,
          href: null,
        },
        {
          id: "shahid-mofatteh-power-plant",
          title: {
            fa: "نیروگاه برق شهید مفتح همدان",
            en: "Shahid Mofatteh Power Plant",
          },
          text: null,
          href: null,
        },
        {
          id: "hamedan-science-and-technology-2",
          title: {
            fa: "پارک علم و فناوری استان همدان",
            en: "Hamedan Science and Technology Park",
          },
          text: null,
          href: null,
        },
        {
          id: "national-elites-foundation-hamedan",
          title: {
            fa: "بنیاد ملی نخبگان استان همدان",
            en: "National Elites Foundation, Hamedan",
          },
          text: null,
          href: null,
        },
      ],
    },
  ],
  notices: {
    title: {
      fa: "اطلاعیه‌ها",
      en: "Notices",
    },
  },
  files: ["industry-forms"],
  people: {
    title: {
      fa: "کارشناسان",
      en: "Staff",
    },
    staff: [
      {
        id: "kazem-parsaeimanesh",
        honorific: null,
        name: {
          fa: "کاظم پارسایی‌منش",
          en: "Kazem Parsaeimanesh",
        },
        jobTitle: {
          fa: "کارشناس ارتباط با صنعت",
          en: "Industry liaison officer",
        },
        rank: null,
        degree: null,
        phone: "08138411522",
        email: null,
        resumeUrl: null,
        photo: null,
      },
    ],
  },
};
