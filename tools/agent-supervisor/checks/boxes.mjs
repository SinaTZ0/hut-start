// Slice 1: a request made on /admin/studio starts a box; stopping, starting and deleting it there match the
// supervisor's GET /boxes. No model calls.
//   node --env-file=.env tools/agent-supervisor/checks/boxes.mjs
import { APP, logger, newRequest, outDir, signIn, supervisorBoxes } from "./lib.mjs";

const OUT = outDir("boxes");
const log = logger();
const { browser, page } = await signIn({ viewport: { width: 1440, height: 900 } });
const results = {};

const before = new Set((await supervisorBoxes()).map((box) => box.id));
const id = await newRequest(page);
const made = (await supervisorBoxes()).find((box) => !before.has(box.id));
log("request", id, "box", made?.id, made?.state);
results.made = made?.state;
await page.screenshot({ path: `${OUT}/01-running.png` });

/*------ Stop, Start ------*/
await page.locator("header").getByRole("button", { name: "توقف" }).click();
await page.locator("header").getByText("متوقف", { exact: true }).waitFor({ timeout: 60_000 });
results.stopped = (await supervisorBoxes()).find((box) => box.id === made?.id)?.state;
await page.screenshot({ path: `${OUT}/02-stopped.png` });
await page.getByRole("button", { name: "راه‌اندازی" }).click();
await page.locator("header").getByText("آماده", { exact: true }).waitFor({ timeout: 60_000 });
results.started = (await supervisorBoxes()).find((box) => box.id === made?.id)?.state;

/*------ English ------*/
await page.goto(`${APP}/en/admin/studio/${id}`, { waitUntil: "load" });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${OUT}/03-english.png` });
await page.goto(`${APP}/admin/studio/${id}`, { waitUntil: "load" });
// Hydrated before the click: a button clicked earlier does nothing.
await page.locator("header").getByText("آماده", { exact: true }).waitFor();
await page.waitForTimeout(2000);

/*------ Delete ------*/
await page.locator("header").getByRole("button", { name: "حذف" }).click();
await page.getByRole("dialog").getByRole("button", { name: "حذف" }).click();
await page.waitForURL((url) => url.pathname === "/admin/studio");
results.deletedBoxGone = !(await supervisorBoxes()).some((box) => box.id === made?.id);
await page.screenshot({ path: `${OUT}/04-deleted.png` });

console.log(JSON.stringify(results, null, 2));
await browser.close();
