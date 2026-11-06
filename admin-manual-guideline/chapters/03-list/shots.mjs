/*===== Chapter 3: The Articles List =====*/
// The screenshots of chapter 2, taken by `tools/shoot.mjs`. Each mark's number is the one the chapter's text refers to
// with `{n}`. Run with `--env-file=.env` so the seeded admin's password is at hand. The list needs written articles in
// every state; on an empty site, write a few first. Each one shows the window, or a band of it across its whole width,
// so he can tell where on the page the marked part is.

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

/** A row of the list, by the state its badge names. */
const row = (state) => `tbody tr:has([data-slot="badge"]:text-is("${state}"))`;

export const shots = [
  {
    id: "articles-list",
    url: "/",
    before: signIn,
    clip: ["h1", 'main a[href="/"]', "table"],
    wide: true,
    marks: [
      { n: 1, target: 'main button:has-text("مطلب تازه")' },
      { n: 2, target: `${row("منتشرشده")} a` },
      // The two headers touch, so their boxes go inside them.
      { n: 3, target: 'thead th:has-text("وضعیت")', inset: true },
      { n: 4, target: 'thead th:has-text("تاریخ")', inset: true },
    ],
  },
  {
    id: "articles-missed",
    url: "/admin/articles",
    // The list's headers down to that row.
    clip: ["thead", 'tbody tr:has-text("منتشر نشد")'],
    wide: true,
    marks: [{ n: 1, target: 'tbody td:has-text("منتشر نشد")' }],
  },
  {
    id: "article-edit-button",
    url: "/admin/articles",
    // The published article's own page on the site, where an admin gets a way back to its writing page.
    before: async (page) => {
      const response = await page.request.post(new URL("/rpc/articleDraft/list", page.url()).href, { data: {} });
      const { json: drafts } = await response.json();
      const live = drafts.find((draft) => draft.state === "published");
      await page.goto(new URL(`/articles/${live.pageId}`, page.url()).href, { waitUntil: "networkidle" });
      await page.locator('a:has-text("ویرایش صفحه")').waitFor();
    },
    marks: [{ n: 1, target: 'a:has-text("ویرایش صفحه")' }],
  },
];
