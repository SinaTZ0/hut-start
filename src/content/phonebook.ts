import { z } from "zod";

import { text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Phone Book =====*/
// The phone book (`/phonebook`): its heading. The numbers are the directory's own (`phonebook.list`, loaded by
// `seed pages phonebook`), and its groups and roles name parts of that directory. Its `<title>` and search description
// are the registry's (`src/lib/pages.ts`).

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "دفترچه تلفن",
    en: "Phone directory",
  },
  lede: {
    fa: "شماره داخلی هر نفر را با نام، سمت یا واحدش پیدا کنید. روی شماره بزنید تا مستقیم تماس بگیرید.",
    en: "Find anyone's extension by name, role or office. Tap a number to call it directly.",
  },
};
