/*===== Chapter 6: The Home Page Slides =====*/
// The screenshots of chapter 6, taken by `tools/shoot.mjs`. Each mark's number is the one the chapter's text refers to
// with `{n}`. Run with `--env-file=.env` so the seeded admin's password is at hand. Each one shows the window, or a band
// of it across its whole width, so he can tell where on the page the marked part is. It needs two slides chosen, and a
// published article with several photos that isn't a slide yet (the summer-term notice). On a local copy the old
// site's photos don't load, so the slides and that article are written ones with uploaded photos.

const EMAIL = process.env.SEED_ADMIN_EMAIL;
const PASSWORD = process.env.SEED_ADMIN_PASSWORD;

/** Signs the page's browser in as the seeded admin, through the real form, and lands on the slides page. */
async function signIn(page) {
  await page.goto(page.url().replace(/\/[^/]*$/, "") + "/auth?redirectTo=/admin/articles", {
    waitUntil: "networkidle",
  });
  await page.fill("#sign-in-email", EMAIL);
  await page.fill("#sign-in-password", PASSWORD);
  await page.click('form button[type="submit"]');
  await page.waitForURL((url) => url.pathname === "/admin/articles");
  // A reload rather than a client-side arrival, whose page fade getAnimations() can't see.
  await page.goto(new URL("/admin/hero", page.url()).href, { waitUntil: "networkidle" });
}

const ADD = 'main button:has-text("افزودن اسلاید")';
const ROW = "main ol > li";
const DIALOG = '[role="dialog"]';

export const shots = [
  {
    id: "hero-page",
    url: "/",
    before: signIn,
    // Down to the old site's slides' heading: their photos don't load on a local copy.
    clip: ['main a[href="/admin/articles"]', "#hero-posters", "#hero-posters + p"],
    wide: true,
    marks: [
      { n: 1, target: ADD },
      { n: 2, target: `${ADD} + span` },
      { n: 3, target: `${ROW} >> nth=0` },
      { n: 4, target: `${ROW} >> nth=0 >> [aria-label="انتقال به پایین"]` },
      { n: 5, target: `${ROW} >> nth=0 >> button:has-text("برداشتن")` },
    ],
  },
  {
    id: "hero-add",
    url: "/admin/hero",
    before: async (page) => {
      await page.click(ADD);
      await page.locator(DIALOG).waitFor();
      await page.locator(`${DIALOG} input`).fill("ترم تابستان");
      const candidate = page.locator(`${DIALOG} li button[aria-expanded]:not([disabled])`).first();
      await candidate.waitFor();
      await candidate.click();
      await page.locator(`${DIALOG} li :text("تصویر اسلاید را برگزینید")`).waitFor();
      await page.waitForLoadState("networkidle");
    },
    // Down to the opened article: the other results are the old site's, whose photos don't load on a local copy.
    clip: [`${DIALOG} h2`, `${DIALOG} li:has(button[aria-expanded="true"])`],
    wide: true,
    marks: [
      { n: 1, target: `${DIALOG} input` },
      { n: 2, target: `${DIALOG} li button[aria-expanded="true"]` },
      { n: 3, target: `${DIALOG} li div.grid:has(> span:text("تصویر اسلاید را برگزینید"))` },
    ],
  },
  {
    id: "hero-home",
    url: "/",
    // The top of the home page, signed out, as visitors see the slides.
    marks: [{ n: 1, target: '[aria-label="برگزیده‌ها"]' }],
  },
];
