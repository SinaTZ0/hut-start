// Deletes every request in the LOCAL studio, with its box and its box's database, through the page as the admin would.
// For after a check; never point it at the server.
//   node --env-file=.env tools/agent-supervisor/checks/cleanup.mjs
import { signIn } from "./lib.mjs";

const { browser, page } = await signIn({ viewport: { width: 1440, height: 900 } });
await page.waitForTimeout(1000);
const rows = page.locator('a[href*="/admin/studio/"]');
console.log("requests", await rows.count());
while (await rows.count()) {
  await rows.first().click();
  await page.locator("header").getByRole("button", { name: "حذف" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "حذف" }).click();
  await page.waitForURL((url) => url.pathname === "/admin/studio");
  await page.waitForTimeout(1000);
}
console.log("left", await rows.count());
await browser.close();
