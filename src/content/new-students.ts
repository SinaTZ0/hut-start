import { z } from "zod";

import { link, rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== New Students =====*/
// The page for the year's new students (`/new-students`): their first steps in about the order they take them (enrol,
// then a room, money and meals, then classes), then the notices addressed to them. The notices come from the home feed,
// not from here. The page's `<title>` and search description are the registry's (`src/lib/pages.ts`).

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  stepsTitle: text({ label: m.content_label_section_title, max: 80 }),
  /** The page numbers the steps in this order. */
  steps: rows({
    label: m.content_label_steps,
    row: z.strictObject({
      id: z.string(),
      title: text({ label: m.content_label_step_title, max: 80 }),
      description: text({ label: m.content_label_step_text, max: 200 }).nullable(),
      href: link({ label: m.content_label_link, required: true }),
    }),
  }),
  noticesTitle: text({ label: m.content_label_section_title, max: 80 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "نودانشجویان",
    en: "New students",
  },
  lede: {
    fa: "به دانشگاه صنعتی همدان خوش آمدید. ثبت‌نام، خوابگاه، وام و غذا، کلاس‌ها، و تازه‌ترین اطلاعیه‌های ورودی‌های جدید، همه در یک جا.",
    en: "Welcome to Hamedan University of Technology. Enrolment, housing, loans and meals, your classes, and the newest notices for new students, all in one place.",
  },
  stepsTitle: {
    fa: "نخستین گام‌ها",
    en: "First steps",
  },
  steps: [
    {
      id: "golestan",
      title: { fa: "ثبت‌نام در گلستان", en: "Enrol in Golestan" },
      description: {
        fa: "ثبت‌نام اولیه، انتخاب واحد و پرونده آموزشی",
        en: "First enrolment, course registration and your academic record",
      },
      href: "https://golestan.hut.ac.ir/",
    },
    {
      id: "enrolment",
      title: { fa: "پذیرش و تشکیل پرونده", en: "Admission and your record" },
      description: { fa: "مدارک ثبت‌نام و پرونده تحصیلی", en: "Enrolment documents and your student file" },
      href: "/offices/alumni-affairs",
    },
    {
      id: "dorms",
      title: { fa: "خوابگاه", en: "Housing" },
      description: {
        fa: "درخواست اتاق، نشانی خوابگاه‌ها و سرویس رفت‌وآمد",
        en: "Ask for a room, find the halls, take the shuttle",
      },
      href: "/offices/dorms",
    },
    {
      id: "welfare",
      title: { fa: "وام و خدمات رفاهی", en: "Loans and welfare" },
      description: { fa: "تشکیل پرونده صندوق رفاه، وام‌ها و بیمه", en: "Your welfare fund file, loans and insurance" },
      href: "/offices/welfare",
    },
    {
      id: "dining",
      title: { fa: "رزرو غذا", en: "Book meals" },
      description: {
        fa: "فعال‌سازی کارت و رزرو غذا در سامانه تغذیه",
        en: "Activate your card and book meals in the dining system",
      },
      href: "/offices/dining",
    },
    {
      id: "courseware",
      title: { fa: "درس‌افزار", en: "Courseware" },
      description: {
        fa: "با شماره دانشجویی و کد ملی وارد شوید",
        en: "Sign in with your student number and national ID",
      },
      href: "https://ec.hut.ac.ir/",
    },
    {
      id: "calendar",
      title: { fa: "تقویم آموزشی", en: "Academic calendar" },
      description: { fa: "آغاز کلاس‌ها، حذف و اضافه و امتحانات", en: "When classes start, add and drop, and exams" },
      href: "/calendar",
    },
    {
      id: "counselling",
      title: { fa: "مشاوره", en: "Counselling" },
      description: { fa: "مشاوره تحصیلی و روان‌شناختی، برخط", en: "Study and wellbeing counselling, online" },
      href: "/consultation",
    },
    {
      id: "contact",
      title: { fa: "نشانی و تماس", en: "Address and contact" },
      description: { fa: "نقشه دانشگاه و تلفن اداره‌ها", en: "The campus map and the offices' phone numbers" },
      href: "/contact",
    },
  ],
  noticesTitle: {
    fa: "اطلاعیه‌های نودانشجویان",
    en: "Notices for new students",
  },
};
