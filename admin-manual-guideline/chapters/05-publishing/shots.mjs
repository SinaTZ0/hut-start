/*===== Chapter 5: Publishing an Article =====*/
// The screenshots of chapter 5, taken by `tools/shoot.mjs`. Each mark's number is the one the chapter's text refers to
// with `{n}`. Run with `--env-file=.env` so the seeded admin's password is at hand. Each one shows the window, so he can
// tell where on the page the marked part is. It needs written articles in every state: a complete draft (the
// summer-term notice), a half-written notice, one scheduled, one published, one published with edits, and one whose
// scheduled time came while it was incomplete. No shot presses a button that changes an article.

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

/** The first written article that `pick` accepts, from the list's own data. */
async function findDraft(page, pick) {
  const response = await page.request.post(new URL("/rpc/articleDraft/list", page.url()).href, { data: {} });
  const { json: drafts } = await response.json();
  const draft = drafts.find(pick);
  if (!draft) throw new Error("No such article in the list");
  return draft;
}

/** Opens a draft's writing page; a reload rather than a client-side arrival, whose page fade getAnimations() can't see. */
async function openDraft(page, pick, suffix = "") {
  const draft = await findDraft(page, pick);
  await page.goto(new URL(`/admin/articles/${draft.id}${suffix}`, page.url()).href, { waitUntil: "networkidle" });
}

const RICH = (draft) => draft.state === "draft" && draft.title.startsWith("اطلاعیه برگزاری ترم تابستان");
const HALF = (draft) => draft.state === "draft" && draft.title.startsWith("اطلاعیه مهم");
const MISSED = (draft) => draft.publishMissedAt !== null;
const inState = (state) => (draft) => draft.state === state;

const TOP = "header.sticky";
const button = (label) => `button:has-text("${label}")`;
const POPUP = '[data-slot="popover-content"]';

/** Opens a top-bar button's popup. */
async function openPopup(page, label) {
  await page.click(`${TOP} ${button(label)}`);
  await page.locator(POPUP).waitFor();
}

export const shots = [
  /*------ Publishing ------*/
  {
    id: "publish-missing",
    url: "/",
    before: async (page) => {
      await signIn(page);
      await openDraft(page, HALF);
      await openPopup(page, "انتشار");
    },
    marks: [
      { n: 1, target: `${TOP} ${button("انتشار")}` },
      { n: 2, target: `${POPUP} ul` },
      { n: 3, target: `${POPUP} ul button >> nth=0` },
      { n: 4, target: `${POPUP} > button` },
    ],
  },
  {
    id: "publish-ready",
    url: "/admin/articles",
    before: async (page) => {
      await openDraft(page, RICH);
      await openPopup(page, "انتشار");
    },
    marks: [{ n: 1, target: `${POPUP} > button` }],
  },
  {
    id: "preview",
    url: "/admin/articles",
    before: (page) => openDraft(page, RICH, "/preview"),
    marks: [
      { n: 1, target: 'div.sticky:has(button:has-text("بستن پیش‌نمایش"))' },
      { n: 2, target: button("بستن پیش‌نمایش") },
    ],
  },

  /*------ Scheduling ------*/
  {
    id: "schedule",
    url: "/admin/articles",
    before: async (page) => {
      await openDraft(page, RICH);
      await openPopup(page, "زمان‌بندی");
    },
    marks: [
      { n: 1, target: `${POPUP} div.grid:has(> div > [aria-label="ماه قبل"])` },
      { n: 2, target: `${POPUP} div[dir="ltr"]` },
      { n: 3, target: `${POPUP} > button` },
    ],
  },
  {
    id: "scheduled",
    url: "/admin/articles",
    before: (page) => openDraft(page, inState("scheduled")),
    marks: [
      { n: 1, target: `${TOP} + p` },
      { n: 2, target: `${TOP} ${button("تغییر زمان")}` },
      { n: 3, target: `${TOP} ${button("انتشار فوری")}` },
      { n: 4, target: button("لغو زمان‌بندی") },
    ],
  },
  {
    id: "missed",
    url: "/admin/articles",
    before: (page) => openDraft(page, MISSED),
    marks: [{ n: 1, target: `${TOP} + p` }],
  },

  /*------ On the site ------*/
  {
    id: "changed",
    url: "/admin/articles",
    before: (page) => openDraft(page, inState("changed")),
    marks: [
      { n: 1, target: `${TOP} + p` },
      { n: 2, target: `${TOP} a:has-text("مشاهده در سایت")` },
      { n: 3, target: `${TOP} ${button("انتشار تغییرات")}` },
      { n: 4, target: button("دور ریختن تغییرات") },
      { n: 5, target: `aside ${button("برداشتن از سایت")}` },
    ],
  },
  {
    id: "unpublish-confirm",
    url: "/admin/articles",
    before: async (page) => {
      await openDraft(page, inState("published"));
      await page.click(`aside ${button("برداشتن از سایت")}`);
      await page.locator('[role="dialog"]').waitFor();
    },
    marks: [
      { n: 1, target: '[role="dialog"] h2' },
      { n: 2, target: `[role="dialog"] ${button("برداشتن از سایت")}` },
      { n: 3, target: `[role="dialog"] ${button("انصراف")}` },
    ],
  },
];
