import { z } from "zod";

import { rows, text } from "#/lib/content/field";
import { m } from "#/paraglide/messages";

/*===== Privacy =====*/
// The privacy statement (`/privacy`), as the university supplied it. Its `<title>` and search description are the
// registry's (`src/lib/pages.ts`), not this document's, so editing the heading here leaves search alone.

export const schema = z.strictObject({
  kicker: text({ label: m.content_label_kicker, max: 80 }),
  title: text({ label: m.content_label_heading, max: 200 }),
  lede: text({ label: m.content_label_lede, max: 400 }).nullable(),
  contentsTitle: text({ label: m.content_label_contents_title, max: 80 }),
  /** Each section's `id` is its anchor (`/privacy#legal-basis`), so it stays as written here. */
  sections: rows({
    label: m.content_label_sections,
    row: z.strictObject({
      id: z.string(),
      title: text({ label: m.content_label_section_title, max: 200 }),
      /** Paragraphs separated by a blank line. */
      body: text({ label: m.content_label_section_text, max: 4000, multiline: true }),
    }),
  }),
  backToTop: text({ label: m.content_label_back_to_top, max: 80 }),
});

/** What the page shows until it's first edited. After that the database holds it, and changes here no longer apply. */
export const initial: z.input<typeof schema> = {
  kicker: {
    fa: "حریم خصوصی",
    en: "Privacy",
  },
  title: {
    fa: "بیانیه صیانت از داده‌ها و حفاظت از حریم خصوصی کاربران",
    en: "Privacy and data protection statement",
  },
  lede: {
    fa: "چارچوب و خط‌مشی دانشگاه صنعتی همدان در زمینه گردآوری، بهره‌برداری و صیانت از اطلاعات کاربران.",
    en: "The framework and policy of Hamedan University of Technology on collecting, using and protecting users' information.",
  },
  contentsTitle: {
    fa: "در این بیانیه",
    en: "In this statement",
  },
  sections: [
    {
      id: "user-information",
      title: {
        fa: "صیانت از اطلاعات کاربران",
        en: "Protecting users' information",
      },
      body: {
        fa: "دانشگاه صنعتی همدان در راستای شفاف‌سازی و ارج نهادن به حقوق مراجعان، چارچوب و خط‌مشی‌های حاکم بر نحوه گردآوری، بهره‌برداری و صیانت از اطلاعات کاربران تارگاه (وبگاه) رسمی خود را به شرح این بیانیه اعلام می‌دارد.\n\nاین دانشگاه متعهد به حفظ محرمانگی و حریم شخصی مراجعان است. چنانچه در طول فرآیند استفاده از خدمات این سامانه، اطلاعاتی هویتی به‌منظور ارائه خدمات مطلوب‌تر، تسهیل فرآیندها یا سنجش میزان رضایت کاربران اخذ گردد، اطمینان داده می‌شود که این اطلاعات صرفاً منطبق با اصول و تعهدات مصرح در این سند مورد بهره‌برداری قرار خواهد گرفت. همچنین دانشگاه صنعتی همدان با اتکا به استانداردهای امنیتی، زیرساخت‌های فنی پیشرفته و پروتکل‌های حفاظتی، تدابیر لازم را جهت مقابله با هرگونه اقدام مجرمانه، دسترسی غیرمجاز یا رویدادهای غیرمترقبه خارج از حیطه اختیارات سازمان، اتخاذ نموده است.",
        en: "In the interest of transparency and respect for its visitors' rights, Hamedan University of Technology sets out in this statement the framework and policies that govern how information from users of its official website is collected, used and protected.\n\nThe university is committed to keeping its visitors' information confidential and private. If, while you use the services of this site, identifying information is requested to provide better service, simplify procedures or gauge user satisfaction, it will be used only in line with the principles and commitments set out in this document. The university also relies on security standards, modern technical infrastructure and protective protocols to guard against criminal acts, unauthorized access and unforeseen events beyond the organization's control.",
      },
    },
    {
      id: "legal-basis",
      title: {
        fa: "استناد قانونی",
        en: "Legal basis",
      },
      body: {
        fa: "به استناد ماده ۷ مصوبه شماره ۱۱۲۷۱۲۸ شورای عالی اداری مورخ ۱۳۹۵/۱۲/۲۸، دانشگاه صنعتی همدان خود را متعهد و ملزم به رعایت کامل حریم خصوصی کلیه مراجعان و کاربران دانسته و فرآیند جمع‌آوری اطلاعات را صرفاً به میزان مورد نیاز برای ارائه خدمات مورد نظر محدود ساخته است؛ لذا هرگونه انتشار یا واگذاری این داده‌ها به اشخاص غیرمرتبط اکیداً منع می‌گردد.",
        en: "Under Article 7 of Resolution No. 1127128 of the Supreme Administrative Council, dated 28 Esfand 1395 (19 March 2017), Hamedan University of Technology considers itself bound to fully respect the privacy of all visitors and users, and limits the collection of information strictly to what is needed to provide the requested services. Publishing this data or handing it over to unrelated parties is therefore strictly prohibited.",
      },
    },
    {
      id: "data-minimization",
      title: {
        fa: "اصل کمینه‌سازی داده‌ها (جمع‌آوری حداقل اطلاعات)",
        en: "Data minimization: collecting the least information",
      },
      body: {
        fa: "تارگاه رسمی دانشگاه صنعتی همدان صرفاً اطلاعات پایه‌ای و ضروری را که جهت ارائه خدمات الکترونیکی، آموزشی، پژوهشی و اداری کاربران لازم است، گردآوری می‌نماید و از دریافت اطلاعات غیرضروری اجتناب می‌ورزد.",
        en: "The university's official website collects only the basic, necessary information needed to provide users with electronic, educational, research and administrative services, and avoids requesting anything unnecessary.",
      },
    },
    {
      id: "data-security",
      title: {
        fa: "امنیت و محرمانگی داده‌ها",
        en: "Data security and confidentiality",
      },
      body: {
        fa: "دانشگاه صنعتی همدان بر تعهد سازمانی خود مبنی بر حفظ و صیانت از اطلاعات کاربران تأکید می‌ورزد. داده‌های شخصی کاربران تحت هیچ شرایطی در اختیار اشخاص ثالث (اعم از حقیقی یا حقوقی) قرار نخواهد گرفت، مگر در مواردی که به‌موجب احکام صادره از سوی مراجع ذی‌صلاح قضایی و قانونی، الزام رسمی وجود داشته باشد. علاوه بر این، تمهیدات امنیتی و لایه‌های حفاظتی استاندارد به‌منظور پیشگیری از دسترسی غیرمجاز، تخریب، افشا، تغییر و بهره‌برداری ناروا از داده‌ها اعمال شده است.",
        en: "Hamedan University of Technology reaffirms its organizational commitment to protecting users' information. Users' personal data will not be made available to any third party, natural or legal, except where a competent judicial or legal authority officially requires it. In addition, standard security measures and layers of protection are in place to prevent unauthorized access, destruction, disclosure, alteration and misuse of data.",
      },
    },
    {
      id: "statement-updates",
      title: {
        fa: "به‌روزرسانی بیانیه",
        en: "Updates to this statement",
      },
      body: {
        fa: "دانشگاه صنعتی همدان حق بازنگری، اصلاح یا به‌روزرسانی این بیانیه را بر اساس تغییرات سازمانی، ارتقای سامانه‌ها یا قوانین مصوب، برای خود محفوظ می‌دارد. از مراجعان و مخاطبان گرامی تقاضا می‌شود به‌منظور آگاهی از آخرین تغییرات در خط‌مشی‌های حفاظتی این مرکز، مفاد این صفحه را به‌صورت دوره‌ای مطالعه فرمایند.",
        en: "Hamedan University of Technology reserves the right to review, amend or update this statement as the organization changes, its systems are upgraded or new laws are enacted. Visitors are asked to read this page from time to time to learn of changes to the university's protection policies.",
      },
    },
    {
      id: "external-websites",
      title: {
        fa: "پیوند به سایر پایگاه‌های اینترنتی",
        en: "Links to other websites",
      },
      body: {
        fa: "این وبگاه ممکن است شامل پیوندهایی (لینک‌هایی) به سایر درگاه‌های الکترونیکی باشد. با خروج کاربر از وبگاه دانشگاه صنعتی همدان، کنترل فنی و حقوقی این دانشگاه بر تارنماهای مقصد سلب می‌گردد؛ بنابراین، دانشگاه هیچ‌گونه مسئولیتی در قبال سیاست‌های حریم خصوصی و محتوای این قبیل سامانه‌ها نداشته و پیشنهاد می‌شود کاربران پیش از استفاده، بیانیه حریم خصوصی پایگاه‌های مذکور را مطالعه نمایند.",
        en: "This website may contain links to other electronic portals. Once you leave the Hamedan University of Technology website, the university has no technical or legal control over the destination sites. It therefore accepts no responsibility for their privacy policies or content, and recommends that you read the privacy statement of those sites before using them.",
      },
    },
    {
      id: "university-contact",
      title: {
        fa: "ارتباط با دانشگاه",
        en: "Contacting the university",
      },
      body: {
        fa: "در صورت وجود هرگونه پرسش، ابهام، نظر یا گزارش پیرامون مفاد این بیانیه، کاربران محترم می‌توانند از طریق مجاری ارتباطی مندرج در بخش «تماس با ما» در پورتال دانشگاه صنعتی همدان، با مسئولین مربوطه در ارتباط باشند.",
        en: "If you have any question, concern, comment or report about this statement, you can reach the responsible officials through the contact channels in the “Contact us” section of the Hamedan University of Technology portal.",
      },
    },
  ],
  backToTop: {
    fa: "بازگشت به ابتدای بیانیه",
    en: "Back to the top",
  },
};
