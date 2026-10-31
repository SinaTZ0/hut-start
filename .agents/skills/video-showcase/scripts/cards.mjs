// Renders the title, chapter, speed and closing cards (1920×1080), one caption bar per clip (1920×80),
// and the phone chapter's backdrop and bezels, into .tmp-claude/showcase/cards/.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { plan, CHAPTERS, PHONE } from "./plan.mjs";

const OUT = ".tmp-claude/showcase/cards";
fs.mkdirSync(OUT, { recursive: true });
const fontDir = "node_modules/@fontsource-variable/vazirmatn/files";
// setContent pages can't load file:// fonts, so the fonts travel inline.
const fontUrl = (f) => "data:font/woff2;base64," + fs.readFileSync(path.join(fontDir, f)).toString("base64");
const logo = "data:image/png;base64," + fs.readFileSync("public/images/logo.png").toString("base64");
const fa = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);

/*===== Shared styles =====*/

const BASE = `
@font-face { font-family: V; src: url("${fontUrl("vazirmatn-arabic-wght-normal.woff2")}") format("woff2"); font-weight: 100 900; unicode-range: U+0600-06FF, U+200C-200E, U+FB50-FDFF, U+FE70-FEFF; }
@font-face { font-family: V; src: url("${fontUrl("vazirmatn-latin-wght-normal.woff2")}") format("woff2"); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 1920px; height: 1080px; font-family: V, sans-serif; direction: rtl; }
body { background: transparent; }
.ltr { direction: ltr; unicode-bidi: isolate; display: inline-block; }
.card { position: relative; width: 1920px; height: 1080px; overflow: hidden; color: #fff;
  background: radial-gradient(1200px 800px at 85% 0%, #14494c 0%, #0b2f32 55%, #082527 100%); }
.card .emblem { position: absolute; left: -140px; bottom: -160px; width: 760px; height: 760px; opacity: .06;
  background: #fff; -webkit-mask: url(${logo}) center / contain no-repeat; }
.card .inner { position: absolute; inset: 0; padding: 150px 170px; display: flex; flex-direction: column; justify-content: center; gap: 34px; }
.kicker { color: #e7bc65; font-size: 34px; font-weight: 700; display: flex; align-items: center; gap: 18px; }
.kicker::before { content: ""; width: 56px; height: 4px; border-radius: 2px; background: #e7bc65; }
h1 { font-size: 118px; font-weight: 900; line-height: 1.15; }
.lede { font-size: 44px; font-weight: 500; line-height: 1.75; color: #d5e2df; max-width: 1380px; }
.foot { position: absolute; right: 170px; left: 170px; bottom: 90px; display: flex; justify-content: space-between; align-items: center; font-size: 32px; color: #a9c2be; }
.mark { display: flex; align-items: center; gap: 22px; font-size: 34px; font-weight: 700; color: #fff; }
.mark i { width: 70px; height: 70px; background: #fff; -webkit-mask: url(${logo}) center / contain no-repeat; }
`;

/*===== Templates =====*/

const titleCard = () => `<div class="card"><div class="emblem"></div><div class="inner">
  <div class="mark"><i></i>دانشگاه صنعتی همدان</div>
  <h1 style="font-size:132px;margin-top:20px">وب‌سایت جدید دانشگاه</h1>
  <p class="lede">مقایسهٔ سایت فعلی و سایت جدید، صفحه به صفحه</p>
</div><div class="foot"><span>آبان ۱۴۰۵</span><span class="ltr" style="color:#e7bc65;font-weight:700">new.hut.ac.ir</span></div></div>`;

const chapterCard = ({ n, title, text, newOnly }) => `<div class="card"><div class="emblem"></div><div class="inner">
  <div class="kicker">بخش ${fa(n)} از ${fa(CHAPTERS)}</div>
  <h1>${title}</h1>
  <p class="lede">${text}</p>
</div><div class="foot">${newOnly ? newLegend() : legend()}<span></span></div></div>`;

const newLegend = () => `<span style="display:flex;gap:26px;align-items:center;font-size:28px">
  <span>در این بخش فقط</span>${badge("new", "", true)}</span>`;

const legend = () => `<span style="display:flex;gap:26px;align-items:center;font-size:28px">
  <span>در ادامه، ابتدا</span>${badge("old", "", true)}<span>و سپس</span>${badge("new", "", true)}</span>`;

const ROWS = [
  ["حجم دریافتی", "۱۹٫۵ مگابایت", "۷٫۲ مگابایت"],
  ["تعداد درخواست‌ها", "۲۸۵", "۱۱۲"],
  ["نخستین نمایش محتوا", "۱٫۴ ثانیه", "۰٫۸ ثانیه"],
  ["بارگذاری کامل صفحه", "۲۱٫۹ ثانیه", "۱٫۷ ثانیه"],
];
const speedCard = ({ n }) => `<div class="card"><div class="emblem"></div><div class="inner" style="gap:28px">
  <div class="kicker">بخش ${fa(n)} از ${fa(CHAPTERS)}</div>
  <h1 style="font-size:96px">سرعت بارگذاری صفحه نخست</h1>
  <table style="border-collapse:collapse;width:1380px;font-size:40px;margin-top:20px">
    <tr style="color:#a9c2be;font-size:30px"><td></td><td style="padding:0 0 18px">سایت فعلی</td><td style="padding:0 0 18px;color:#e7bc65">سایت جدید</td></tr>
    ${ROWS.map(([k, o, n]) => `<tr style="border-top:1px solid rgba(255,255,255,.16)">
      <td style="padding:24px 0;color:#d5e2df;font-weight:500;width:560px">${k}</td>
      <td style="padding:24px 0;font-weight:700;width:410px">${o}</td>
      <td style="padding:24px 0;font-weight:800;color:#e7bc65">${n}</td></tr>`).join("")}
  </table>
</div><div class="foot" style="font-size:26px;bottom:70px"><span>اندازه‌گیری در ۹ آبان ۱۴۰۵ از یک اتصال اینترنت، نمایشگر ۱۹۲۰ در ۱۰۰۰، بدون حافظهٔ موقت مرورگر؛ میانهٔ سه بار.</span></div></div>`;

const endCard = () => `<div class="card"><div class="emblem"></div><div class="inner" style="gap:30px">
  <div class="mark"><i></i>دانشگاه صنعتی همدان</div>
  <h1 class="ltr" style="font-size:120px;color:#e7bc65;text-align:right;direction:ltr">new.hut.ac.ir</h1>
  <p class="lede" style="font-size:38px">صفحه‌های دیگری که در سایت جدید ساخته شده‌اند:</p>
  <div style="display:flex;flex-wrap:wrap;gap:16px 18px;max-width:1500px">${["معاونت‌ها و دفاتر", "فرم‌ها", "پرداخت الکترونیکی", "سامانه‌های دانشگاه", "نودانشجویان", "ثبت شکایات و پیشنهادات", "مشاوره آنلاین", "تماس با ما"].map((t) => `<span style="white-space:nowrap;font-size:34px;font-weight:600;padding:10px 28px;border:1px solid rgba(255,255,255,.22);border-radius:999px">${t}</span>`).join("")}</div>
</div></div>`;

/** The pill naming which site is on screen. */
function badge(side, domain, small = false) {
  const old = side === "old";
  const name = old ? "سایت فعلی" : "سایت جدید";
  const d = domain || (old ? "hut.ac.ir" : "new.hut.ac.ir");
  const bg = old ? "#dfe5e3" : "#e7bc65";
  const fs = small ? 26 : 28;
  return `<span style="display:inline-flex;white-space:nowrap;align-items:center;gap:14px;background:${bg};color:#0b2f32;border-radius:999px;padding:${small ? "6px 22px" : "8px 26px"};font-size:${fs}px;font-weight:800">
    ${name}${small ? "" : `<span class="ltr" style="font-weight:600;font-size:${fs - 4}px;opacity:.75">${d}</span>`}</span>`;
}

const bar = ({ n, chapter, side, label, domain }) => `<div style="width:1920px;height:80px;background:#0b2f32;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 44px">
  <div style="display:flex;align-items:center;gap:22px;font-size:32px;font-weight:800">
    <span style="color:#e7bc65">${fa(n)}</span><span>${chapter}</span>
    ${label ? `<span style="width:1px;height:30px;background:rgba(255,255,255,.25)"></span><span style="font-weight:500;font-size:28px;color:#c7d8d4">${label}</span>` : ""}
  </div>
  ${side ? badge(side, domain) : ""}
</div>`;

/*------ Phones: backdrop with labels, and bezels with a rounded screen hole ------*/

const phonesBg = () => `<div style="width:1920px;height:1000px;background:#e8eeeb;position:relative">
  <div style="position:absolute;right:${1920 - PHONE.oldX - PHONE.w - 14 - 60 - 300}px;top:440px;width:300px;text-align:right">${badge("old", "", false)}</div>
  <div style="position:absolute;left:${PHONE.newX - 14 - 60 - 330}px;top:440px;width:330px;text-align:left">${badge("new", "", false)}</div>
</div>`;
const phonesFrame = () => `<div style="width:1920px;height:1000px;position:relative">
  ${[PHONE.oldX, PHONE.newX].map((x) => `<div style="position:absolute;left:${x - 14}px;top:${PHONE.y - 14}px;width:${PHONE.w + 28}px;height:${PHONE.h + 28}px;border:14px solid #15292b;border-radius:58px;box-shadow:0 0 0 2px #2f4a4c, 0 30px 60px rgba(0,0,0,.25)"></div>`).join("")}
</div>`;

/*------ Navigation walk: the bar and a badge over each side; the clips and timer panels (timers.mjs) go over the rest ------*/

const NAV_RIGHT_X = 968;
const navBg = (item) => `<div style="width:1920px;height:1080px;background:#e8eeeb;position:relative">
  ${bar({ n: item.n, chapter: item.chapter })}
  <div style="position:absolute;left:0;top:92px">${badge("old", "", false)}</div>
  <div style="position:absolute;left:${NAV_RIGHT_X}px;top:92px">${badge("new", "", false)}</div>
</div>`;

/*===== Render =====*/

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
async function shoot(name, html, { w = 1920, h = 1080, transparent = false } = {}) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${BASE} html,body{width:${w}px;height:${h}px}</style></head><body>${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${OUT}/${name}.png`, omitBackground: transparent });
}

for (const item of plan) {
  if (item.card === "title") await shoot("title", titleCard());
  if (item.card === "chapter") await shoot(`chapter-${item.n}`, chapterCard(item));
  if (item.card === "speed") await shoot("speed", speedCard(item));
  if (item.card === "end") await shoot("end", endCard());
  if (item.clip) await shoot(`bar-${item.clip}`, bar(item), { h: 80 });
  if (item.nav) await shoot("nav-bg", navBg(item));
  if (item.phones) {
    await shoot("bar-phones", bar(item), { h: 80 });
    await shoot("phones-bg", phonesBg(), { h: 1000 });
    await shoot("phones-frame", phonesFrame(), { h: 1000, transparent: true });
  }
}
await browser.close();
console.log("cards written to", OUT);
