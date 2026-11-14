import { z } from "zod";

import { rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Publications =====*/
// The university's publications (`/publications`) as its news archive knows them (posts about their issues,
// 2021–2025). The old «پایگاه نشریات دانشجویی» page was empty, so the list was gathered from those posts. The newest
// posts under them come from the home feed, not from here. Its `<title>` and search description are the registry's
// (`src/lib/pages.ts`).

const name = () => text({ label: m.content_label_publication_name, max: 120 });
const publisher = () => text({ label: m.content_label_publisher, max: 120 }).nullable();
/** «شماره ۵، آبان ۱۴۰۴»: the latest issue the archive has a post for, as the page shows it. */
const issue = () => text({ label: m.content_label_latest_issue, max: 80 }).nullable();
/** The word that finds the publication's posts in the archive; the row links there. Not shown, so not edited here. */
const search = z.string().min(1);

export const schema = z.strictObject({
  title: text({ label: m.content_label_heading, max: 120 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  magazinesTitle: text({ label: m.content_label_section_title, max: 80 }),
  /** The student scientific associations' magazines. */
  magazines: rows({
    label: m.content_label_publications,
    row: z.strictObject({ id: z.string(), name: name(), publisher: publisher(), issue: issue(), search }),
  }),
  journalTitle: text({ label: m.content_label_section_title, max: 80 }),
  /** The university's own scientific journal, licensed in 2023. */
  journal: z.strictObject({ name: name(), publisher: publisher(), issue: issue(), search }),
  postsTitle: text({ label: m.content_label_section_title, max: 80 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  title: {
    fa: "نشریات دانشجویی",
    en: "Student publications",
  },
  lede: {
    fa: "نشریه‌های انجمن‌های علمی دانشجویی و نشریه علمی دانشگاه، با تازه‌ترین شماره هر یک.",
    en: "The student scientific associations' magazines and the university's journal, each with its latest issue.",
  },
  magazinesTitle: {
    fa: "نشریه‌های انجمن‌های علمی",
    en: "Association magazines",
  },
  magazines: [
    {
      id: "vista",
      name: { fa: "ویستا", en: "Vista" },
      publisher: { fa: "انجمن علمی مهندسی کامپیوتر", en: "Computer Engineering Scientific Association" },
      issue: { fa: "شماره ۵، آبان ۱۴۰۴", en: "Issue 5, November 2025" },
      search: "ویستا",
    },
    {
      id: "pulse",
      name: { fa: "پالس", en: "Pulse" },
      publisher: { fa: "انجمن علمی مهندسی برق", en: "Electrical Engineering Scientific Association" },
      issue: { fa: "شماره ۹، اسفند ۱۴۰۳", en: "Issue 9, March 2025" },
      search: "پالس",
    },
    {
      id: "nels",
      name: { fa: "نلس", en: "NELS" },
      publisher: { fa: "انجمن علمی نانوفناوری", en: "Nanotechnology Scientific Association" },
      issue: { fa: "شماره ۱، خرداد ۱۴۰۰", en: "Issue 1, May 2021" },
      search: "نلس",
    },
    {
      // Its posts don't say which association publishes it.
      id: "vital-signal",
      name: { fa: "سیگنال حیاتی", en: "Vital Signal" },
      publisher: null,
      issue: { fa: "شماره ۱۵، خرداد ۱۴۰۰", en: "Issue 15, May 2021" },
      search: "سیگنال حیاتی",
    },
  ],
  journalTitle: {
    fa: "نشریه علمی دانشگاه",
    en: "The university's journal",
  },
  journal: {
    name: { fa: "انرژی پایدار و هوش مصنوعی", en: "Sustainable Energy and Artificial Intelligence" },
    publisher: { fa: "دانشگاه صنعتی همدان", en: "Hamedan University of Technology" },
    issue: { fa: "شماره ۴، مهر ۱۴۰۴", en: "Issue 4, October 2025" },
    search: "انرژی پایدار و هوش مصنوعی",
  },
  postsTitle: {
    fa: "تازه‌ترین خبرهای نشریات",
    en: "Latest on publications",
  },
};
