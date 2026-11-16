// Slice 5: submitting a request's code. No model turns: the code is committed in each box by hand and a page document
// changed in its database, as an agent would. One request changes one page's code and goes to `main` as one commit
// after the checks in its box, then its waiting page is written; the other changes the stylesheet and goes as a PR,
// and its page, which needs code the site doesn't run, is refused as not live.
//
// It pushes to the supervisor's remote: run it against a throwaway one (CODE_REMOTE, a local bare repository, or
// GITHUB_REPO's test repository), never the real one. CHECK_REMOTE names a local bare remote to read the result from.
// It writes the local site's chemistry labs page, so that page's stored document is saved first and put back at the
// end, whatever happens.
//   CHECK_REMOTE=.tmp-claude/studio-remote.git node --env-file=.env tools/agent-supervisor/checks/push.mjs
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

import { Client } from "pg";

import { logger, newRequest, outDir, signIn } from "./lib.mjs";

const OUT = outDir("push");
const log = logger();
const results = {};
const PAGE_ID = "department-chem-labs";
const MARK = "(ویرایش آزمایشی درخواست کد)";
const REMOTE = process.env.CHECK_REMOTE;

/*===== The Page's Document, Kept to Put Back =====*/

const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows: originalRows } = await db.query("select content, updated_at from page_content where page_id = $1", [
  PAGE_ID,
]);
const original = originalRows[0] ?? null;
writeFileSync(`${OUT}/original.json`, JSON.stringify(original));

async function putBack() {
  if (original) {
    await db.query("update page_content set content = $2, updated_at = $3 where page_id = $1", [
      PAGE_ID,
      original.content,
      original.updated_at,
    ]);
  } else {
    await db.query("delete from page_content where page_id = $1", [PAGE_ID]);
  }
}

const liveLede = async () =>
  (await db.query("select content->'lede'->>'fa' as lede from page_content where page_id = $1", [PAGE_ID])).rows[0]
    ?.lede ?? null;

/*===== Helpers =====*/

const { browser, page } = await signIn();
const consoleErrors = [];
page.on("console", (message) => message.type() === "error" && consoleErrors.push(message.text().slice(0, 300)));
// The submit dialog, not a toast (which is a dialog too).
const dialog = page.locator(`[data-slot="dialog-content"]`);
const header = page.locator("header");

const remoteGit = (...args) => execFileSync("git", ["--git-dir", REMOTE, ...args], { encoding: "utf8" }).trim();

/** A new request whose box has checked its code out; returns its ids and a shell in its clone. */
async function boxedRequest() {
  const id = await newRequest(page);
  const { rows } = await db.query("select box_id from studio_chat where id = $1", [id]);
  const boxId = rows[0].box_id;
  const inBox = (script) =>
    execFileSync("docker", ["exec", "-u", "box", "-w", "/work/repo", `hut-box-${boxId}`, "sh", "-c", script], {
      encoding: "utf8",
    }).trim();
  for (let i = 0; i < 60; i++) {
    try {
      inBox("git rev-parse HEAD");
      break;
    } catch {
      await page.waitForTimeout(2000);
    }
  }
  return { id, boxId, inBox, base: inBox("git rev-parse HEAD") };
}

/** Changes the page's document in the box's own database, as the agent's content tools would. */
function changeBoxPage(boxId, sql) {
  execFileSync("docker", ["exec", "-i", "hut-studio-db", "psql", "-U", "postgres", "-d", `box_${boxId}`, "-X", "-q"], {
    input: sql,
    encoding: "utf8",
  });
}

/** Opens a dialog from the header's `button` until it shows `expected`, closed again on a miss. */
async function openDialog(button, expected, shot) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    await header.getByRole("button", { name: button }).click();
    const shown = await dialog
      .getByText(expected, { exact: false })
      .waitFor({ timeout: 90_000 })
      .then(() => true)
      .catch(() => false);
    if (shown) {
      await page.screenshot({ path: `${OUT}/${shot}.png` });
      return { attempt, text: await dialog.innerText() };
    }
    log("dialog attempt", attempt, (await dialog.innerText().catch(() => "(no dialog)")).slice(0, 300));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(5000);
  }
  throw new Error(`The dialog never showed «${expected}»`);
}

/** Sends the code from the open dialog and waits for the request's notice, up to 25 minutes (two builds may queue). */
async function sendCode(notice, shot) {
  const started = Date.now();
  await dialog.getByRole("button", { name: "ارسال کد" }).click();
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${OUT}/${shot}-sending.png` });
  const sendingShown = await page.getByText("در حال بررسی و ارسال کد", { exact: false }).first().isVisible();
  await page
    .getByText(notice, { exact: false })
    .first()
    .waitFor({ timeout: 25 * 60_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/${shot}-sent.png` });
  // The commit's or the PR's page on GitHub; none off GitHub.
  const link = page.getByRole("link", { name: "دیدن تغییر" });
  const url = (await link.count()) > 0 ? await link.getAttribute("href") : null;
  return { sendingShown, url, seconds: Math.round((Date.now() - started) / 1000) };
}

try {
  /*===== One Page's Code: a Commit on main =====*/
  const one = await boxedRequest();
  log("request 1", one.id, one.boxId, "base", one.base);
  one.inBox(
    `printf '\\n// A note from the push check.\\n' >> src/routes/about/about.tsx && git add -A && git commit -qm "agent's own commit"`,
  );
  changeBoxPage(
    one.boxId,
    `update page_content set content = jsonb_set(content, '{lede,fa}', to_jsonb((content->'lede'->>'fa') || ' ${MARK}')),
       updated_at = now() where page_id = '${PAGE_ID}';`,
  );
  results.commit = await openDialog("ثبت در سایت", "پس از گذشتن از آزمون‌های سایت", "01-commit-review");
  results.commit.listsWaitingPage = results.commit.text.includes("محتوای تازه‌ی آن‌ها وقتی نوشته می‌شود");
  Object.assign(results.commit, await sendCode("به سایت فرستاده شد", "02-commit"));
  results.commit.siteBeforeWrite = (await liveLede())?.includes(MARK) ?? false;
  if (REMOTE) {
    const [sha, parent, author, subject] = remoteGit("log", "-1", "--format=%H%n%P%n%an <%ae>%n%s", "main").split("\n");
    results.commit.remote = {
      sha,
      parentIsBase: parent === one.base,
      author,
      subject,
      files: remoteGit("diff", "--name-only", one.base, sha).split("\n"),
    };
  }

  // The site runs this code already (it's a comment), so its page is written now.
  results.commit.write = await openDialog("نوشتن صفحه‌ها", "نسخه‌ی پیشین هر کدام نگه داشته می‌شود", "03-write-review");
  await dialog.getByRole("button", { name: "نوشتن صفحه‌ها" }).click();
  await page.getByText("ثبت شد: تغییرها در سایت هستند.").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/04-written.png` });
  results.commit.siteAfterWrite = (await liveLede())?.includes(MARK) ?? false;
  results.commit.writeButtonGone = (await header.getByRole("button", { name: "نوشتن صفحه‌ها" }).count()) === 0;

  /*===== A Page and the Stylesheet: a PR, and a Page That Needs Code Not Live =====*/
  // One page (+1) and shared code (+2) reach the threshold (3).
  const two = await boxedRequest();
  log("request 2", two.id, two.boxId, "base", two.base);
  two.inBox(
    `printf '\\n// A note from the push check.\\n' >> src/routes/about/about.tsx && printf '\\n/* A note from the push check. */\\n' >> src/styles.css && git add -A && git commit -qm "styles"`,
  );
  // A field the live schema doesn't know: the new code would add it, so the page must wait.
  changeBoxPage(
    two.boxId,
    `update page_content set content = content || '{"studioCheckField": "x"}'::jsonb, updated_at = now()
       where page_id = '${PAGE_ID}';`,
  );
  results.pr = await openDialog("ثبت در سایت", "منتظر بازبینی ما", "05-pr-review");
  results.pr.warnsShared = results.pr.text.includes("صفحه‌های دیگر هم از آن استفاده می‌کنند");
  Object.assign(results.pr, await sendCode("برای بازبینی ما فرستاده شد", "06-pr"));
  if (REMOTE) {
    const branch = `studio/${two.boxId}`;
    const [sha, parent] = remoteGit("log", "-1", "--format=%H%n%P", branch).split("\n");
    results.pr.remote = {
      branch,
      parentIsBase: parent === two.base,
      files: remoteGit("diff", "--name-only", two.base, sha).split("\n"),
      mainUnchanged: remoteGit("rev-parse", "main") === results.commit.remote?.sha,
    };
  }
  const before = await liveLede();
  await openDialog("نوشتن صفحه‌ها", "نسخه‌ی پیشین هر کدام نگه داشته می‌شود", "07-not-live-review");
  await dialog.getByRole("button", { name: "نوشتن صفحه‌ها" }).click();
  results.pr.notLiveShown = await page
    .getByText("به کد این درخواست نیاز دارد", { exact: false })
    .first()
    .waitFor({ timeout: 60_000 })
    .then(() => true)
    .catch(() => false);
  await page.screenshot({ path: `${OUT}/08-not-live.png` });
  const { rows } = await db.query("select content ? 'studioCheckField' as has from page_content where page_id = $1", [
    PAGE_ID,
  ]);
  results.pr.siteUnchanged = (await liveLede()) === before && rows[0]?.has === false;
} finally {
  await putBack();
  results.pageRestored = true;
  results.consoleErrors = consoleErrors;
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await db.end();
  await browser.close();
}
