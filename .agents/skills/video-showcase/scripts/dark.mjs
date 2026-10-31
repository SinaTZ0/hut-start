// Chapter 9 (dark mode): takes each page light and dark, then builds
//   clips/dark-pages.mp4   six pages; each holds light, a divider wipes it to dark (right to left), then holds dark
//   clips/dark-phones.mp4  the homepage on two phones, light and dark, side by side (from the local build)
// The live switch (clips/dark-new.mp4) is filmed by record.mjs in Edge.
// Usage (from the repo root): node .tmp-claude/showcase/dark.mjs [pages] [phones]
// The phones need the local production server (NOTES.md, chapter 7), since the phone layout isn't live yet.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, FF } from "./rec-lib.mjs";
import { PHONE } from "./plan.mjs";

const NEW = "https://new.hut.ac.ir";
const LOCAL = process.env.LOCAL_URL ?? "http://localhost:3000";
const DIR = ".tmp-claude/showcase";
const STILLS = path.join(DIR, "dark-stills");
fs.mkdirSync(STILLS, { recursive: true });
const ff = (args) => execFileSync(FF, ["-loglevel", "error", "-y", ...args]);
const ENC = ["-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "30"];

// The hero is a photo and barely changes in dark mode, so the homepage is shown at its news section.
const PAGES = [
  { name: "home", label: "صفحهٔ نخست", url: `${NEW}/`, at: "تازه‌های دانشگاه" },
  { name: "news", label: "اخبار و اطلاعیه‌ها", url: `${NEW}/news` },
  { name: "article", label: "صفحهٔ خبر", url: `${NEW}/articles/19154842` },
  { name: "ee", label: "گروه مهندسی برق", url: `${NEW}/departments/ee` },
  { name: "phonebook", label: "دفترچه تلفن", url: `${NEW}/phonebook` },
  // Pick an entry year first: before that the page only asks for one, over an empty timeline.
  { name: "calendar", label: "تقویم آموزشی", url: `${NEW}/calendar`, prep: async (page) => {
    await page.getByRole("button", { name: /^۱۴۰۴$/ }).first().click();
    await page.evaluate(() => { window.__hideCursor?.(); scrollTo(0, 420); });
  } },
];
// Seconds: light hold, wipe, dark hold; and the cross-fade between pages.
const HOLD_LIGHT = 1.2, WIPE = 1.3, HOLD_DARK = 2.3, XFADE = 0.4;

/*===== Stills =====*/

/** Opens a page in one theme (through the system setting, which the site follows with no saved choice) and shoots it. */
async function still(browser, { url, at, label, prep, phone = false, file, scheme }) {
  // REUSE=1 keeps stills already taken (to rebuild only the clips).
  if (process.env.REUSE && fs.existsSync(file)) return;
  const page = await openPage(browser, { phone });
  await page.emulateMedia({ colorScheme: scheme });
  await page.goto(url, { waitUntil: "load", timeout: 120000 });
  await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
  if (at) {
    await page.evaluate((t) => {
      const h = [...document.querySelectorAll("main h2")].find((e) => e.textContent.includes(t));
      const header = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
      scrollTo(0, h.getBoundingClientRect().top + scrollY - header - (innerWidth < 600 ? 24 : 72));
    }, at);
  }
  if (prep) await prep(page);
  // Lazy pictures in view, then decoded.
  await page.waitForTimeout(1500);
  await page.evaluate(() => Promise.all([...document.images].filter((i) => i.getBoundingClientRect().top < innerHeight).map((i) => i.decode().catch(() => {}))));
  if (label) {
    // The page's name in a corner pill, drawn in the page so it uses the page's own font.
    await page.evaluate((label) => {
      const pill = document.createElement("div");
      pill.textContent = label;
      pill.style.cssText = "position:fixed;left:32px;bottom:32px;z-index:2147483647;background:#0b2f32;color:#fff;font:800 28px/1 Vazirmatn Variable, Vazirmatn, sans-serif;padding:16px 30px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.25);direction:rtl";
      document.body.appendChild(pill);
    }, label);
  }
  await page.waitForTimeout(400);
  await page.screenshot({ path: file });
  await page.context().close();
}

/*===== Clips =====*/

/**
 * One page: light, then a gold divider sweeps right to left (eased), revealing dark behind it. A white box sliding
 * over a black mask picks dark or light per pixel (maskedmerge), and the divider rides the box's edge, so the two
 * always line up.
 */
function wipe(name) {
  const light = path.join(STILLS, `${name}-light.png`), dark = path.join(STILLS, `${name}-dark.png`);
  const out = path.join(STILLS, `${name}.mp4`);
  const d = HOLD_LIGHT + WIPE + HOLD_DARK;
  const e = `clip((t-${HOLD_LIGHT})/${WIPE},0,1)`;
  const edge = `1920*(1-(3*pow(${e},2)-2*pow(${e},3)))`;
  ff(["-loop", "1", "-framerate", "30", "-t", String(d), "-i", light,
    "-loop", "1", "-framerate", "30", "-t", String(d), "-i", dark,
    "-f", "lavfi", "-i", `color=black:s=1920x1000:r=30:d=${d}`,
    "-f", "lavfi", "-i", `color=white:s=1920x1000:r=30:d=${d}`,
    "-f", "lavfi", "-i", `color=0xe7a52a:s=6x1000:r=30:d=${d}`,
    "-filter_complex",
    `[0]format=gbrp,setsar=1[a];[1]format=gbrp,setsar=1[b];` +
      `[2][3]overlay=x='${edge}':y=0:eval=frame,format=gbrp[m];` +
      `[a][b][m]maskedmerge[w];` +
      `[w][4]overlay=x='${edge}-3':y=0:eval=frame:enable='between(t,${HOLD_LIGHT},${HOLD_LIGHT + WIPE})',format=yuv420p`,
    "-t", String(d), ...ENC, out]);
  return out;
}

/** Joins the page wipes with short cross-fades. */
function joinPages(parts) {
  const each = HOLD_LIGHT + WIPE + HOLD_DARK;
  let graph = "", last = "[0]";
  for (let i = 1; i < parts.length; i++) {
    const label = i === parts.length - 1 ? "[v]" : `[x${i}]`;
    graph += `${last}[${i}]xfade=transition=fade:duration=${XFADE}:offset=${(i * (each - XFADE)).toFixed(3)}${label};`;
    last = label;
  }
  ff([...parts.flatMap((p) => ["-i", p]), "-filter_complex", graph.slice(0, -1), "-map", "[v]", ...ENC, path.join(DIR, "clips", "dark-pages.mp4")]);
}

/** The phone pair as one 1920×1000 picture: light on the right (read first), dark on the left, each labelled. */
async function phonePair() {
  const font = (f) => "data:font/woff2;base64," + fs.readFileSync(path.join("node_modules/@fontsource-variable/vazirmatn/files", f)).toString("base64");
  const img = (f) => "data:image/png;base64," + fs.readFileSync(path.join(STILLS, f)).toString("base64");
  const pill = (text, dark) => `<span style="display:inline-block;white-space:nowrap;background:${dark ? "#0b2f32" : "#fff"};color:${dark ? "#fff" : "#0b2f32"};border:2px solid #0b2f32;border-radius:999px;padding:10px 30px;font-size:32px;font-weight:800">${text}</span>`;
  const phone = (x, f) => `<div style="position:absolute;left:${x - 14}px;top:${PHONE.y - 14}px;width:${PHONE.w + 28}px;height:${PHONE.h + 28}px;border:14px solid #15292b;border-radius:58px;overflow:hidden;box-shadow:0 0 0 2px #2f4a4c,0 30px 60px rgba(0,0,0,.25)">
    <img src="${img(f)}" style="display:block;width:${PHONE.w}px;height:${PHONE.h}px;border-radius:44px"></div>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    @font-face { font-family: V; src: url("${font("vazirmatn-arabic-wght-normal.woff2")}") format("woff2"); font-weight: 100 900; }
    * { margin: 0; box-sizing: border-box; } body { width: 1920px; height: 1000px; background: #e8eeeb; font-family: V, sans-serif; direction: rtl; position: relative; }
  </style></head><body>
    ${phone(PHONE.oldX, "phone-light.png")}${phone(PHONE.newX, "phone-dark.png")}
    <div style="position:absolute;left:${PHONE.oldX + PHONE.w + 60}px;top:450px">${pill("روشن", false)}</div>
    <div style="position:absolute;right:${1920 - PHONE.newX + 60}px;top:450px">${pill("تیره", true)}</div>
  </body></html>`;
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1920, height: 1000 } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(STILLS, "phones.png") });
  await b.close();
  ff(["-loop", "1", "-framerate", "30", "-t", "4.5", "-i", path.join(STILLS, "phones.png"), "-vf", "format=yuv420p", ...ENC, path.join(DIR, "clips", "dark-phones.mp4")]);
}

/*===== Run =====*/

const only = process.argv.slice(2);
const want = (n) => !only.length || only.includes(n);
const browser = await launch();
if (want("pages")) {
  for (const pg of PAGES) {
    for (const scheme of ["light", "dark"]) await still(browser, { ...pg, scheme, file: path.join(STILLS, `${pg.name}-${scheme}.png`) });
    console.log("shot", pg.name);
  }
  joinPages(PAGES.map((pg) => wipe(pg.name)));
  console.log("wrote clips/dark-pages.mp4");
}
if (want("phones")) {
  for (const scheme of ["light", "dark"]) await still(browser, { url: `${LOCAL}/`, at: "تازه‌های دانشگاه", phone: true, scheme, file: path.join(STILLS, `phone-${scheme}.png`) });
  await phonePair();
  console.log("wrote clips/dark-phones.mp4");
}
await browser.close();
