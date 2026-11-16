// Slices 2 and 3 in one request: the preview in its sandboxed frame (phone, desktop, English through the site's own
// switch), a content change the agent saves showing in it, the history the same after a reload, look --person drawn
// in this tab, a compile error over the preview, the divider in RTL, Select area, and rename. Two model turns
// (DeepSeek Flash), about 6 minutes. Writes results.json and screenshots for report.mjs.
//   node --env-file=.env tools/agent-supervisor/checks/studio.mjs
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

import { Client } from "pg";

import { logger, newRequest, outDir, sendAndWait, signIn } from "./lib.mjs";

const OUT = outDir("studio");
const log = logger();
const results = {};
const { browser, page } = await signIn();
const consoleErrors = [];
page.on("console", (message) => message.type() === "error" && consoleErrors.push(message.text().slice(0, 300)));
page.on("pageerror", (error) => consoleErrors.push(`pageerror: ${error.message.slice(0, 300)}`));

/*------ New Request, Preview Live ------*/
const id = await newRequest(page);
log("request", id);
const preview = page.getByRole("region", { name: "پیش‌نمایش" });
await preview.getByText("زنده", { exact: true }).waitFor({ timeout: 180_000 });
const frame = page.frameLocator('iframe[title="پیش‌نمایش صفحه"]');
const inner = () => page.frames().find((each) => each !== page.mainFrame() && /\/\/p-[a-z2-7]{26}\./.test(each.url()));
await frame.locator("header").first().waitFor({ timeout: 120_000 });
await page.waitForTimeout(3000);
results.sandbox = await page.locator('iframe[title="پیش‌نمایش صفحه"]').getAttribute("sandbox");
results.frameOrigin = await inner().evaluate(() => self.origin);
await page.screenshot({ path: `${OUT}/01-preview.png` });

/*------ A Page, a Phone, English ------*/
await inner().evaluate(() => (location.href = "/offices/central-lab"));
// A cold dev server compiles the route first.
await frame.locator("h1", { hasText: "آزمایشگاه مرکزی" }).waitFor({ timeout: 180_000 });
await preview.getByRole("button", { name: "تلفن همراه" }).click();
await page.waitForTimeout(2000);
await page.screenshot({ path: `${OUT}/02-phone.png` });
await preview.getByRole("button", { name: "رایانه" }).click();
// Clicked through the DOM: in a scaled device frame the header's controls overlap for Playwright's pointer.
await inner().evaluate(() => document.querySelector('a[hreflang="en"]').click());
for (let i = 0; i < 40 && !inner().url().includes("/en/"); i++) await page.waitForTimeout(500);
await page.waitForTimeout(3000);
results.englishUrl = inner().url();
await page.screenshot({ path: `${OUT}/03-english.png` });
await inner().evaluate(() => document.querySelector('a[hreflang="fa"]').click());
for (let i = 0; i < 40 && inner().url().includes("/en/"); i++) await page.waitForTimeout(500);
await preview.getByRole("button", { name: "تلفن همراه" }).click();
await page.waitForTimeout(3000);

/*------ A Content Change ------*/
const NEW_SENTENCE = "آزمون و تحلیل نمونه‌ها";
const before = await inner().evaluate(() => document.querySelector("main")?.innerText ?? "");
await page.screenshot({ path: `${OUT}/04-before.png` });
const answer = await sendAndWait(
  page,
  "در صفحه «آزمایشگاه مرکزی» (/offices/central-lab)، جمله‌ی اول متن معرفی را به این تغییر بده: «آزمایشگاه مرکزی دانشگاه صنعتی همدان، آزمون و تحلیل نمونه‌ها را برای پژوهشگران دانشگاه و صنعت انجام می‌دهد.» بقیه متن را دست نزن.",
);
await page.waitForTimeout(5000);
const after = await inner().evaluate(() => document.querySelector("main")?.innerText ?? "");
results.changeWasNew = !before.includes(NEW_SENTENCE);
results.changeShown = after.includes(NEW_SENTENCE);
results.frameStillOn = inner().url();
await page.screenshot({ path: `${OUT}/05-after.png` });
log("content change shown:", results.changeShown);

/*------ History After a Reload ------*/
await page.reload({ waitUntil: "load" });
await page.locator("[data-slot=message-content]").last().waitFor({ timeout: 30_000 });
results.sameAfterReload = (await page.locator("[data-slot=message-content]").last().innerText()) === answer;

/*------ look --person ------*/
const posted = [];
page.on("request", (request) => request.url().includes("/rpc/studio/lookResult") && posted.push(Date.now()));
results.lookAnswer = await sendAndWait(
  page,
  "با دستور look --person صفحه‌ی /offices/central-lab را در مرورگر من به اندازه‌ی تلفن ببین و فقط بگو در تصویرها چه می‌بینی. چیزی را تغییر نده.",
);
results.lookResultsPosted = posted.length;
await page.screenshot({ path: `${OUT}/06-look.png` });

/*------ Compile Error ------*/
const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows } = await db.query("select box_id from studio_chat where id = $1", [id]);
await db.end();
const box = `hut-box-${rows[0].box_id}`;
const file = "src/routes/offices_central-lab/offices-central-lab.tsx";
execFileSync("docker", [
  "exec",
  "-u",
  "box",
  box,
  "sh",
  "-c",
  `printf '\\nexport const broken = ;\\n' >> /work/repo/${file}`,
]);
await preview
  .getByText("خطای ساخت", { exact: true })
  .waitFor({ timeout: 60_000 })
  .catch(() => log("no build error"));
await page.waitForTimeout(1500);
results.buildErrorShown = await preview.getByRole("alert").isVisible();
await page.screenshot({ path: `${OUT}/07-build-error.png` });
execFileSync("docker", ["exec", "-u", "box", box, "git", "-C", "/work/repo", "checkout", "--", file]);
await preview
  .getByText("زنده", { exact: true })
  .waitFor({ timeout: 60_000 })
  .catch(() => log("not live again"));
await page.waitForTimeout(1500);
results.buildErrorGone = !(await preview.getByRole("alert").isVisible());

/*------ Divider in RTL ------*/
const chat = page.getByRole("region", { name: "گفت‌وگو" });
const widthBefore = (await chat.boundingBox()).width;
const handle = await page.locator("[data-slot=resizable-handle]").boundingBox();
await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
await page.mouse.down();
// In RTL the chat is on the right: dragging the divider left widens it.
await page.mouse.move(handle.x - 150, handle.y + handle.height / 2, { steps: 10 });
await page.mouse.up();
results.chatWiderAfterDragLeft = (await chat.boundingBox()).width > widthBefore;

/*------ Select Area ------*/
await preview.getByRole("button", { name: "انتخاب بخشی از صفحه برای پیوست" }).click();
const overlay = page.getByRole("button", { name: "انتخاب بخشی از پیش‌نمایش" });
await overlay.waitFor({ timeout: 15_000 });
const area = await overlay.boundingBox();
await page.mouse.move(area.x + 40, area.y + 120);
await page.mouse.down();
await page.mouse.move(area.x + area.width - 40, area.y + 400, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(1500);
results.screenshotAttached = await page.getByText("تصویر پیش‌نمایش", { exact: true }).isVisible();
await page.screenshot({ path: `${OUT}/08-attached.png` });

/*------ Rename ------*/
const row = page.locator(`[data-slot=sidebar-menu-item]:has(a[href*="${id}"])`);
await row.hover();
await row.locator("[data-sidebar=menu-action]").click();
await page.getByRole("menuitem", { name: "تغییر نام" }).click();
const input = page.getByRole("textbox", { name: "نام درخواست" });
await input.fill("جمله‌ی اول آزمایشگاه مرکزی");
await input.press("Enter");
results.renamed = await page
  .locator("h1", { hasText: "جمله‌ی اول آزمایشگاه مرکزی" })
  .waitFor({ timeout: 10_000 })
  .then(
    () => true,
    () => false,
  );

results.consoleErrors = consoleErrors;
writeFileSync(`${OUT}/results.json`, JSON.stringify({ id, ...results }, null, 2));
console.log(JSON.stringify({ id, ...results, consoleErrors: consoleErrors.length }, null, 2));
await browser.close();
