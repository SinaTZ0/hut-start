// Slice 5's first part: the submit dialog reads a request's code from the supervisor's own diff of the box's branch
// against the commit the box was made from, and says what the gate decided. No model turns: the code is committed in
// the box by hand, the way an agent committing by itself would, and `main` is moved to hide it. Then a stopped box is
// asked again (the supervisor starts it).
//   node --env-file=.env tools/agent-supervisor/checks/code.mjs
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

import { Client } from "pg";

import { logger, newRequest, outDir, signIn } from "./lib.mjs";

const OUT = outDir("code");
const log = logger();
const results = {};

const { browser, page } = await signIn();
const id = await newRequest(page);
const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows } = await db.query("select box_id from studio_chat where id = $1", [id]);
await db.end();
const box = `hut-box-${rows[0].box_id}`;
log("request", id, box);

/** Runs a shell line in the box's clone as the box's user, as the agent would. */
const inBox = (script) =>
  execFileSync("docker", ["exec", "-u", "box", "-w", "/work/repo", box, "sh", "-c", script], { encoding: "utf8" });

// The bridge checks the code out on its first boot: wait for its clone.
for (let i = 0; i < 60; i++) {
  try {
    inBox("git rev-parse HEAD");
    break;
  } catch {
    await page.waitForTimeout(2000);
  }
}

const dialog = page.getByRole("dialog");

/** Opens the submit dialog until it shows `expected`, then returns its text. */
async function review(expected, shot) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    await page.locator("header").getByRole("button", { name: "ثبت در سایت" }).click();
    const shown = await dialog
      .getByText(expected, { exact: false })
      .waitFor({ timeout: 90_000 })
      .then(() => true)
      .catch(() => false);
    if (shown) {
      const text = await dialog.innerText();
      await page.screenshot({ path: `${OUT}/${shot}.png` });
      await page.keyboard.press("Escape");
      await page.waitForTimeout(1000);
      return { attempt, text };
    }
    log("review attempt", attempt, (await dialog.innerText().catch(() => "(no dialog)")).slice(0, 300));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(5000);
  }
  throw new Error(`The submit dialog never showed «${expected}»`);
}

/*------ One Page's Code, Committed by the "Agent", main Moved to Hide It ------*/
inBox(
  `printf '\\n// A note from the check.\\n' >> src/routes/about/about.tsx && git add -A && git commit -qm "agent's own commit" && git update-ref refs/heads/main HEAD`,
);
results.onePage = await review("پس از گذشتن از آزمون‌های سایت", "01-one-page");
results.onePage.saysCommit = results.onePage.text.includes("یکجا در سایت قرار می‌گیرد");
results.onePage.listsFile = results.onePage.text.includes("src/routes/about/about.tsx");

/*------ The Stylesheet: Shared, so a PR ------*/
inBox(`printf '\\n/* A note from the check. */\\n' >> src/styles.css && git add -A && git commit -qm "styles"`);
results.shared = await review("منتظر بازبینی ما", "02-shared");
results.shared.warnsShared = results.shared.text.includes("صفحه‌های دیگر هم از آن استفاده می‌کنند");

/*------ A Stopped Box Is Started to Read It ------*/
await page.locator("header").getByRole("button", { name: "توقف" }).click();
await page.locator("header").getByText("متوقف", { exact: true }).waitFor({ timeout: 60_000 });
results.afterStop = await review("منتظر بازبینی ما", "03-after-stop");

writeFileSync(`${OUT}/results.json`, JSON.stringify({ request: id, ...results }, null, 2));
console.log(JSON.stringify(results, null, 2));
await browser.close();
