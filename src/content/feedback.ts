import { z } from "zod";

import { rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Feedback =====*/
// The suggestions and complaints form (`/feedback`): the text around the form, its rail's steps and privacy note. The
// form's own fields, choices, errors and receipt stay with the form (`src/routes/feedback/`), which checks what's sent.
// Its `<title>` and search description are the registry's (`src/lib/pages.ts`).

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
    fa: "صدای شما",
    en: "Your voice",
  },
  title: {
    fa: "ثبت شکایات و پیشنهادات",
    en: "Complaints and feedback",
  },
  lede: {
    fa: "شکایت، پیشنهاد یا انتقاد خود را برای واحد یا مسئول مرتبط بفرستید. پیام شما ثبت می‌شود تا بررسی و پیگیری شود.",
    en: "Send a complaint, suggestion or criticism to the right office or official. Your message is recorded so it can be reviewed and followed up.",
  },
  steps: [
    {
      id: "fill",
      title: {
        fa: "فرم را پر کنید",
        en: "Fill in the form",
      },
      description: {
        fa: "نوع پیام و واحد مرتبط را انتخاب کنید و موضوع را روشن بنویسید.",
        en: "Choose the message type and the related office, and describe the issue clearly.",
      },
    },
    {
      id: "send",
      title: {
        fa: "پیام را بفرستید",
        en: "Send it",
      },
      description: {
        fa: "پیام شما در سامانه دانشگاه ثبت می‌شود تا بررسی شود.",
        en: "Your message is recorded in the university's system for review.",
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
    fa: "اطلاعات شما فقط برای بررسی و پیگیری درخواستتان به کار می‌رود.",
    en: "Your information is used only to review and follow up on your request.",
  },
};
