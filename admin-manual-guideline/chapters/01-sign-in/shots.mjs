/*===== Chapter 1: Signing In =====*/
// The screenshots of chapter 1, taken by `tools/shoot.mjs`. Each mark's number is the one the chapter's text refers
// to with `{n}`. Run with `--env-file=.env` so the seeded admin's password is at hand. Each one shows the window, or a
// band of it across its whole width, so he can tell where on the page the marked part is.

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
  // The client-side arrival plays the router's page fade, which getAnimations() can't see; a reload starts clean.
  await page.reload({ waitUntil: "networkidle" });
}

export const shots = [
  /*------ Signed out: where to start ------*/
  {
    id: "header-sign-in",
    url: "/",
    // The header and the top of the home page below it, above the hero's slide (its photo comes from the old site).
    clip: { x: 0, y: 0, width: 1366, height: 190 },
    marks: [{ n: 1, target: 'header a[aria-label="ورود"]' }],
  },
  {
    id: "sign-in-form",
    url: "/auth?redirectTo=/admin/articles",
    marks: [
      { n: 1, target: '[role="tab"] >> nth=0' },
      { n: 2, target: "#sign-in-email" },
      { n: 3, target: "#sign-in-password" },
      { n: 4, target: 'form button[type="submit"]' },
      { n: 5, target: '[role="tab"] >> nth=1', style: "dotted" },
    ],
  },
  {
    id: "sign-in-wrong",
    url: "/auth?redirectTo=/admin/articles",
    before: async (page) => {
      await page.fill("#sign-in-email", EMAIL);
      await page.fill("#sign-in-password", "not-the-password");
      await page.click('form button[type="submit"]');
      await page.locator('form [role="alert"], form [data-slot="alert"]').first().waitFor();
    },
    marks: [{ n: 1, target: 'form [role="alert"], form [data-slot="alert"]' }],
  },

  /*------ Signed in ------*/
  {
    id: "admin-articles",
    url: "/",
    before: signIn,
    // The top of the page is all that tells him he has arrived; the list below is the list chapter's.
    clip: { x: 0, y: 0, width: 1366, height: 400 },
    marks: [{ n: 1, target: "h1" }],
  },
  {
    id: "account-menu",
    url: "/",
    before: async (page) => {
      await page.goto(page.url().replace(/\/[^/]*$/, "") + "/", { waitUntil: "networkidle" });
      await page.click('header button[aria-label="حساب کاربری"]');
      await page.locator('[role="menu"]').waitFor();
    },
    // The header across the page, with the menu open below it.
    clip: ['[role="menu"]', "header"],
    wide: true,
    marks: [
      { n: 1, target: 'header button[aria-label="حساب کاربری"]' },
      { n: 2, target: '[role="menuitem"][href$="/admin/articles"]', inset: true },
      { n: 3, target: '[role="menuitem"][href$="/admin/hero"]', inset: true },
      { n: 4, target: '[role="menuitem"] >> nth=-1', inset: true },
    ],
  },
  {
    id: "phone-computer-only",
    url: "/admin/articles",
    viewport: { width: 390, height: 640 },
    // The whole phone screen, so it reads as a phone.
  },
];
