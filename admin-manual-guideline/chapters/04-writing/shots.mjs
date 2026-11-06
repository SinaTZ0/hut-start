/*===== Chapter 4: Writing an Article =====*/
// The screenshots of chapter 4, taken by `tools/shoot.mjs`. Each mark's number is the one the chapter's text refers to
// with `{n}`. Run with `--env-file=.env` so the seeded admin's password is at hand. Each one shows the window, or a band
// of it across its whole width, so he can tell where on the page the marked part is. It needs a complete written draft
// with every kind of block in it: a photo, a photo set, a table and a file (the summer-term notice, on the local copy).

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
  await page.waitForURL((url) => url.pathname === "/admin/articles");
}

/** Opens the writing page of the draft whose title starts with `title`, found through the list. */
async function openDraft(page, title) {
  const response = await page.request.post(new URL("/rpc/articleDraft/list", page.url()).href, { data: {} });
  const { json: drafts } = await response.json();
  const draft = drafts.find((one) => one.title.startsWith(title) && one.state === "draft");
  if (!draft) throw new Error(`No draft titled ${title}…`);
  // A reload rather than a client-side arrival: that plays the router's page fade, which getAnimations() can't see.
  await page.goto(new URL(`/admin/articles/${draft.id}`, page.url()).href, { waitUntil: "networkidle" });
  await page.locator(BODY).waitFor();
}

/** The Persian body; the English one is on the page too, hidden. */
const BODY = '.ProseMirror[aria-label="متن مطلب را اینجا بنویسید…"]';

const RICH = "اطلاعیه برگزاری ترم تابستان";
const open = (page) => openDraft(page, RICH);

/** Puts `selector` in the middle of the window. */
const centre = (page, selector) =>
  page
    .locator(selector)
    .first()
    .evaluate((element) => element.scrollIntoView({ block: "center" }));

const TOOLBAR = '[role="toolbar"][aria-label="ابزار نوشتن"]';
const BLOCK_BAR = '[role="toolbar"][aria-label="ابزارهای این بخش"]';
const tool = (label) => `${TOOLBAR} button:has-text("${label}")`;
const iconTool = (label) => `${TOOLBAR} [aria-label="${label}"]`;

export const shots = [
  /*------ The page ------*/
  {
    id: "writer-page",
    url: "/",
    before: async (page) => {
      await signIn(page);
      await open(page);
    },
    marks: [
      { n: 1, target: "#article-title" },
      { n: 2, target: "#article-summary" },
      { n: 3, target: TOOLBAR },
      { n: 4, target: "aside:has(#article-kind)" },
      { n: 5, target: 'header span[aria-live="polite"]' },
    ],
  },
  {
    id: "writer-settings",
    url: "/admin/articles",
    before: open,
    marks: [
      { n: 1, target: "#article-kind" },
      { n: 2, target: "#article-category" },
      { n: 3, target: "#article-cover" },
      { n: 4, target: "#article-source" },
    ],
  },

  /*------ The toolbar ------*/
  {
    id: "writer-toolbar",
    url: "/admin/articles",
    before: open,
    // The writing column, from the top bar down to the first lines under the toolbar. Not the whole width: ten numbers
    // on small buttons would cover them once the picture is shrunk to the manual's column.
    clip: ['header a:has-text("مطالب")', TOOLBAR, `${BODY} > :first-child`],
    marks: [
      { n: 1, target: iconTool("پررنگ") },
      { n: 2, target: iconTool("پیوند") },
      { n: 3, target: tool("تیتر") },
      { n: 4, target: tool("زیرتیتر") },
      { n: 5, target: iconTool("فهرست نقطه‌ای") },
      { n: 6, target: iconTool("فهرست شماره‌دار") },
      { n: 7, target: tool("جدول") },
      { n: 8, target: `${TOOLBAR} button:text-is("عکس")` },
      { n: 9, target: tool("مجموعه عکس") },
      { n: 10, target: tool("فایل") },
    ],
  },

  /*------ Blocks ------*/
  {
    id: "writer-photo",
    url: "/admin/articles",
    before: async (page) => {
      await open(page);
      await centre(page, `${BODY} img`);
      // On the photo's frame, which takes the click for it.
      await page.click(`${BODY} [data-node-view-wrapper]:has(> img) >> nth=0`);
      await page.locator(BLOCK_BAR).waitFor();
    },
    // The writing column only, from the toolbar to the block: the bar's buttons are small, and at the whole width the
    // numbers would cover them once the picture is shrunk to the manual's column.
    clip: [TOOLBAR, BLOCK_BAR, `${BODY} [data-node-view-wrapper]:has(> img)`],
    marks: [
      { n: 1, target: `${BLOCK_BAR} [aria-label="بالا"]` },
      { n: 2, target: `${BLOCK_BAR} input` },
      { n: 3, target: `${BLOCK_BAR} button:has-text("تعویض")` },
      { n: 4, target: `${BLOCK_BAR} [aria-label="حذف"]` },
    ],
  },
  {
    id: "writer-table",
    url: "/admin/articles",
    before: async (page) => {
      await open(page);
      await centre(page, `${BODY} table`);
      await page.click(`${BODY} table td >> nth=0`);
      await page.locator(BLOCK_BAR).waitFor();
    },
    // The writing column only, from the toolbar to the block: the bar's buttons are small, and at the whole width the
    // numbers would cover them once the picture is shrunk to the manual's column.
    clip: [TOOLBAR, BLOCK_BAR, `${BODY} table`],
    marks: [
      { n: 1, target: `${BLOCK_BAR} button:has-text("ردیف") >> nth=0` },
      { n: 2, target: `${BLOCK_BAR} button:has-text("ستون") >> nth=0` },
      { n: 3, target: `${BLOCK_BAR} button:has-text("حذف ردیف")` },
      { n: 4, target: `${BLOCK_BAR} button:has-text("حذف ستون")` },
    ],
  },
  {
    id: "writer-gallery",
    url: "/admin/articles",
    before: async (page) => {
      await open(page);
      await centre(page, `${BODY} button:has-text("افزودن عکس")`);
      // On the set's heading, which selects the set without opening a photo.
      await page.click(`${BODY} p:has-text("تصاویر")`);
      await page.locator(BLOCK_BAR).waitFor();
      // A photo's own buttons show on hover or focus; the pointer is parked in a corner for the picture, so focus.
      await page.focus(`${BODY} [aria-label="حذف این عکس"] >> nth=1`);
    },
    marks: [
      { n: 1, target: `${BODY} button:has-text("افزودن عکس")` },
      { n: 2, target: `${BODY} input[aria-label="توضیح عکس برای کسی که آن را نمی‌بیند"] >> nth=0` },
      { n: 3, target: `${BODY} [aria-label="حذف این عکس"] >> nth=1` },
      { n: 4, target: `${BODY} [aria-label="جلوتر بردن این عکس"] >> nth=0` },
      { n: 5, target: BLOCK_BAR },
    ],
  },
  {
    id: "writer-file",
    url: "/admin/articles",
    before: async (page) => {
      await open(page);
      await centre(page, `${BODY} p:has-text("پیوست‌ها")`);
      await page.click(`${BODY} :text("PDF") >> nth=0`);
      await page.locator(BLOCK_BAR).waitFor();
    },
    // The writing column only, from the toolbar to the block: the bar's buttons are small, and at the whole width the
    // numbers would cover them once the picture is shrunk to the manual's column.
    clip: [TOOLBAR, BLOCK_BAR, `${BODY} [data-node-view-wrapper]:has-text("پیوست‌ها")`],
    marks: [
      { n: 1, target: `${BLOCK_BAR} input` },
      { n: 2, target: `${BLOCK_BAR} button:has-text("تعویض")` },
    ],
  },

  /*------ English ------*/
  {
    id: "writer-english",
    url: "/admin/articles",
    before: async (page) => {
      await open(page);
      await page.click('[role="tab"]:has-text("English")');
      await page.locator('button:has-text("نوشتن نسخه انگلیسی")').waitFor();
    },
    marks: [
      { n: 1, target: '[role="tab"]:has-text("English")' },
      { n: 2, target: 'button:has-text("نوشتن نسخه انگلیسی")' },
      { n: 3, target: 'button:has-text("رونوشت از فارسی")' },
    ],
  },
];
