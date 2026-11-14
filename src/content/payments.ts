import { z } from "zod";

import { link, rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Payments =====*/
// The university's payment gateways (`/payments`): each one is a payment ID for one kind of income, run by the office
// that collects it, grouped by who pays. The gateways stay on the old portal (and edu.hut.ac.ir) until the finance
// office moves them; this page only helps a person pick the right one. Its `<title>` and search description are the
// registry's (`src/lib/pages.ts`).

/** Each gateway's icon, by name; the page holds the pictures. Not editable: an admin changes the words, not the picture. */
export const PAYMENT_ICONS = [
  "bed-double",
  "library-big",
  "book-open",
  "dumbbell",
  "flask-conical",
  "file-search",
  "party-popper",
  "key-round",
  "sparkles",
  "recycle",
  "coins",
] as const;

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  groups: rows({
    label: m.content_label_sections,
    row: z.strictObject({
      id: z.string(),
      title: text({ label: m.content_label_section_title, max: 80 }),
      summary: text({ label: m.content_label_section_lede, max: 200 }),
      items: rows({
        label: m.content_label_links,
        row: z.strictObject({
          id: z.string(),
          title: text({ label: m.content_label_link_title, max: 120 }),
          description: text({ label: m.content_label_link_text, max: 200 }).nullable(),
          href: link({ label: m.content_label_link, required: true }),
          icon: z.enum(PAYMENT_ICONS),
          /** Extra search terms. Not shown, so not edited here. */
          keywords: z.array(z.string()),
        }),
      }),
    }),
  }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "پرداخت الکترونیکی",
    en: "Online payments",
  },
  lede: {
    fa: "هر پرداخت شناسه خودش را دارد. بخشی را که برایش پول واریز می‌کنید انتخاب کنید تا به درگاه پرداخت همان بخش بروید.",
    en: "Each payment has its own ID. Pick what you're paying for and you'll go to that office's payment gateway.",
  },
  groups: [
    {
      id: "students",
      title: {
        fa: "دانشجویان",
        en: "Students",
      },
      summary: {
        fa: "هزینه‌هایی که دانشجو می‌پردازد",
        en: "Fees students pay",
      },
      items: [
        {
          id: "dorm",
          title: {
            fa: "اقامت در خوابگاه",
            en: "Housing",
          },
          description: {
            fa: "هزینه اقامت دانشجویان در خوابگاه‌ها",
            en: "Student housing fees",
          },
          href: "https://hut.ac.ir/web/refahi/هزینه-اقامت-خوابگاه",
          icon: "bed-double",
          keywords: ["خوابگاه", "اسکان", "dorm"],
        },
        {
          id: "library",
          title: {
            fa: "کتابخانه",
            en: "Library",
          },
          description: {
            fa: "جریمه دیرکرد کتاب",
            en: "Late-return fines",
          },
          href: "https://hut.ac.ir/web/library/پرداخت-آنلاین",
          icon: "library-big",
          keywords: ["کتابخانه", "دیرکرد", "جریمه", "library"],
        },
        {
          id: "books",
          title: {
            fa: "خرید کتاب",
            en: "Book purchase",
          },
          description: {
            fa: "کتاب‌های انتشارات دانشگاه",
            en: "Books from the university press",
          },
          href: "https://www.hut.ac.ir/web/press/خرید-الکترونیکی-کتاب",
          icon: "book-open",
          keywords: ["انتشارات", "کتاب", "press"],
        },
        {
          id: "sports",
          title: {
            fa: "تربیت بدنی",
            en: "Physical education",
          },
          description: {
            fa: "سالن‌ها و کلاس‌های ورزشی",
            en: "Gyms and sports classes",
          },
          href: "https://hut.ac.ir/web/ws11/درگاه-پرداخت-واحد-تربیت-بدنی",
          icon: "dumbbell",
          keywords: ["ورزش", "سالن", "استخر", "sport"],
        },
        {
          id: "labs",
          title: {
            fa: "آزمایشگاه‌ها",
            en: "Laboratories",
          },
          description: {
            fa: "خدمات و آزمون‌های آزمایشگاهی",
            en: "Lab services and tests",
          },
          href: "https://hut.ac.ir/web/lab/درگاه-آزمایشگاه",
          icon: "flask-conical",
          keywords: ["آزمایشگاه", "آزمون", "lab"],
        },
      ],
    },
    {
      id: "others",
      title: {
        fa: "سازمان‌ها و دیگران",
        en: "Organisations and others",
      },
      summary: {
        fa: "قراردادها، اجاره و درآمدهای دیگر دانشگاه",
        en: "Contracts, rent and the university's other income",
      },
      items: [
        {
          id: "research",
          title: {
            fa: "طرح‌های پژوهشی",
            en: "Research projects",
          },
          description: {
            fa: "پرداخت قراردادهای پژوهشی",
            en: "Research contract payments",
          },
          href: "https://edu.hut.ac.ir/پرداخت-الکترونیکی",
          icon: "file-search",
          keywords: ["طرح", "پژوهش", "قرارداد", "research"],
        },
        {
          id: "events",
          title: {
            fa: "برگزاری مراسم",
            en: "Events",
          },
          description: {
            fa: "اجاره سالن و برگزاری مراسم",
            en: "Hall hire and events",
          },
          href: "https://hut.ac.ir/web/ws6/شناسه-برگزاری-مراسم",
          icon: "party-popper",
          keywords: ["مراسم", "سالن", "همایش"],
        },
        {
          id: "rent",
          title: {
            fa: "اجاره‌ها",
            en: "Rent",
          },
          description: {
            fa: "اجاره فضاها و غرفه‌ها",
            en: "Rented spaces and stalls",
          },
          href: "https://hut.ac.ir/web/student/پرداخت-الکترونیکی",
          icon: "key-round",
          keywords: ["اجاره", "غرفه", "rent"],
        },
        {
          id: "talent",
          title: {
            fa: "کانون شکوفایی",
            en: "Talent centre",
          },
          description: {
            fa: "دوره‌های کانون شکوفایی",
            en: "The talent centre's courses",
          },
          href: "https://www.hut.ac.ir/web/ws1/پرداخت-الکترونیکی",
          icon: "sparkles",
          keywords: ["کانون", "شکوفایی"],
        },
        {
          id: "surplus",
          title: {
            fa: "فروش اموال اسقاطی",
            en: "Surplus sales",
          },
          description: {
            fa: "خرید اموال اسقاطی دانشگاه",
            en: "Buying the university's surplus property",
          },
          href: "https://hut.ac.ir/web/سایت-خیرین/پرداخت-الکترونیکی",
          icon: "recycle",
          keywords: ["اسقاط", "اموال", "مزایده"],
        },
        {
          id: "other",
          title: {
            fa: "سایر درآمدها",
            en: "Other payments",
          },
          description: {
            fa: "پرداخت‌هایی که در این فهرست نیست",
            en: "Anything not listed here",
          },
          href: "https://hut.ac.ir/web/daf/پرداخت-الکترونیکی",
          icon: "coins",
          keywords: ["سایر", "درآمد", "واریز"],
        },
      ],
    },
  ],
};
