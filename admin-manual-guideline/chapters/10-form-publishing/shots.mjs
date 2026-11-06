/*===== Chapter 10: Opening and Closing a Form =====*/
// The screenshots of chapter 10, taken by `tools/shoot.mjs`. Each mark's number is the one the chapter's text refers to
// with `{n}`. Run with `--env-file=.env` so the seeded admin's password is at hand. They need the forms of
// `.tmp-claude/manual-forms/seed.mjs`, plus `seed-10.mjs`: a draft ready to publish (`library-survey-1405`) and an
// unpublished change on the open survey (`term-survey-1405`). Nothing here changes a form: the shots only open windows
// and pick in them, and never press their last button. A mark on a line of text or a row of choices has its number
// `at: "end"`, on the empty left side, rather than on the first word or button.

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

const DIALOG = '[role="dialog"]';
/** A group of the dialog, by its title. */
const group = (legend) => `${DIALOG} fieldset:has(legend:text-is("${legend}"))`;
/** A button or link of the top bar, by its words. */
const bar = (words) => `header :is(a, button):has-text("${words}")`;
/** The buttons of the top bar, from «نتیجه‌ها» to «انتشار تغییرها». */
const ACTIONS = "header > div:last-child";

// The shots share one browser, so only the first one signs in.
let signedIn = false;

/** Opens a form's builder from the forms list, as he would; a form's id changes with each seed. */
async function openBuilder(page, slug) {
  if (!signedIn) await signIn(page);
  signedIn = true;
  await page.goto(new URL("/admin/forms", page.url()).href, { waitUntil: "networkidle" });
  await page.click(`tbody tr:has-text("/form/${slug}") a`);
  await page.locator('nav[aria-label="پرسش‌ها"]').waitFor();
  await page.waitForLoadState("networkidle");
}

/** Opens a form's builder and presses a button of its top bar, which opens a window. */
async function openWindow(page, { slug, button }) {
  await openBuilder(page, slug);
  await page.click(bar(button));
  await page.locator(DIALOG).waitFor();
  // The window grows in; the picture waits for it to settle.
  await page.waitForTimeout(400);
}

export const shots = [
  /*------ Publishing ------*/
  {
    id: "publish",
    url: "/",
    before: (page) => openWindow(page, { slug: "library-survey-1405", button: "انتشار" }),
    // The window alone: the page behind it is blurred, and the whole window would shrink it to half its size.
    clip: DIALOG,
    pad: 0,
    marks: [
      { n: 1, target: group("باز می‌شود"), at: "end" },
      { n: 2, target: `${group("بسته می‌شود")} [role="radiogroup"]`, at: "end" },
      { n: 3, target: `${DIALOG} p:has-text("بسته می‌شود:")`, at: "end" },
      { n: 4, target: `${DIALOG} button[type="submit"]` },
    ],
  },
  {
    id: "publish-later",
    url: "/",
    before: async (page) => {
      await openWindow(page, { slug: "library-survey-1405", button: "انتشار" });
      await page.click(`${DIALOG} label:text-is("در زمانی دیگر")`);
      await page.waitForTimeout(200);
    },
    clip: DIALOG,
    pad: 0,
    marks: [
      // The picker is a bordered box: the month on top, the time under it.
      { n: 1, target: `${group("باز می‌شود")} .border > div:first-child` },
      { n: 2, target: `${group("باز می‌شود")} .border > div:last-child`, at: "end" },
    ],
  },

  /*------ A Published Form ------*/
  {
    id: "published",
    url: "/",
    before: async (page) => {
      await openBuilder(page, "term-survey-1405");
      // Room at the start of the address and of «تغییرهای منتشرنشده» for their numbers, which would cover their first
      // letters.
      await page.locator('header + p span[dir="ltr"]').evaluate((address) => {
        address.style.paddingRight = "1.75rem";
      });
      await page.locator("header + p span.text-warning").evaluate((changes) => {
        changes.style.paddingInlineStart = "1.75rem";
        changes.style.marginInlineStart = "1rem";
      });
    },
    // The bar's right half and the line under it; its buttons are the next picture. The whole width, shrunk to the
    // column, would be too small to read.
    clip: ['header a:has-text("فرم‌ها")', "header + p span.text-warning"],
    pad: 16,
    marks: [
      { n: 1, target: 'header + p span[dir="ltr"]' },
      { n: 2, target: "header + p span.text-warning" },
    ],
  },
  {
    id: "published-actions",
    url: "/",
    before: (page) => openBuilder(page, "term-survey-1405"),
    clip: ACTIONS,
    pad: 12,
    marks: [
      { n: 1, target: bar("نتیجه‌ها") },
      { n: 2, target: bar("دیدن صفحه") },
      { n: 3, target: bar("زمان بسته شدن") },
      { n: 4, target: bar("بستن") },
      { n: 5, target: bar("حذف") },
      { n: 6, target: bar("انتشار تغییرها") },
    ],
  },
  {
    id: "publish-changes",
    url: "/",
    before: (page) => openWindow(page, { slug: "term-survey-1405", button: "انتشار تغییرها" }),
    clip: DIALOG,
    pad: 0,
    marks: [
      { n: 1, target: group("باز می‌شود"), at: "end" },
      { n: 2, target: `${group("بسته می‌شود")} [role="radiogroup"]`, at: "end" },
    ],
  },

  /*------ Dates ------*/
  {
    id: "move-close",
    url: "/",
    before: (page) => openWindow(page, { slug: "term-survey-1405", button: "زمان بسته شدن" }),
    clip: DIALOG,
    pad: 0,
    marks: [
      // A line of text: its number goes on the empty end side, not on its first word.
      { n: 1, target: `${DIALOG} [data-slot="dialog-description"]`, at: "end" },
      { n: 2, target: `${DIALOG} [role="radiogroup"]`, at: "end" },
      { n: 3, target: `${DIALOG} button[type="submit"]` },
    ],
  },
  {
    id: "reopen",
    url: "/",
    before: (page) => openWindow(page, { slug: "research-week-1405", button: "باز کردن دوباره" }),
    clip: DIALOG,
    pad: 0,
    marks: [
      { n: 1, target: `${DIALOG} [data-slot="dialog-description"]`, at: "end" },
      { n: 2, target: `${DIALOG} button[type="submit"]` },
    ],
  },

  /*------ Deleting ------*/
  {
    id: "delete",
    url: "/",
    before: (page) => openWindow(page, { slug: "term-survey-1405", button: "حذف" }),
    clip: DIALOG,
    pad: 0,
    // Its question and its two lines are the text; only the button is marked.
    marks: [{ n: 1, target: `${DIALOG} button:has-text("حذف")` }],
  },
];
