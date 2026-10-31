// The showcase's running order: cards, the clips under each chapter, and the caption-bar text for each clip.
// Persian copy is plain statements of what changed; nothing here claims what wasn't checked on both sites.

export const CHAPTERS = 10;

export const plan = [
  { card: "title" },

  { card: "chapter", n: 1, title: "صفحه نخست", text: "محتوای صفحه نخست تا زمان جایگزینی، خودکار از سایت فعلی خوانده می‌شود؛ آنچه تغییر کرده چیدمان و دسترسی است." },
  { clip: "home-old", n: 1, chapter: "صفحه نخست", side: "old" },
  { clip: "home-new", n: 1, chapter: "صفحه نخست", side: "new" },

  { card: "chapter", n: 2, title: "سرعت و روانی جابه‌جایی", text: "هر دو سایت روی یک شبکهٔ شبیه‌سازی‌شدهٔ 4G سریع، از یک زبانهٔ خالی و با حافظهٔ خالی مرورگر شروع می‌کنند: صفحهٔ نخست، یک خبر، خبری دیگر و دو بار بازگشت. حرکت‌ها و مکث‌ها در دو سمت یکسان است؛ تفاوت دو زمان‌سنج فقط زمان نمایش صفحه‌هاست." },
  { nav: true, n: 2, chapter: "سرعت و روانی جابه‌جایی" },

  { card: "chapter", n: 3, title: "اخبار و اطلاعیه‌ها", text: "خبرها، اطلاعیه‌ها، دستاوردها و رویدادها در یک صفحه، با فیلتر بر اساس نوع، موضوع و سال." },
  { clip: "news-old", n: 3, chapter: "اخبار و اطلاعیه‌ها", side: "old", label: "فهرست اخبار" },
  { clip: "news-new", n: 3, chapter: "اخبار و اطلاعیه‌ها", side: "new", label: "فیلتر نوع، موضوع و سال، و صفحهٔ خبر" },

  { card: "chapter", n: 4, title: "گروه‌های آموزشی", text: "سایت فعلی هر گروه را به زیرسایتی جداگانه می‌برد؛ در سایت جدید هر گروه صفحه‌ای با ساختار یکسان دارد: معرفی، اعضای هیئت علمی، گرایش‌ها و آزمایشگاه‌ها." },
  { clip: "groups-old", n: 4, chapter: "گروه‌های آموزشی", side: "old", label: "فهرست گروه‌ها" },
  { clip: "ee-old", n: 4, chapter: "گروه‌های آموزشی", side: "old", label: "زیرسایت گروه مهندسی برق", domain: "ee.hut.ac.ir" },
  { clip: "groups-new", n: 4, chapter: "گروه‌های آموزشی", side: "new", label: "فهرست گروه‌ها" },
  { clip: "ee-new", n: 4, chapter: "گروه‌های آموزشی", side: "new", label: "صفحهٔ گروه مهندسی برق" },

  { card: "chapter", n: 5, title: "دفترچه تلفن", text: "شماره‌ها به تفکیک واحد، با جست‌وجو؛ روی تلفن همراه با یک لمس تماس گرفته می‌شود." },
  { clip: "phonebook-old", n: 5, chapter: "دفترچه تلفن", side: "old", label: "صفحه‌بندی و جست‌وجوی «کامپیوتر»" },
  { clip: "phonebook-new", n: 5, chapter: "دفترچه تلفن", side: "new", label: "فیلتر واحد، فهرست کامل و جست‌وجوی «کامپیوتر»" },

  { card: "chapter", n: 6, title: "تقویم آموزشی", text: "هر دانشجو با انتخاب سال ورود، تاریخ‌های مربوط به خودش را روی تقویم نیمسال می‌بیند." },
  { clip: "calendar-old", n: 6, chapter: "تقویم آموزشی", side: "old" },
  { clip: "calendar-new", n: 6, chapter: "تقویم آموزشی", side: "new", label: "انتخاب ورودی ۱۴۰۴" },

  { card: "chapter", n: 7, title: "نمایش در تلفن همراه", text: "صفحه‌ها برای صفحهٔ کوچک تلفن همراه چیده شده‌اند. دو سایت در کنار هم، با یک سرعت پیمایش." },
  { phones: ["phone-old", "phone-new"], n: 7, chapter: "نمایش در تلفن همراه" },

  { card: "chapter", n: 8, title: "نسخه انگلیسی", text: "نسخه انگلیسی فعلی سایتی جداگانه است؛ در سایت جدید هر صفحه با یک کلیک به انگلیسی می‌رود." },
  { clip: "en-old", n: 8, chapter: "نسخه انگلیسی", side: "old", label: "سایت انگلیسی جداگانه", domain: "en.hut.ac.ir" },
  { clip: "en-new", n: 8, chapter: "نسخه انگلیسی", side: "new", label: "صفحهٔ گروه مهندسی برق، فارسی به انگلیسی" },

  { card: "chapter", n: 9, title: "حالت تیره", newOnly: true, text: "سایت فعلی حالت تیره ندارد. سایت جدید از تنظیم دستگاه پیروی می‌کند و با دکمهٔ بالای صفحه هم عوض می‌شود؛ انتخاب ذخیره می‌ماند." },
  { clip: "dark-new", n: 9, chapter: "حالت تیره", side: "new", label: "تغییر حالت با دکمهٔ بالای صفحه" },
  { clip: "dark-pages", n: 9, chapter: "حالت تیره", side: "new", label: "شش صفحه، روشن و تیره" },
  { clip: "dark-phones", n: 9, chapter: "حالت تیره", side: "new", label: "تلفن همراه، روشن و تیره" },

  { card: "speed", n: 10 },
  { card: "end" },
];

/** Phone chapter layout: screens 432×936 (390×844 scaled ×1.108) with a 14px bezel, centred at x 1260 (old, right) and 660 (new, left). */
export const PHONE = { w: 432, h: 936, oldX: 1260 - 216, newX: 660 - 216, y: 32 };
