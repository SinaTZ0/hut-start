// Slice 6: a request opened from a page's own button beside Edit, a photo attached there put on the page by the agent,
// shown in the preview from the request's own store, and live after submit. One model turn (DeepSeek Flash).
//
// It writes the local site's discipline office page, whose one photo (its head's) is empty, so no photo of the site's
// is let go of: the page's stored document is saved first and put back at the end, whatever happens, and the photo the
// submit brought to the site is deleted with its files.
//   node --env-file=.env tools/agent-supervisor/checks/photos.mjs
import { writeFileSync } from "node:fs";

import { DeleteObjectsCommand, S3Client } from "@aws-sdk/client-s3";
import { Client } from "pg";
import sharp from "sharp";

import { APP, logger, outDir, sendAndWait, signIn } from "./lib.mjs";

const OUT = outDir("photos");
const log = logger();
const results = {};
const PAGE_ID = "office-discipline";
const PAGE_PATH = "/offices/discipline";
const LIVE_MEDIA = process.env.MEDIA_PUBLIC_URL.replace(/\/+$/, "");
const VARIANTS = ["thumb", "md"];

/*===== The Page's Document, Kept to Put Back =====*/

const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows: originalRows } = await db.query("select content, updated_at from page_content where page_id = $1", [
  PAGE_ID,
]);
const original = originalRows[0] ?? null;
writeFileSync(`${OUT}/original.json`, JSON.stringify(original));
if (original && JSON.stringify(original.content).match(/"photo":"[0-9a-f-]{36}"/)) {
  throw new Error(`${PAGE_ID} has a photo now: the submit would let it go. Pick a page whose photos are empty.`);
}

/** The photo the submit made on the site, deleted at the end. */
let broughtId = null;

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
  if (broughtId) {
    const s3 = new S3Client({
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION ?? "us-east-1",
      forcePathStyle: true,
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY, secretAccessKey: process.env.S3_SECRET_KEY },
    });
    await s3.send(
      new DeleteObjectsCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Delete: { Objects: VARIANTS.map((variant) => ({ Key: `portrait/${broughtId}/${variant}.webp` })) },
      }),
    );
    await db.query("delete from media where id = $1", [broughtId]);
  }
}

/*===== Helpers =====*/

// A campus picture as a JPEG, as a phone would send it: not a person.
const PHOTO = `${OUT}/test-photo.jpg`;
await sharp("public/images/nav/campus.webp").jpeg({ quality: 85 }).toFile(PHOTO);

const { browser, page } = await signIn();
const consoleErrors = [];
page.on("console", (message) => message.type() === "error" && consoleErrors.push(message.text().slice(0, 300)));
const dialog = page.locator(`[data-slot="dialog-content"]`);

/** How a visitor's browser gets a URL: its status, type and where a redirect goes. */
async function head(url) {
  const response = await fetch(url, { redirect: "manual" });
  return {
    status: response.status,
    type: response.headers.get("content-type"),
    location: response.headers.get("location"),
  };
}

/** Whether a photo shows, loaded and not just named: scrolled to first, since pages load photos lazily. */
async function photoLoads(img) {
  return img
    .waitFor({ timeout: 90_000 })
    .then(() => img.scrollIntoViewIfNeeded())
    .then(() => img.evaluate((element) => element.decode().then(() => element.naturalWidth > 0)))
    .catch(() => false);
}

/** The live page as a visitor sees it, with whether the photo shows. */
async function visit(shot, mediaId) {
  const visitor = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await visitor.goto(`${APP}${PAGE_PATH}`, { waitUntil: "networkidle" });
  const shows = mediaId ? await photoLoads(visitor.locator(`img[src*="${mediaId}"]`).first()) : null;
  await visitor.waitForTimeout(1000);
  await visitor.screenshot({ path: `${OUT}/${shot}.png`, fullPage: true });
  await visitor.close();
  return shows;
}

try {
  await visit("01-site-before");

  /*===== The Button Beside Edit =====*/
  await page.goto(`${APP}${PAGE_PATH}`, { waitUntil: "networkidle" });
  const button = page.getByRole("button", { name: "تغییر در استودیو" });
  results.buttonBesideEdit = await button.isVisible();
  await page.screenshot({ path: `${OUT}/02-button.png` });
  await button.click();
  await page.waitForURL((url) => /^\/admin\/studio\/[0-9a-f-]{36}$/.test(url.pathname), { timeout: 30_000 });
  const id = new URL(page.url()).pathname.split("/").pop();
  results.request = id;
  log("request", id);
  const { rows: chatRows } = await db.query("select page_id, box_id from studio_chat where id = $1", [id]);
  results.openedOnPage = chatRows[0]?.page_id === PAGE_ID;
  await page.locator("header").getByText("آماده", { exact: true }).waitFor({ timeout: 180_000 });
  const frameElement = page.locator('iframe[title="پیش‌نمایش صفحه"]');
  await frameElement.waitFor({ timeout: 180_000 });
  results.previewStartsOnPage = new URL(await frameElement.getAttribute("src")).pathname === PAGE_PATH;
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${OUT}/03-request-on-page.png` });

  /*===== The Photo, Attached and Put on the Page =====*/
  await page.locator('input[type="file"]').setInputFiles(PHOTO);
  const answer = await sendAndWait(page, "این عکس را به‌عنوان عکس مدیر این صفحه بگذار.");
  results.answer = answer;
  log("answer", answer.slice(0, 300));

  const { rows: attachments } = await db.query("select media_id from studio_attachment where chat_id = $1", [id]);
  const mediaId = attachments.find((row) => row.media_id)?.media_id ?? null;
  results.photoGivenToBox = mediaId;
  // What the agent was told: the page, and the photo's id.
  const { rows: prompts } = await db.query(
    `select data::text as text from studio_event where chat_id = $1 and data::text like '%<request>%' limit 1`,
    [id],
  );
  results.agentToldPage = prompts.length > 0 && prompts[0].text.includes(PAGE_PATH);
  results.agentToldMediaId = prompts.length > 0 && mediaId !== null && prompts[0].text.includes(mediaId);
  results.noteHiddenInChat = !(await page.getByText("<request>", { exact: false }).count());

  /*------ In the Preview ------*/
  const frame = page.frameLocator('iframe[title="پیش‌نمایش صفحه"]');
  const previewPhoto = frame.locator(`img[src*="${mediaId}"]`).first();
  results.previewShowsPhoto = await photoLoads(previewPhoto);
  await previewPhoto.scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/04-preview-photo.png` });

  /*------ Where Each Photo Comes From ------*/
  const previewOrigin = new URL(await frameElement.getAttribute("src")).origin;
  const { rows: liveRows } = await db.query("select id from media where kind = 'portrait' limit 1");
  results.serving = {
    requestPhotoFromItsStore: await head(`${previewOrigin}/media/portrait/${mediaId}/md.webp`),
    sitePhotoSentToLiveStore: await head(`${previewOrigin}/media/portrait/${liveRows[0]?.id}/md.webp`),
    requestPhotoNotOnSiteYet: (await head(`${LIVE_MEDIA}/portrait/${mediaId}/md.webp`)).status,
  };
  const { rows: beforeRows } = await db.query("select 1 from media where id = $1", [mediaId]);
  results.noSiteRowBeforeSubmit = beforeRows.length === 0;

  /*===== Submit =====*/
  for (let attempt = 1; attempt <= 5; attempt++) {
    await page.locator("header").getByRole("button", { name: "ثبت در سایت" }).click();
    const shown = await dialog
      .getByText("صفحه‌هایی که تغییر می‌کنند", { exact: false })
      .waitFor({ timeout: 30_000 })
      .then(() => true)
      .catch(() => false);
    if (shown) break;
    log("review attempt", attempt, (await dialog.innerText().catch(() => "(no dialog)")).slice(0, 300));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(5000);
  }
  results.dialogPages = await dialog.locator("li").allInnerTexts();
  await page.screenshot({ path: `${OUT}/05-review.png` });
  await dialog.getByRole("button", { name: "ثبت در سایت" }).click();
  await page.getByText("در سایت ثبت شد و دیگر تغییر نمی‌کند", { exact: false }).waitFor({ timeout: 120_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/06-submitted.png` });

  /*===== After: the Photo Live =====*/
  const { rows: mediaRows } = await db.query("select kind, attached_at, uploaded_by from media where id = $1", [
    mediaId,
  ]);
  if (mediaRows.length > 0) broughtId = mediaId;
  const { rows: liveDoc } = await db.query("select content::text as text from page_content where page_id = $1", [
    PAGE_ID,
  ]);
  results.after = {
    documentUsesPhoto: liveDoc[0]?.text.includes(mediaId) ?? false,
    siteRow: mediaRows[0] ? { kind: mediaRows[0].kind, attached: mediaRows[0].attached_at !== null } : null,
    inLiveStore: await head(`${LIVE_MEDIA}/portrait/${mediaId}/md.webp`),
    visitorSeesPhoto: await visit("07-site-after", mediaId),
  };
} finally {
  await putBack();
  results.pageRestored = true;
  results.photoRemovedFromSite = broughtId;
  results.consoleErrors = consoleErrors;
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await db.end();
  await browser.close();
}
