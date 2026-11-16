// Task 1: a preview is reached by its box's token host name and nothing else. Two requests at once, each preview
// answering as its own box; HMR's socket connected in the frame; a wrong token, a box id in place of the token and a
// deleted box's token getting no page; the supervisor's `ask` saying yes only to a live box's name. No model turns.
// Runs the same way over HTTPS (README.md here → HTTPS).
//   node --env-file=.env tools/agent-supervisor/checks/tokens.mjs
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import http from "node:http";
import https from "node:https";
import { existsSync, readdirSync, writeFileSync } from "node:fs";

import { Client } from "pg";

import { logger, newRequest, outDir, rename, signIn, supervisorBoxes } from "./lib.mjs";

const OUT = outDir("tokens");
const log = logger();
const results = {};

/*===== Helpers =====*/

/**
 * GETs `url` on 127.0.0.1 with the URL's host as `Host` (and SNI over HTTPS): Node can't count on resolving
 * `*.localhost`. The rehearsal's certificates are Caddy's local CA's, so they aren't checked here. Never throws: a
 * refused handshake or connection is `{ status: 0, error }`.
 */
function get(url) {
  const target = new URL(url);
  const secure = target.protocol === "https:";
  return new Promise((resolve) => {
    const request = (secure ? https : http).request(
      {
        host: "127.0.0.1",
        port: target.port || (secure ? 443 : 80),
        path: target.pathname + target.search,
        headers: { host: target.host },
        servername: target.hostname,
        rejectUnauthorized: false,
        timeout: 20_000,
      },
      (response) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => (body += chunk));
        response.on("end", () => resolve({ status: response.statusCode, body }));
      },
    );
    request.on("timeout", () => request.destroy(new Error("timeout")));
    request.on("error", (error) => resolve({ status: 0, error: error.code ?? error.message }));
    request.end();
  });
}

/** The supervisor's answer to Caddy's `ask` for a host name. */
async function ask(hostname) {
  const response = await fetch(`${process.env.SUPERVISOR_URL}/preview-hosts?domain=${encodeURIComponent(hostname)}`);
  return response.status;
}

/** A page is an HTML answer from a box's dev server. */
const isPage = (answer) => answer.status === 200 && /<html/i.test(answer.body);
const brief = (answer) => ({ status: answer.status, error: answer.error, page: isPage(answer) });

async function boxOf(chatId) {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const { rows } = await db.query("select box_id from studio_chat where id = $1", [chatId]);
  await db.end();
  return (await supervisorBoxes()).find((box) => box.id === rows[0]?.box_id);
}

/** Waits until a preview's dev server answers its home page (a fresh box compiles it first). */
async function waitForPage(url) {
  for (let i = 0; i < 90; i++) {
    if (isPage(await get(url))) return true;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  return false;
}

const whoami = (box) =>
  execFileSync("docker", [
    "exec",
    "-u",
    "box",
    `hut-box-${box.id}`,
    "sh",
    "-c",
    `echo ${box.id} > /work/repo/public/spb-whoami.txt`,
  ]);
const unwhoami = (box) =>
  execFileSync("docker", ["exec", "-u", "box", `hut-box-${box.id}`, "rm", "-f", "/work/repo/public/spb-whoami.txt"]);

/*===== Two Requests =====*/

const { browser, page } = await signIn({ viewport: { width: 1440, height: 900 } });
const frameConsole = [];
page.on("console", (message) => message.text().includes("[vite]") && frameConsole.push(message.text()));

const first = await newRequest(page);
await rename(page, first, "بررسی توکن پیش‌نمایش");
const second = await newRequest(page);
const a = await boxOf(first);
const b = await boxOf(second);
log("requests", first, second, "boxes", a?.id, b?.id);
log("previews", a?.previewUrl, b?.previewUrl);
results.previewUrls = [a.previewUrl, b.previewUrl];
results.tokenShaped = [a, b].every((box) => /^https?:\/\/p-[a-z2-7]{26}\./.test(box.previewUrl));
results.idNotInUrl = [a, b].every((box) => !box.previewUrl.includes(box.id));

/*------ The Frame on the Second Request's Page ------*/
const preview = page.getByRole("region", { name: "پیش‌نمایش" });
await preview.getByText("زنده", { exact: true }).waitFor({ timeout: 180_000 });
const frameElement = page.locator('iframe[title="پیش‌نمایش صفحه"]');
results.frameSrcIsOwnPreview = (await frameElement.getAttribute("src"))?.startsWith(b.previewUrl);
await page.frameLocator('iframe[title="پیش‌نمایش صفحه"]').locator("header").first().waitFor({ timeout: 120_000 });
await page.waitForTimeout(3000);
results.hmrConnectedInFrame = frameConsole.some((text) => text.includes("connected"));
await page.screenshot({ path: `${OUT}/01-second-request.png` });

/*------ Each Preview Answers as Its Own Box ------*/
results.firstPreviewUp = await waitForPage(a.previewUrl);
whoami(a);
whoami(b);
results.firstAnswersAsItself = (await get(`${a.previewUrl}/spb-whoami.txt`)).body.trim() === a.id;
results.secondAnswersAsItself = (await get(`${b.previewUrl}/spb-whoami.txt`)).body.trim() === b.id;
unwhoami(a);
unwhoami(b);

/*===== Names That Reach Nothing =====*/

const base = new URL(a.previewUrl);
const swap = (label) => `${base.protocol}//${label}.${base.host.split(".").slice(1).join(".")}`;
const wrongToken = Array.from(randomBytes(26), (byte) => "abcdefghijklmnopqrstuvwxyz234567"[byte % 32]).join("");
results.wrongToken = brief(await get(swap(`p-${wrongToken}`)));
results.boxIdInPlaceOfToken = brief(await get(swap(`p-${a.id}`)));
results.bareBoxName = brief(await get(swap(`hut-box-${a.id}`)));

/*------ The ask ------*/
results.ask = {
  liveBox: await ask(new URL(a.previewUrl).hostname),
  wrongToken: await ask(new URL(swap(`p-${wrongToken}`)).hostname),
  boxId: await ask(new URL(swap(`p-${a.id}`)).hostname),
  otherDomain: await ask(`p-${new URL(a.previewUrl).hostname.split(".")[0].slice(2)}.example.org`),
};

/*------ A Deleted Box ------*/
await page.locator("header").getByText("آماده", { exact: true }).waitFor();
await page.locator("header").getByRole("button", { name: "حذف" }).click();
await page.getByRole("dialog").getByRole("button", { name: "حذف" }).click();
await page.waitForURL((url) => url.pathname === "/admin/studio");
await page.waitForTimeout(2000);
results.deletedBox = brief(await get(b.previewUrl));
results.ask.deletedBox = await ask(new URL(b.previewUrl).hostname);
results.firstStillUp = isPage(await get(a.previewUrl));

/*------ Certificates (HTTPS Rehearsal) ------*/
// Caddy keeps one folder per name it made a certificate for: the studio's and the live previews' only.
const certificates = ".tmp-claude/studio-checks/https/caddy/certificates/local";
if (base.protocol === "https:" && existsSync(certificates)) results.certificatesMadeFor = readdirSync(certificates);

writeFileSync(`${OUT}/results.json`, JSON.stringify({ requests: [first, second], ...results }, null, 2));
console.log(JSON.stringify(results, null, 2));
await browser.close();
