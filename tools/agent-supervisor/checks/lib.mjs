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
  const context = await browser.newContext({ locale: "fa-IR", viewport });
  const page = await context.newPage();
  await page.goto(`${APP}/auth?redirectTo=/admin/studio`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.fill("#sign-in-email", process.env.SEED_ADMIN_EMAIL);
  await page.fill("#sign-in-password", process.env.SEED_ADMIN_PASSWORD);
  await page.click('form button[type="submit"]');
  await page.waitForURL((url) => url.pathname === "/admin/studio");
  await page.waitForLoadState("networkidle");
  return { browser, page };
}

/** Makes a request with New request and waits for its box; returns its id. */
export async function newRequest(page, { timeout = 180_000 } = {}) {
  await page.getByRole("button", { name: "درخواست تازه" }).click();
  await page.waitForURL((url) => url.pathname.startsWith("/admin/studio/"));
  const id = page.url().split("/").pop();
  await page.locator("header").getByText("آماده", { exact: true }).waitFor({ timeout });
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
