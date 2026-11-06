/*===== Chapter 7: Department, Lab and Office Pages =====*/
// The screenshots of chapter 7, taken by `tools/shoot.mjs`, on the computer engineering department's page. Each mark's
// number is the one the chapter's text refers to with `{n}`. Run with `--env-file=.env` so the seeded admin's password
// is at hand. Each one shows the window, so he can tell where on the page the marked part is. No shot changes a value:
// popups are opened and left.

const EMAIL = process.env.SEED_ADMIN_EMAIL;
const PASSWORD = process.env.SEED_ADMIN_PASSWORD;
const PAGE = "/departments/ce";

/** Signs the page's browser in as the seeded admin, through the real form, and opens the department page. */
async function signIn(page) {
  await page.goto(page.url().replace(/\/[^/]*$/, "") + "/auth?redirectTo=/admin/articles", {
    waitUntil: "networkidle",
  });
  await page.fill("#sign-in-email", EMAIL);
  await page.fill("#sign-in-password", PASSWORD);
  await page.click('form button[type="submit"]');
  await page.waitForURL((url) => url.pathname === "/admin/articles");
  // A reload rather than a client-side arrival, whose page fade getAnimations() can't see.
  await page.goto(new URL(PAGE, page.url()).href, { waitUntil: "networkidle" });
}

const section = (title) => `section:has(h2:has-text("${title}"))`;
const INTRO = section("معرفی گروه");
const PEOPLE = section("اعضای هیئت علمی");
const CHART = section("چارت و برنامه درسی");
const POPUP = '[data-slot="popover-content"]';
const LEAVE = 'button:has-text("پایان ویرایش")';

/** Scrolls a part of the page to just under the site's header. */
const toTop = (page, selector) =>
  page
    .locator(selector)
    .first()
    .evaluate((element) => {
      window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 90);
    });

export const shots = [
  {
    id: "page-enter",
    url: "/",
    before: signIn,
    marks: [{ n: 1, target: 'button:has-text("ویرایش صفحه")' }],
  },
  {
    id: "page-locked",
    url: `${PAGE}?edit=1`,
    marks: [
      { n: 1, target: "main h1", style: "dotted" },
      { n: 2, target: LEAVE },
    ],
  },
  {
    id: "page-editing",
    url: `${PAGE}?edit=1`,
    before: (page) => toTop(page, `${INTRO} h2`),
    marks: [
      { n: 1, target: `${INTRO} [contenteditable] >> nth=1` },
      { n: 2, target: `${INTRO} button:has-text("دکتر") >> nth=0` },
      { n: 3, target: `${INTRO} button[aria-label="عکس"] >> nth=0` },
      { n: 4, target: `${INTRO} [contenteditable]:has-text("@") >> nth=0` },
    ],
  },
  {
    id: "page-popup",
    url: `${PAGE}?edit=1`,
    before: async (page) => {
      await toTop(page, `${PEOPLE} h2`);
      await page.click(`${PEOPLE} button[aria-label="صفحهٔ شخصی"] >> nth=0`);
      await page.locator(POPUP).waitFor();
    },
    marks: [
      { n: 1, target: `${PEOPLE} button[aria-label="صفحهٔ شخصی"] >> nth=0` },
      { n: 2, target: POPUP },
    ],
  },
  {
    id: "page-files",
    url: `${PAGE}?edit=1`,
    before: (page) => toTop(page, `${CHART} h2`),
    marks: [
      { n: 1, target: `${CHART} li >> nth=0 >> [contenteditable] >> nth=0` },
      { n: 2, target: `${CHART} li >> nth=0 >> button:has-text("دریافت")` },
      { n: 3, target: `${CHART} li >> nth=0 >> button[aria-label="افزودن فایل"]` },
      { n: 4, target: `${CHART} li >> nth=0 >> button[aria-label^="حذف"]` },
      { n: 5, target: `${CHART} button:has-text("افزودن ردیف")` },
    ],
  },
  {
    id: "page-file-popup",
    url: `${PAGE}?edit=1`,
    before: async (page) => {
      await toTop(page, `${CHART} h2`);
      await page.click(`${CHART} li >> nth=0 >> button:has-text("دریافت")`);
      await page.locator(POPUP).waitFor();
    },
    marks: [
      { n: 1, target: `${POPUP} input` },
      { n: 2, target: `${POPUP} button:has-text("انتخاب فایل جدید")` },
      { n: 3, target: `${POPUP} button:has-text("حذف فایل")` },
    ],
  },
];
