import { z } from "zod";

import { rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Consultation =====*/
// The counselling form (`/consultation`): the text around the form, its rail's steps and privacy note. The form's own
// fields, choices, errors and receipt stay with the form (`src/routes/consultation/`), which checks what's sent. Its
// `<title>` and search description are the registry's (`src/lib/pages.ts`).

export const schema = z.strictObject({
  kicker: text({ label: m.content_label_kicker, max: 60 }),
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  /** The rail's steps: what happens after sending, in order. */
  steps: rows({
    label: m.content_label_steps,
    row: z.strictObject({
      id: z.string(),
      title: text({ label: m.content_label_step_title, max: 80 }),
      description: text({ label: m.content_label_step_text, max: 200 }),
    }),
  }),
  privacy: text({ label: m.content_label_privacy, max: 300 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  kicker: {
    fa: "همراه شما",
    en: "With you",
  },
  title: {
    fa: "مشاوره آنلاین",
    en: "Online consultation",
  },
  lede: {
    fa: "پرسش خود را بفرستید تا به واحد یا مشاور مناسب دانشگاه برسد و پاسخ داده شود.",
    en: "Send your question and it will go to the right university office or advisor for an answer.",
  },
  steps: [
    {
      id: "details",
      title: {
        fa: "مشخصات را وارد کنید",
        en: "Enter your details",
      },
      description: {
        fa: "اطلاعات تحصیلی کمک می‌کند پرسش به فرد یا واحد مناسب برسد.",
        en: "Your academic details help route the question to the right person or office.",
      },
    },
    {
      id: "send",
      title: {
        fa: "پرسش را بفرستید",
        en: "Send your question",
      },
      description: {
        fa: "پرسش شما در سامانه دانشگاه ثبت می‌شود تا بررسی شود.",
        en: "Your question is recorded in the university's system for review.",
      },
    },
    {
      id: "code",
      title: {
        fa: "کد پیگیری را نگه دارید",
        en: "Keep the tracking code",
      },
      description: {
        fa: "پس از ارسال، کد پیگیری یکتایی می‌بینید. آن را کپی کنید تا بعداً با آن پیگیری کنید.",
        en: "Once it's sent, you'll see a unique tracking code. Copy it to follow up later.",
      },
    },
  ],
  privacy: {
    fa: "اطلاعات شما فقط برای بررسی و پاسخ به پرسشتان به کار می‌رود.",
    en: "Your information is used only to review and answer your question.",
  },
};
