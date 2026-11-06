/*===== Chapter 8: Forms and Surveys =====*/
// The screenshots of chapter 8, taken by `tools/shoot.mjs`. Each mark's number is the one the chapter's text refers to
// with `{n}`. Run with `--env-file=.env` so the seeded admin's password is at hand. The list needs a form in every
// state, and the open one answers: `.tmp-claude/manual-forms/seed.mjs` makes them (`term-survey-1405` open with
// answers, `research-week-1405` closed, `dining-hall-1405` waiting, `ai-workshop` a draft). Each one shows the window,
// or a band of it across its whole width, so he can tell where on the page the marked part is.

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

/** A row of the forms list, by the form's address. */
const row = (slug) => `tbody tr:has-text("/form/${slug}")`;

/** Opens a dialog with the button `trigger` and waits for it. */
const openDialog = (trigger) => async (page) => {
  await page.click(trigger);
  await page.locator('[role="dialog"]').waitFor();
};

export const shots = [
  /*------ Getting there ------*/
  {
    id: "forms-menu",
    url: "/",
    before: async (page) => {
      await signIn(page);
      await page.goto(page.url().replace(/\/admin\/articles$/, "/"), { waitUntil: "networkidle" });
      await page.click('header button[aria-label="حساب کاربری"]');
      await page.locator('[role="menu"]').waitFor();
    },
    // The header across the page, with the menu open below it.
    clip: ['[role="menu"]', "header"],
    wide: true,
    marks: [
      { n: 1, target: 'header button[aria-label="حساب کاربری"]' },
      { n: 2, target: '[role="menuitem"][href$="/admin/forms"]', inset: true },
    ],
  },

  /*------ The list ------*/
  {
    id: "forms-list",
    url: "/admin/forms",
    // From the page's title down to the seeded forms; older test forms below them stay out of the picture.
    clip: ['main a[href$="/admin/articles"]', "h1", row("term-survey-1405")],
    pad: 8,
    wide: true,
    marks: [
      { n: 1, target: 'main button:has-text("فرم تازه")' },
      { n: 2, target: `${row("term-survey-1405")} td >> nth=0` },
      // The headers touch, so their boxes go inside them.
      { n: 3, target: 'thead th:has-text("وضعیت")', inset: true },
      { n: 4, target: 'thead th:has-text("زمان")', inset: true },
      // The number alone is too small for a box: the whole cell, with its number inside.
      { n: 5, target: `${row("term-survey-1405")} td >> nth=3`, inset: true },
      { n: 6, target: `${row("research-week-1405")} button:has-text("رونوشت")` },
    ],
  },
  {
    id: "forms-new",
    url: "/admin/forms",
    before: async (page) => {
      await openDialog('main button:has-text("فرم تازه")')(page);
      await page.fill("#form-slug", "library-survey-1405");
    },
    marks: [
      { n: 1, target: "#form-slug" },
      { n: 2, target: '[role="dialog"] button[type="submit"]' },
    ],
  },
  {
    id: "forms-duplicate",
    url: "/admin/forms",
    before: openDialog(`${row("research-week-1405")} button:has-text("رونوشت")`),
    marks: [
      { n: 1, target: "#form-slug" },
      { n: 2, target: '[role="dialog"] button[type="submit"]' },
    ],
  },

  /*------ What students see ------*/
  {
    id: "form-page",
    url: "/form/term-survey-1405",
    marks: [
      { n: 1, target: "main h1" },
      { n: 2, target: 'main p:has-text("باز است")' },
      { n: 3, target: 'main [data-slot="field"]:has-text("شماره دانشجویی")' },
    ],
  },
  {
    id: "form-page-send",
    url: "/form/term-survey-1405",
    before: async (page) => {
      await page.evaluate(() =>
        [...document.querySelectorAll("main button")]
          .find((button) => button.textContent?.includes("ارسال پاسخ‌ها"))
          ?.scrollIntoView({ block: "center" }),
      );
    },
    marks: [{ n: 1, target: 'main button:has-text("ارسال پاسخ‌ها")' }],
  },
  {
    id: "form-closed",
    url: "/form/research-week-1405",
    // The heading and the line under it, which says since when.
    marks: [{ n: 1, target: 'main div:has(> h2:has-text("این فرم بسته شده است"))' }],
  },
];
