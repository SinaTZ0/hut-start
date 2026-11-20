// What the studio's browser checks share: the local app's address, where they write, signing in as the seed admin, and
// the supervisor's API. See README.md here.
import { mkdirSync } from "node:fs";

import { chromium } from "@playwright/test";

/** The local dev server (port 3000 belongs to another project on this machine). */
export const APP = process.env.CHECK_APP_URL ?? "http://localhost:3419";

/** Screenshots and results go to `.tmp-claude/studio-checks/<check>/` (gitignored). */
export function outDir(check) {
  const dir = `.tmp-claude/studio-checks/${check}`;
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** `console.log` with the seconds since the check started. */
export function logger() {
  const t0 = Date.now();
  return (...args) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...args);
}

/**
 * A browser signed in as the seed admin (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from `.env`), on `/admin/studio`.
 * Chromium's new headless mode: the old one can't share a tab, which Select area needs. Sign-in is rate-limited to 10 a
 * minute.
 */
export async function signIn({ viewport = { width: 1600, height: 960 } } = {}) {
  const browser = await chromium.launch({
    channel: "chromium",
    args: ["--auto-accept-this-tab-capture", `--window-size=${viewport.width},${viewport.height}`],
  });
  // The HTTPS rehearsal's certificates are Caddy's local CA's, which this browser doesn't know.
  const context = await browser.newContext({ locale: "fa-IR", viewport, ignoreHTTPSErrors: APP.startsWith("https:") });
  const page = await context.newPage();
  await page.goto(`${APP}/auth?redirectTo=/admin/studio`, { waitUntil: "networkidle" });
  // Hydrated first: a form submitted before React attaches goes out as a plain GET with the password in the URL.
  await page.waitForFunction(
    () => {
      const form = document.querySelector("#sign-in-email")?.closest("form");
      return form && Object.keys(form).some((key) => key.startsWith("__reactProps"));
    },
    null,
    { timeout: 60_000 },
  );
  await page.fill("#sign-in-email", process.env.SEED_ADMIN_EMAIL);
  await page.fill("#sign-in-password", process.env.SEED_ADMIN_PASSWORD);
  await page.click('form button[type="submit"]');
  await page.waitForURL((url) => url.pathname === "/admin/studio");
  await page.waitForLoadState("networkidle");
  return { browser, page };
}

/**
 * Makes a request with New request, waits for its box and chooses Something else; returns its id. The newest request
 * nobody wrote in or named is opened again instead (`createRequest`), so name it (`rename`) before making another.
 */
export async function newRequest(page, { timeout = 180_000 } = {}) {
  const from = page.url();
  // From the list when it's open (the studio's start), else from the request switcher: the list is closed while a
  // request is open. The studio rendered first: right after sign-in the URL changes before the page does.
  await page.locator("[data-slot=sidebar]").first().waitFor({ state: "attached" });
  if (await page.locator("[data-slot=sidebar][data-state=expanded]").count()) {
    await page.locator("[data-slot=sidebar]").getByRole("button", { name: "درخواست تازه" }).click();
  } else {
    await page.getByRole("button", { name: /^رفتن به درخواست دیگر/ }).click();
    await page.getByRole("menuitem", { name: "درخواست تازه" }).click();
  }
  // From another request's page the URL already starts with /admin/studio/: wait for the new one's.
  for (let i = 0; i < 120 && page.url() === from; i++) await page.waitForTimeout(500);
  const id = new URL(page.url()).pathname.split("/").pop();
  if (page.url() === from || !id) throw new Error(`New request didn't open a request (still on ${from})`);
  // The new request's own header (untitled), not the last one's, which can stay on screen while the new one loads.
  await page
    .locator("header", { has: page.getByRole("heading", { name: "درخواست تازه", exact: true }) })
    .getByText("آماده", { exact: true })
    .waitFor({ timeout });
  // What it's for comes before the chat: Something else, the free request the checks write in.
  await page.getByRole("button", { name: /^چیز دیگر/ }).click();
  await page.getByRole("textbox", { name: "پیام" }).waitFor();
  // Settled before the next click: one made right away (another New request, Delete) can be lost.
  await page.waitForTimeout(2000);
  return id;
}

/** Sends a message and waits for the agent's turn to end; returns the answer's text. */
export async function sendAndWait(page, text, { timeout = 15 * 60_000 } = {}) {
  await page.getByRole("textbox", { name: "پیام" }).fill(text);
  await page.getByRole("button", { name: "فرستادن" }).click();
  await page.getByRole("button", { name: "توقف پاسخ" }).waitFor({ timeout: 120_000 });
  await page.getByRole("button", { name: "فرستادن" }).waitFor({ timeout });
  await page.waitForTimeout(1500);
  return page.locator("[data-slot=message-content]").last().innerText();
}

/** The supervisor's boxes (`GET /boxes`), with `SUPERVISOR_URL` and `SUPERVISOR_TOKEN` from `.env`. */
export async function supervisorBoxes() {
  const response = await fetch(`${process.env.SUPERVISOR_URL}/boxes`, {
    headers: { authorization: `Bearer ${process.env.SUPERVISOR_TOKEN}` },
  });
  return (await response.json()).boxes;
}

/** Picks an item in the open request's ⋯ menu, in the chat's header: «تغییر نام», «توقف» or «حذف». */
export async function requestAction(page, name) {
  // Tried again: the preview's page loading can take the focus, which closes a menu that just opened.
  for (let attempt = 1; ; attempt++) {
    await page
      .locator("header")
      .getByRole("button", { name: /^گزینه‌های / })
      .click();
    try {
      await page.getByRole("menuitem", { name, exact: true }).click({ timeout: 5000 });
      return;
    } catch (error) {
      if (attempt === 3) throw error;
      await page.keyboard.press("Escape");
    }
  }
}

/** Deletes the open request (with its box) through its menu and confirmation, and waits for the studio's start. */
export async function deleteRequest(page) {
  await requestAction(page, "حذف");
  await page.getByRole("dialog").getByRole("button", { name: "حذف" }).click();
  await page.waitForURL((url) => url.pathname === "/admin/studio");
}

/** Renames a request from its header's menu, as the admin would; it then no longer counts as unused. */
export async function rename(page, id, title) {
  if (!page.url().includes(id)) await page.goto(`${APP}/admin/studio/${id}`, { waitUntil: "networkidle" });
  await requestAction(page, "تغییر نام");
  const input = page.getByRole("textbox", { name: "نام درخواست" });
  await input.fill(title);
  await input.press("Enter");
  await page.getByRole("heading", { name: title, exact: true }).waitFor({ state: "attached", timeout: 10_000 });
}
