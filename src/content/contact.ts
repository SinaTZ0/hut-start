import { z } from "zod";

import { link, rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Contact =====*/
// How to reach the university (`/contact`): its heading, where to write by subject, and the offices section's title.
// The university's own address and numbers are the ones the footer shows too (`site_*` messages, `CONTACT`), and each
// office's name and numbers come from the registry and that office's document. Its `<title>` and search description are
// the registry's (`src/lib/pages.ts`).

/** Each row's icon, by name; the page holds the pictures. Not editable: an admin changes the words, not the picture. */
export const CONTACT_WRITE_ICONS = ["feedback", "counseling", "phonebook", "ministry"] as const;

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  writeTitle: text({ label: m.content_label_section_title, max: 80 }),
  /** Where to write, by what the message is about. */
  write: rows({
    label: m.content_label_links,
    row: z.strictObject({
      id: z.string(),
      title: text({ label: m.content_label_link_title, max: 120 }),
      description: text({ label: m.content_label_link_text, max: 200 }).nullable(),
      href: link({ label: m.content_label_link, required: true }),
      icon: z.enum(CONTACT_WRITE_ICONS),
    }),
  }),
  officesTitle: text({ label: m.content_label_section_title, max: 80 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "تماس با ما",
    en: "Contact us",
  },
  lede: {
    fa: "نشانی و شماره‌های دانشگاه، و راه پیام دادن به هر بخش آن. برای پاسخ زودتر، پیامتان را مستقیم به دفتر مربوط بفرستید.",
    en: "The university's address and numbers, and how to reach each part of it. For a faster answer, write straight to the office your question is for.",
  },
  writeTitle: {
    fa: "پیام به دانشگاه",
    en: "Write to the university",
  },
  write: [
    {
      id: "feedback",
      title: {
        fa: "نظام پیشنهادات",
        en: "Suggestions",
      },
      description: {
        fa: "پیشنهاد، انتقاد یا شکایت درباره هر بخش دانشگاه",
        en: "Suggestions, criticism or complaints about any part of the university",
      },
      href: "/feedback",
      icon: "feedback",
    },
    {
      id: "consultation",
      title: {
        fa: "مرکز مشاوره",
        en: "Counseling center",
      },
      description: {
        fa: "درخواست نوبت مشاوره برای دانشجویان",
        en: "Ask for a counselling session (students)",
      },
      href: "/consultation",
      icon: "counseling",
    },
    {
      id: "phonebook",
      title: {
        fa: "دفترچه تلفن",
        en: "Phone directory",
      },
      description: {
        fa: "شماره داخلی کارکنان و استادان",
        en: "Extensions for staff and faculty",
      },
      href: "/phonebook",
      icon: "phonebook",
    },
    {
      id: "ministry",
      title: {
        fa: "بازرسی و پاسخگویی به شکایات وزارت علوم",
        en: "Ministry of Science inspection and complaints",
      },
      description: {
        fa: "شکایت از دانشگاه به وزارت علوم",
        en: "Complaints about the university to the Ministry of Science",
      },
      href: "https://erp.msrt.ir/Dashboard",
      icon: "ministry",
    },
  ],
  officesTitle: {
    fa: "دفترها و ادارات",
    en: "Offices",
  },
};
