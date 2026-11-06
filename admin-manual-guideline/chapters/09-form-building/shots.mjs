/*===== Chapter 9: Building a Form =====*/
// The screenshots of chapter 9, taken by `tools/shoot.mjs`. Each mark's number is the one the chapter's text refers to
// with `{n}`. Run with `--env-file=.env` so the seeded admin's password is at hand. They show the draft `ai-workshop`,
// which `.tmp-claude/manual-forms/seed.mjs` makes and `seed-09.mjs` fills with a sign-up form of most question types,
// its first day's third option left empty so that «انتشار» has something to show. Nothing here changes the form: the
// shots only select, open menus and fill in the preview, which is never saved.

const EMAIL = process.env.SEED_ADMIN_EMAIL;
const PASSWORD = process.env.SEED_ADMIN_PASSWORD;

/** Signs the page's browser in as the seeded admin, through the real form. */
async function signIn(page) {
  await page.goto(page.url().replace(/\/[^/]*$/, "") + "/auth?redirectTo=/admin/articles", {
    waitUntil: "networkidle",
  });
  await page.fill("#sign-in-email", EMAIL);
  await page.fill("#sign-in-password", PASSWORD);
  await page.click('form button[type="submit"]');
  // The path itself: the sign-in page's own URL holds `redirectTo=/admin/articles` too.
  await page.waitForURL((url) => url.pathname === "/admin/articles");
}

const OUTLINE = 'nav[aria-label="پرسش‌ها"]';
const SETTINGS = 'section[aria-label="تنظیم‌ها"]';
const PREVIEW = 'section[aria-label="پیش‌نمایش"]';

/** A field of the settings column, by its label. */
const setting = (label) => `${SETTINGS} [data-slot="field"]:has(> label:text-is("${label}"))`;
/** A question of the preview, by words of its title. */
const asked = (words) => `${PREVIEW} [data-slot="field"]:has(label:has-text("${words}"))`;

// The shots share one browser, so only the first one signs in.
let signedIn = false;

/** Opens the builder of the draft from the forms list, as he would; the form's id changes with each seed. */
async function openBuilder(page) {
  if (!signedIn) await signIn(page);
  signedIn = true;
  await page.goto(new URL("/admin/forms", page.url()).href, { waitUntil: "networkidle" });
  await page.click('tbody tr:has-text("/form/ai-workshop") a');
  await page.locator(OUTLINE).waitFor();
  await page.waitForLoadState("networkidle");
}

/** Selects a question in the outline, by words of its title. */
const select = (page, words) => page.click(`${OUTLINE} button:has-text("${words}")`);

/** The question's buttons sit at the end of a full-width row; drawn to their own width, they take one box. */
const fitToolbar = (page) =>
  page.locator(`${SETTINGS} > div > div:first-child`).evaluate((row) => {
    row.style.justifySelf = "end";
  });

export const shots = [
  /*------ The page ------*/
  {
    id: "builder",
    url: "/",
    before: openBuilder,
    marks: [
      { n: 1, target: OUTLINE },
      { n: 2, target: SETTINGS },
      // The card, not the column: the column's top-start corner is its title «پیش‌نمایش».
      { n: 3, target: `${PREVIEW} form` },
      { n: 4, target: 'header span:has-text("ذخیره شد")' },
      { n: 5, target: 'header button:has-text("انتشار")' },
    ],
  },

  /*------ Adding a question ------*/
  {
    id: "builder-add",
    url: "/",
    before: async (page) => {
      await openBuilder(page);
      await select(page, "شماره همراه");
      await page.click(`${OUTLINE} button:has-text("افزودن پرسش")`);
      await page.locator('[role="menu"]').waitFor();
    },
    marks: [
      { n: 1, target: `${OUTLINE} button:has-text("افزودن پرسش")` },
      { n: 2, target: '[role="menu"]' },
    ],
  },

  /*------ A question's settings ------*/
  {
    id: "builder-question",
    url: "/",
    before: async (page) => {
      await openBuilder(page);
      await select(page, "شماره دانشجویی");
      await fitToolbar(page);
    },
    marks: [
      { n: 1, target: `${OUTLINE} button[aria-current]` },
      { n: 2, target: `${SETTINGS} > div > div:first-child` },
      // A field's top-start corner is its label: the numbers go inside, on the empty end side.
      { n: 3, target: setting("متن پرسش"), inset: true },
      { n: 4, target: setting("راهنما"), inset: true },
      { n: 5, target: `${SETTINGS} [data-slot="field"]:has-text("پاسخ لازم است")`, inset: true },
      { n: 6, target: setting("نوع پاسخ"), inset: true },
    ],
  },
  {
    id: "builder-formats",
    url: "/",
    before: async (page) => {
      await openBuilder(page);
      await select(page, "شماره دانشجویی");
      await page.locator(setting("نوع پاسخ")).evaluate((field) => field.scrollIntoView({ block: "center" }));
      await page.click(`${setting("نوع پاسخ")} button`);
      await page.locator('[role="listbox"]').waitFor();
    },
    marks: [{ n: 1, target: '[role="listbox"]' }],
  },
  {
    id: "builder-choice",
    url: "/",
    before: async (page) => {
      await openBuilder(page);
      await select(page, "در کدام روز");
      // From the options down to «نمایش», the bottom of the column.
      await page
        .locator(`${SETTINGS} fieldset:has(legend:text-is("نمایش"))`)
        .evaluate((set) => set.scrollIntoView({ block: "end" }));
      await page.mouse.wheel(0, 24);
    },
    marks: [
      { n: 1, target: `${SETTINGS} ol > li:first-child > div:last-child` },
      { n: 2, target: `${SETTINGS} button:has-text("افزودن گزینه")` },
      { n: 3, target: `${SETTINGS} fieldset:has(legend:text-is("پاسخ"))`, inset: true },
      { n: 4, target: `${SETTINGS} fieldset:has(legend:text-is("نمایش"))`, inset: true },
    ],
  },

  /*------ Trying the checks ------*/
  {
    id: "builder-check",
    url: "/",
    before: async (page) => {
      await openBuilder(page);
      await page.fill(`${asked("نام و نام خانوادگی")} input`, "علی احمدی");
      await page.fill(`${asked("شماره دانشجویی")} input`, "۱۲");
      await page.fill(`${asked("نشانی ایمیل")} input`, "ali.ahmadi@");
      await page.fill(`${asked("شماره همراه")} input`, "۰۹۱۲۳۴۵۶۷۸۹");
      await page.click(`${PREVIEW} button:has-text("آزمودن بررسی پاسخ‌ها")`);
      await page.evaluate(() => window.scrollTo(0, 0));
    },
    marks: [
      { n: 1, target: `${asked("شماره دانشجویی")} [data-slot="field-error"]` },
      { n: 2, target: `${asked("نشانی ایمیل")} [data-slot="field-error"]` },
    ],
  },

  /*------ What's missing ------*/
  {
    id: "builder-problems",
    url: "/",
    before: async (page) => {
      await openBuilder(page);
      await page.click('header button:has-text("انتشار")');
      // The count's box reaches into the empty bar on its right, so its number sits there, not on the count. The
      // buttons' group hugs the left, so the text itself doesn't move.
      await page.locator("header span.text-destructive").evaluate((count) => {
        count.style.paddingInlineStart = "2rem";
      });
      await page
        .locator(`${SETTINGS} [data-slot="field"][data-invalid]`)
        .evaluate((field) => field.scrollIntoView({ block: "center" }));
    },
    marks: [
      { n: 1, target: "header span.text-destructive" },
      { n: 2, target: `${OUTLINE} button[aria-current]` },
      { n: 3, target: `${SETTINGS} [data-slot="field"][data-invalid]`, inset: true },
    ],
  },
];
