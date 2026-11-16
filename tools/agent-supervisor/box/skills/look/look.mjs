#!/usr/bin/env node
// @ts-check
/*===== look =====*/
// The `look` skill's script (SKILL.md beside it): opens the box's own dev server in Chromium, takes screenshots for the
// agent to open with `read_image`, and prints what a visitor would notice is wrong.
//
//   node look.mjs [--device desktop|tablet|phone] [--at <selector>] [--path /route] [--person]
//
// `--person` asks the person's own browser instead (through the bridge and the app; page-client.mjs draws the page
// there): a second opinion on what loads on their network, when the sandbox's can't reach a site.
//
// Exit code 0 when nothing is wrong, 1 when problems were found, 2 when the page couldn't be checked.

import { mkdirSync, writeFileSync } from "node:fs";

import { chromium } from "playwright-core";

/*===== Options =====*/

// Screenshots at 1x (phones at 2x): sharp enough to judge, small enough for the model to take several.
const DEVICES = {
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  tablet: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

const ORIGIN = "http://localhost:5173";
const LOAD_TIMEOUT_MS = 20_000;
/** Whole-page slices at most; `--at` shows anything further down. */
const MAX_SLICES = 6;
/** Slices of one tall `--at` element at most. */
const MAX_ELEMENT_SLICES = 3;
const MAX_ERRORS = 8;
const MAX_SECTIONS = 20;
/** The bridge, which passes `--person` on to the person's browser. Waits a little longer than it does. */
const BRIDGE_LOOK = "http://127.0.0.1:7070/look";
const PERSON_TIMEOUT_MS = 175_000;

/**
 * Reads the command line.
 * @param {string[]} argv
 */
function parseArgs(argv) {
  /** @type {{ path: string, device: keyof typeof DEVICES, at?: string, person: boolean }} */
  const options = { path: "/", device: "desktop", person: false };
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--device") {
      const device = argv[++index] === "mobile" ? "phone" : argv[index];
      if (device !== "desktop" && device !== "tablet" && device !== "phone") usage(`unknown device "${device}"`);
      options.device = device;
    } else if (arg === "--at") {
      options.at = argv[++index] ?? usage("--at needs a selector");
    } else if (arg === "--path") {
      const path = argv[++index] ?? usage("--path needs a route");
      options.path = path.startsWith("/") ? path : `/${path}`;
    } else if (arg === "--person") {
      options.person = true;
    } else if (arg === "--help" || arg === "-h") {
      usage();
    } else {
      usage(`unexpected "${arg}"`);
    }
  }
  return options;
}

/**
 * Prints the usage (and an error) and exits.
 * @param {string} [error]
 * @returns {never}
 */
function usage(error) {
  if (error) console.error(`look: ${error}`);
  console.error("usage: node look.mjs [--device desktop|tablet|phone] [--at <selector>] [--path /route] [--person]");
  process.exit(2);
}

/*===== Look =====*/

const options = parseArgs(process.argv.slice(2));
const device = DEVICES[options.device];
const url = `${ORIGIN}${options.path}`;
const outDir = `/tmp/look/${new Date().toISOString().replace(/[:.]/g, "-")}`;
mkdirSync(outDir, { recursive: true });
if (options.person) await lookInPersonBrowser();

const browser = await chromium.launch({ args: ["--no-sandbox"] }).catch((error) => {
  console.log(`look: couldn't start the browser: ${error.message}`);
  process.exit(2);
});

let problems = 0;
try {
  const context = await browser.newContext({ ...device, serviceWorkers: "block" });
  const page = await context.newPage();
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const failed = [];

  /*------ Listen ------*/
  page.on("pageerror", (error) => errors.push(firstLines(error.stack ?? error.message)));
  page.on("console", (message) => {
    // Vite's own HMR chatter isn't the page's problem.
    if (message.type() === "error" && !message.text().includes("[vite]")) {
      errors.push(`console.error: ${firstLines(message.text())}`);
    }
  });
  page.on("response", (response) => {
    if (response.status() >= 400) failed.push(`${response.status()} ${shortUrl(response.url())}`);
  });
  page.on("requestfailed", (request) => {
    const reason = request.failure()?.errorText ?? "failed";
    // Requests the page itself cancels (a navigation, an aborted fetch) aren't failures.
    if (reason !== "net::ERR_ABORTED") failed.push(`${reason} ${shortUrl(request.url())}`);
  });
  page.on("dialog", (dialog) => void dialog.dismiss().catch(() => undefined));

  /*------ Load ------*/
  const response = await page.goto(url, { waitUntil: "load", timeout: LOAD_TIMEOUT_MS });
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);

  /*------ Scroll Through ------*/
  // Scroll-triggered animations (`whileInView`) and lazy images only appear once scrolled to; a screenshot taken
  // without scrolling shows them blank.
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(500);

  /*------ Measure ------*/
  const facts = await page.evaluate((maxSections) => {
    const doc = document.documentElement;
    const overlay = document.querySelector("vite-error-overlay");
    const overlayText = overlay?.shadowRoot?.querySelector(".message")?.textContent?.trim() ?? "";
    const text = (document.body?.innerText ?? "").trim();

    /*------ Sections ------*/
    // What `--at` can point at: landmarks and elements with ids, with the heading inside them.
    /** @type {{ selector: string, label: string, top: number }[]} */
    const sections = [];
    for (const element of document.querySelectorAll("header, nav, main > *, section, footer, [id]")) {
      if (sections.length >= maxSections) break;
      const rect = element.getBoundingClientRect();
      if (rect.height < 40 || element.id === "root") continue;
      const tag = element.tagName.toLowerCase();
      const siblings = [...(element.parentElement?.children ?? [])].filter(
        (child) => child.tagName === element.tagName,
      );
      const selector = element.id
        ? `#${element.id}`
        : siblings.length > 1
          ? `${tag}:nth-of-type(${siblings.indexOf(element) + 1})`
          : tag;
      if (sections.some((section) => section.selector === selector)) continue;
      const heading = element.querySelector("h1, h2, h3")?.textContent?.trim().replace(/\s+/g, " ") ?? "";
      sections.push({ selector, label: heading.slice(0, 60), top: Math.round(rect.top + window.scrollY) });
    }

    /*------ Overflow ------*/
    const overflow = doc.scrollWidth - doc.clientWidth;
    /** @type {{ selector: string, width: number } | null} */
    let widest = null;
    if (overflow > 1) {
      for (const element of document.body.querySelectorAll("*")) {
        const rect = element.getBoundingClientRect();
        if (rect.right <= doc.clientWidth + 1) continue;
        // Inside a horizontal scroll box, or fixed: overflowing there is by design.
        let parent = element.parentElement;
        let contained = false;
        while (parent && parent !== document.body) {
          const style = getComputedStyle(parent);
          if (/(auto|scroll|hidden|clip)/.test(style.overflowX) || style.position === "fixed") contained = true;
          parent = parent.parentElement;
        }
        if (contained) continue;
        if (!widest || rect.width > widest.width) {
          const id = element.id ? `#${element.id}` : "";
          const classes = [...element.classList]
            .slice(0, 2)
            .map((name) => `.${name}`)
            .join("");
          widest = { selector: `${element.tagName.toLowerCase()}${id}${classes}`, width: Math.round(rect.width) };
        }
      }
    }

    return {
      title: document.title,
      textLength: text.length,
      overlayText,
      overflow,
      widest,
      width: doc.clientWidth,
      height: doc.scrollHeight,
      sections,
    };
  }, MAX_SECTIONS);

  /*------ Screenshots ------*/
  /** @type {string[]} */
  const shots = [];
  /** @type {string[]} */
  const notes = [];
  const viewportHeight = device.viewport.height;

  if (options.at) {
    const target = page.locator(options.at).first();
    if ((await target.count()) === 0) {
      notes.push(`nothing matches --at "${options.at}"; see the sections below`);
    } else {
      await target.scrollIntoViewIfNeeded();
      await page.waitForTimeout(700);
      const box = await target.boundingBox();
      if (box && box.height <= viewportHeight * 1.5) {
        const file = `${outDir}/at.png`;
        await target.screenshot({ path: file });
        shots.push(`${file}  (${options.at})`);
      } else if (box) {
        // Taller than the screen: slices of it, as the visitor scrolls through it.
        const top = await page.evaluate((y) => y + window.scrollY, box.y);
        const count = Math.min(MAX_ELEMENT_SLICES, Math.ceil(box.height / viewportHeight));
        for (let index = 0; index < count; index++) {
          const y = top + index * viewportHeight;
          await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
          await page.waitForTimeout(500);
          const file = `${outDir}/at-${index + 1}.png`;
          await page.screenshot({ path: file });
          shots.push(`${file}  (${options.at}, from ${Math.round(y)}px)`);
        }
        if (box.height > count * viewportHeight) notes.push(`"${options.at}" continues below the last slice`);
      }
    }
  } else {
    const count = Math.min(MAX_SLICES, Math.ceil(facts.height / viewportHeight));
    for (let index = 0; index < count; index++) {
      const y = index * viewportHeight;
      await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
      await page.waitForTimeout(400);
      const file = `${outDir}/slice-${index + 1}.png`;
      await page.screenshot({ path: file });
      shots.push(`${file}  (${y}px to ${Math.min(facts.height, y + viewportHeight)}px)`);
    }
    if (facts.height > count * viewportHeight) {
      notes.push(
        `the page is ${facts.height}px tall; the slices stop at ${count * viewportHeight}px. Use --at for what's below.`,
      );
    }
  }

  /*------ Report ------*/
  const status = response?.status() ?? 0;
  const blank = facts.textLength === 0 && !facts.overlayText;
  const overflowing = facts.overflow > 1 && facts.widest !== null;
  const uniqueErrors = [...new Set(errors)];
  const uniqueFailed = [...new Set(failed)];
  problems =
    (status >= 400 ? 1 : 0) +
    (facts.overlayText ? 1 : 0) +
    uniqueErrors.length +
    uniqueFailed.length +
    (blank ? 1 : 0) +
    (overflowing ? 1 : 0);

  const lines = [`look ${options.path} on a ${options.device} (${facts.width}px wide, page ${facts.height}px tall)`];
  lines.push(`  status ${status}, title "${facts.title}"`);
  if (facts.overlayText) lines.push(`  BUILD ERROR (Vite overlay):\n${indent(firstLines(facts.overlayText, 12))}`);
  lines.push(`  console errors: ${uniqueErrors.length === 0 ? "none" : uniqueErrors.length}`);
  for (const error of uniqueErrors.slice(0, MAX_ERRORS)) lines.push(indent(error));
  if (uniqueErrors.length > MAX_ERRORS) lines.push(`    …and ${uniqueErrors.length - MAX_ERRORS} more`);
  lines.push(`  failed requests: ${uniqueFailed.length === 0 ? "none" : uniqueFailed.length}`);
  for (const request of uniqueFailed.slice(0, MAX_ERRORS)) lines.push(`    ${request}`);
  if (blank) lines.push("  blank page: YES, the page shows no text");
  lines.push(
    overflowing && facts.widest
      ? `  sideways overflow: YES, the page is ${facts.overflow}px too wide; widest element ${facts.widest.selector} (${facts.widest.width}px)`
      : "  sideways overflow: no",
  );
  lines.push("  sections (for --at):");
  for (const section of facts.sections) {
    lines.push(`    ${section.selector} at ${section.top}px${section.label ? `: "${section.label}"` : ""}`);
  }
  lines.push("  screenshots (open each with read_image):");
  for (const shot of shots) lines.push(`    ${shot}`);
  for (const note of notes) lines.push(`  note: ${note}`);
  lines.push(problems === 0 ? "  result: no problems found" : `  result: ${problems} problem(s) to fix`);
  console.log(lines.join("\n"));
} catch (error) {
  console.log(`look: couldn't check ${url}: ${error instanceof Error ? error.message : String(error)}`);
  console.log("  Is the dev server up? It restarts on its own; try again in a few seconds.");
  problems = -1;
} finally {
  await browser.close().catch(() => undefined);
}
process.exit(problems === -1 ? 2 : problems > 0 ? 1 : 0);

/*===== In the Person's Browser =====*/

/**
 * `--person`: asks the person's browser for the page, saves its screenshots, prints what it saw, and exits (0 nothing
 * wrong, 1 problems, 2 no answer).
 * @returns {Promise<never>}
 */
async function lookInPersonBrowser() {
  /** @type {{ shots?: { label: string, data: string }[], report?: Record<string, unknown>, error?: string }} */
  let result;
  try {
    const response = await fetch(BRIDGE_LOOK, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ device: options.device, path: options.path, at: options.at }),
      signal: AbortSignal.timeout(PERSON_TIMEOUT_MS),
    });
    result = await response.json();
  } catch (error) {
    result = { error: `couldn't reach the bridge: ${error instanceof Error ? error.message : String(error)}` };
  }
  if (result.error) {
    console.log(`look --person: ${result.error}`);
    console.log("  The person's browser can only be asked while they have this chat open in a tab in front of them.");
    console.log("  Use look without --person.");
    process.exit(2);
  }

  /*------ Screenshots ------*/
  /** @type {string[]} */
  const shots = [];
  for (const [index, shot] of (result.shots ?? []).entries()) {
    const file = `${outDir}/person-${index + 1}.png`;
    writeFileSync(file, Buffer.from(shot.data, "base64"));
    shots.push(`${file}  (${shot.label})`);
  }

  /*------ Report ------*/
  const report = result.report ?? {};
  const broken = stringList(report.brokenImages);
  const failed = stringList(report.failedLoads);
  const errors = stringList(report.consoleErrors);
  const seen = broken.length + failed.length + errors.length;

  const lines = [
    `look ${options.path} in the person's browser, at ${options.device} width (${report.width}px wide, page ${report.height}px tall)`,
    `  browser: ${browserName(String(report.userAgent ?? ""))}, title "${report.title ?? ""}"`,
    `  images that didn't load for them: ${broken.length === 0 ? "none" : broken.length}`,
  ];
  for (const image of broken.slice(0, MAX_ERRORS)) lines.push(`    ${image}`);
  lines.push(`  other files that didn't load for them: ${failed.length === 0 ? "none" : failed.length}`);
  for (const file of failed.slice(0, MAX_ERRORS)) lines.push(`    ${file}`);
  lines.push(`  console errors: ${errors.length === 0 ? "none" : errors.length}`);
  for (const error of errors.slice(0, MAX_ERRORS)) lines.push(indent(firstLines(error)));
  lines.push("  screenshots (open each with read_image):");
  for (const shot of shots) lines.push(`    ${shot}`);
  for (const note of stringList(report.notes)) lines.push(`  note: ${note}`);
  lines.push(
    "  note: drawn by their browser from the page, not a camera: layout, images and fonts are theirs, but embedded maps",
    "    or videos, canvas and some effects can come out blank or different. It's a page at that width, not a real",
    "    phone or tablet. Trust look (without --person) for those.",
  );
  lines.push(seen === 0 ? "  result: no problems found" : `  result: ${seen} problem(s) seen in their browser`);
  console.log(lines.join("\n"));
  process.exit(seen > 0 ? 1 : 0);
}

/**
 * The distinct strings of a list from the person's browser; anything else is dropped.
 * @param {unknown} value
 * @returns {string[]}
 */
function stringList(value) {
  return Array.isArray(value) ? [...new Set(value.filter((entry) => typeof entry === "string"))] : [];
}

/**
 * The browser and its major version, from its user agent. Edge and Opera name Chrome too, so they're looked for first.
 * @param {string} userAgent
 */
function browserName(userAgent) {
  for (const [name, pattern] of /** @type {const} */ ([
    ["Edge", /Edg\/(\d+)/],
    ["Opera", /OPR\/(\d+)/],
    ["Firefox", /Firefox\/(\d+)/],
    ["Chrome", /Chrome\/(\d+)/],
    ["Safari", /Version\/(\d+).*Safari/],
  ])) {
    const version = pattern.exec(userAgent)?.[1];
    if (version) return `${name} ${version}`;
  }
  return "unknown";
}

/*===== Helpers =====*/

/**
 * The first lines of a message.
 * @param {string} text
 * @param {number} [count]
 */
function firstLines(text, count = 4) {
  return text.split("\n").slice(0, count).join("\n").slice(0, 600);
}

/** @param {string} text */
function indent(text) {
  return text
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n");
}

/**
 * A URL short enough to read: the page's own as a path, others without their query.
 * @param {string} raw
 */
function shortUrl(raw) {
  const parsed = new URL(raw);
  return parsed.origin === ORIGIN ? parsed.pathname : `${parsed.origin}${parsed.pathname}`.slice(0, 120);
}
