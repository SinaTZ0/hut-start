// Slice 4, submit content only: a lab added in a request is on the local site after submit, and a page edited in edit
// mode meanwhile is offered to choose. One model turn (DeepSeek Flash). It writes to the local site's chemistry labs
// page, so that page's stored document is saved first and put back at the end, whatever happens.
//   node --env-file=.env tools/agent-supervisor/checks/submit.mjs
import { writeFileSync } from "node:fs";

import { Client } from "pg";

import { APP, logger, newRequest, outDir, sendAndWait, signIn } from "./lib.mjs";

const OUT = outDir("submit");
const log = logger();
const results = {};
const PAGE_ID = "department-chem-labs";
const PAGE_PATH = "/departments/chem/labs";
const LAB = "آزمایشگاه نانوفناوری";
const EDIT_MARK = "ویرایش هم‌زمان در حالت ویرایش";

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
    // The check's own row: the page had none stored before it.
    await db.query("delete from page_content where page_id = $1", [PAGE_ID]);
  }
}

const { browser, page } = await signIn();
const consoleErrors = [];
page.on("console", (message) => message.type() === "error" && consoleErrors.push(message.text().slice(0, 300)));

const dialog = page.getByRole("dialog");

/**
 * Opens the submit dialog until it shows `expected`. Right after a box is made or a turn ends, the review can say the
 * agent is still busy while its last events are stored: that's closed and asked again.
 */
async function openReview(expected) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    await page.locator("header").getByRole("button", { name: "ثبت در سایت" }).click();
    const shown = await dialog
      .getByText(expected, { exact: false })
      .waitFor({ timeout: 30_000 })
      .then(() => true)
      .catch(() => false);
    if (shown) return attempt;
    log("review attempt", attempt, (await dialog.innerText().catch(() => "(no dialog)")).slice(0, 300));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(5000);
  }
  throw new Error(`The submit dialog never showed «${expected}»`);
}

/** The live page's text, as a visitor gets it. */
async function liveText() {
  const visitor = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await visitor.goto(`${APP}${PAGE_PATH}`, { waitUntil: "networkidle" });
  const text = await visitor.locator("main").innerText();
  return { visitor, text };
}

try {
  /*===== Before =====*/
  {
    const { visitor, text } = await liveText();
    results.labOnSiteBefore = text.includes(LAB);
    await visitor.screenshot({ path: `${OUT}/01-site-before.png`, fullPage: true });
    await visitor.close();
  }

  const id = await newRequest(page);
  log("request", id);
  results.request = id;
  const { rows: chatRows } = await db.query("select page_dates from studio_chat where id = $1", [id]);
  results.pageDatesRecorded = Object.keys(chatRows[0]?.page_dates ?? {}).length;

  /*------ Nothing to Submit Yet ------*/
  results.nothingBeforeTurn = { shownOnAttempt: await openReview("چیزی برای ثبت نیست") };
  await page.screenshot({ path: `${OUT}/02-nothing-yet.png` });
  await page.keyboard.press("Escape");

  /*===== The Request: a Lab Added =====*/
  const answer = await sendAndWait(
    page,
    `در صفحه‌ی «آزمایشگاه‌های مهندسی شیمی» (${PAGE_PATH}) یک آزمایشگاه تازه اضافه کن: «${LAB}»، با توضیح «ساخت و بررسی نانوذرات برای پروژه‌های کارشناسی ارشد» و دو تجهیز: «دستگاه همگن‌ساز فراصوتی» و «سانتریفیوژ دور بالا».`,
  );
  log("answer", answer.slice(0, 300));
  results.answer = answer;
  const frame = page.frameLocator('iframe[title="پیش‌نمایش صفحه"]');
  await frame
    .getByText(LAB)
    .first()
    .waitFor({ timeout: 60_000 })
    .catch(() => undefined);
  await page.screenshot({ path: `${OUT}/03-request-preview.png` });

  /*===== Meanwhile, Edit Mode Changes the Same Page =====*/
  // Edit mode's own save (`page.set`), as the admin's browser sends it from the page.
  const before = await db.query("select content->'lede'->>'fa' as lede from page_content where page_id = $1", [
    PAGE_ID,
  ]);
  const lede = before.rows[0]?.lede ?? "";
  const set = await page.request.post(`${APP}/rpc/page/set`, {
    headers: { origin: APP },
    data: { json: { page: PAGE_ID, path: "lede", value: `${lede} (${EDIT_MARK})` } },
  });
  results.editModeSave = set.status();
  {
    const { visitor } = await liveText();
    await visitor.screenshot({ path: `${OUT}/04-site-edited-meanwhile.png`, fullPage: true });
    await visitor.close();
  }

  /*===== Submit =====*/
  results.reviewShownOnAttempt = await openReview("کدام نسخه بماند");
  const submitButton = dialog.getByRole("button", { name: "ثبت در سایت" });
  results.dialogPages = await dialog.locator("li").allInnerTexts();
  results.offeredToChoose = true;
  results.submitWaitsForChoice = await submitButton.isDisabled();
  await page.screenshot({ path: `${OUT}/05-choose.png` });
  await dialog.getByRole("radio", { name: "نسخه‌ی این درخواست" }).click();
  results.submitAfterChoice = await submitButton.isEnabled();
  await submitButton.click();
  await page.getByText("در سایت ثبت شد و دیگر تغییر نمی‌کند", { exact: false }).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT}/06-submitted.png` });
  const composer = page.getByRole("textbox", { name: "پیام" });
  results.readOnly = {
    composerDisabled: await composer.isDisabled(),
    composerSays: await composer.getAttribute("placeholder"),
    submitGone: (await page.locator("header").getByRole("button", { name: "ثبت در سایت" }).count()) === 0,
  };

  /*===== After =====*/
  {
    const { visitor, text } = await liveText();
    results.labOnSiteAfter = text.includes(LAB);
    results.editModeTextKept = text.includes(EDIT_MARK);
    await visitor.getByText(LAB).first().scrollIntoViewIfNeeded();
    await visitor.screenshot({ path: `${OUT}/07-site-after.png`, fullPage: true });
    await visitor.close();
  }
  const copies = await db.query(
    "select page_id, content->'lede'->>'fa' as lede, updated_at from studio_page_copy where chat_id = $1",
    [id],
  );
  results.copyKept = copies.rows.map((row) => ({
    pageId: row.page_id,
    holdsTheEditModeText: row.lede?.includes(EDIT_MARK),
    updatedAt: row.updated_at,
  }));
  const { rows: after } = await db.query("select submitted_at from studio_chat where id = $1", [id]);
  results.submittedAt = after[0]?.submitted_at;
} finally {
  await putBack();
  const { rows } = await db.query("select content, updated_at from page_content where page_id = $1", [PAGE_ID]);
  results.pageRestored =
    JSON.stringify(rows[0]?.content ?? null) === JSON.stringify(original?.content ?? null) &&
    rows[0]?.updated_at?.getTime() === original?.updated_at?.getTime();
  results.consoleErrors = consoleErrors;
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ ...results, answer: undefined, consoleErrors: consoleErrors.length }, null, 2));
  await db.end();
  await browser.close();
}
