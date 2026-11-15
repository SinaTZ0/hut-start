import { z } from "zod";

import { rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Track =====*/
// Where a visitor follows up a message by its tracking code (`/track`): the text around the lookup, its rail's steps
// and privacy note. The lookup itself, its errors and what it shows stay with the page (`src/routes/track/`). Its
// `<title>` and search description are the registry's (`src/lib/pages.ts`).

export const schema = z.strictObject({
  kicker: text({ label: m.content_label_kicker, max: 60 }),
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  /** The rail's steps: how following up works, in order. */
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
    fa: "پیگیری",
    en: "Follow up",
  },
  title: {
    fa: "پیگیری پیام و پرسش",
    en: "Follow up a message",
  },
  lede: {
    fa: "کد پیگیری‌ای را که پس از ارسال شکایت، پیشنهاد یا پرسش مشاوره گرفتید وارد کنید تا وضعیت آن و پاسخ دانشگاه را ببینید.",
    en: "Enter the tracking code you got after sending a complaint, a suggestion or a counselling question to see where it stands and the university's answer.",
  },
  steps: [
    {
      id: "code",
      title: {
        fa: "کد را وارد کنید",
        en: "Enter the code",
      },
      description: {
        fa: "کدی که با HUT- شروع می‌شود و پس از ارسال دیدید.",
        en: "The code starting with HUT- that you saw after sending.",
      },
    },
    {
      id: "state",
      title: {
        fa: "وضعیت را ببینید",
        en: "See where it stands",
      },
      description: {
        fa: "در انتظار بررسی، پاسخ داده‌شده یا بسته‌شده.",
        en: "Waiting for review, answered or closed.",
      },
    },
    {
      id: "answer",
      title: {
        fa: "پاسخ را بخوانید",
        en: "Read the answer",
      },
      description: {
        fa: "پاسخ دانشگاه همین‌جا، زیر وضعیت، نشان داده می‌شود.",
        en: "The university's answer shows here, under the status.",
      },
    },
  ],
  privacy: {
    fa: "اینجا فقط وضعیت و پاسخ نشان داده می‌شود؛ متن پیام و اطلاعات تماس شما نه.",
    en: "Only the status and the answer show here, never your message or your contact details.",
  },
};
