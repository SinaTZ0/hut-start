// Chapter 2's frame around the two clips, one JPEG per video frame (30 fps) into timers/frames/:
// the chapter bar, a browser bar over each clip (address, back button pressed at each back step, site badge)
// and a stopwatch panel under each clip. Writes timers/nav.json with the segment length and each clip's start.
// Reads clips/nav-<side>.json from nav2.mjs. Usage (from the repo root): node .tmp-claude/showcase/overlay.mjs
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const DIR = ".tmp-claude/showcase";
const FPS = 30;
/** Seconds of empty tab before both clocks start, and of hold after the slower side stops. */
const PRE = 1.2, POST = 3;
/** Layout (also used by compose.mjs): old on the left, new on the right. */
export const NAV = { w: 942, h: 736, clipY: 124, oldX: 12, newX: 966, chromeY: 80, panelY: 868 };
const STEP_LABELS = ["صفحهٔ نخست", "خبر اول", "خبر دوم", "بازگشت ۱", "بازگشت ۲"];

const fontDir = "node_modules/@fontsource-variable/vazirmatn/files";
const fontUrl = (f) => "data:font/woff2;base64," + fs.readFileSync(path.join(fontDir, f)).toString("base64");
const fa = (s) => String(s).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]).replace(".", "٫");
const FP = path.join(DIR, "tools/ffmpeg-7.0.2-amd64-static/ffprobe");
const duration = (f) => Number(execFileSync(FP, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());

/** mm:ss.mmm, the stopwatch face. */
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(3).padStart(6, "0")}`;
/** Address bar text: no scheme, Persian slugs readable, query dropped. */
const shortUrl = (u) => { try { const x = new URL(u); return x.host + decodeURIComponent(x.pathname).replace(/\/$/, ""); } catch { return u; } };

/*===== Timeline =====*/

const sides = Object.fromEntries(["old", "new"].map((side) => {
  const j = JSON.parse(fs.readFileSync(path.join(DIR, "clips", `nav-${side}.json`), "utf8"));
  // Clip time of video t: both clocks start at PRE.
  const offset = j.steps[0].start - PRE;
  const shift = (t) => t - offset;
  const steps = j.steps.map((s) => ({ start: shift(s.start), end: shift(s.end) }));
  return [side, {
    offset,
    clipLen: duration(path.join(DIR, "clips", `nav-${side}.mp4`)) - offset,
    steps,
    stop: steps.at(-1).end,
    urls: j.urls.map((u) => ({ t: shift(u.t), url: shortUrl(u.url) })),
    backs: j.backs.map((b) => shift(b.t)),
    home: shortUrl(j.homeUrl),
  }];
}));
const D = Math.max(sides.old.stop, sides.new.stop) + POST;

/*===== Page =====*/

const ICON = {
  back: '<path d="M15 5l-7 7 7 7" />',
  fwd: '<path d="M9 5l7 7-7 7" />',
  reload: '<path d="M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4" />',
  lock: '<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/>',
};
const svg = (d, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const POINTER = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 11.2-6.6.9 4 7.6-2.9 1.5-4-7.7L4 20z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';

const sideHtml = (side) => {
  const x = NAV[`${side}X`];
  const old = side === "old";
  return `
  <div class="chrome" style="left:${x}px">
    <span class="btn" id="${side}-back">${svg(ICON.back)}</span>
    <span class="btn dim">${svg(ICON.fwd)}</span>
    <span class="btn">${svg(ICON.reload, 20)}</span>
    <span class="url">${svg(ICON.lock, 16)}<span id="${side}-url"></span></span>
    <span class="badge ${old ? "old" : "new"}">${old ? "سایت فعلی" : "سایت جدید"}</span>
    <span class="ptr" id="${side}-ptr">${POINTER}</span>
  </div>
  <div class="panel" style="left:${x}px">
    <div class="top">
      <div class="label"><b>زمان کل</b><span id="${side}-state"></span></div>
      <div class="clock" id="${side}-clock"></div>
    </div>
    <div class="chips">${STEP_LABELS.map((l, k) => `<div class="chip" id="${side}-c${k}"><span>${l}</span><b id="${side}-v${k}"></b></div>`).join("")}</div>
  </div>`;
};

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: V; src: url("${fontUrl("vazirmatn-arabic-wght-normal.woff2")}") format("woff2"); font-weight: 100 900; unicode-range: U+0600-06FF, U+200C-200E, U+FB50-FDFF, U+FE70-FEFF; }
@font-face { font-family: V; src: url("${fontUrl("vazirmatn-latin-wght-normal.woff2")}") format("woff2"); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 1920px; height: 1080px; background: #e8eeeb; font-family: V, sans-serif; direction: rtl; overflow: hidden; }
.bar { position: absolute; inset: 0 0 auto 0; height: 72px; background: #0b2f32; color: #fff; display: flex; align-items: center; justify-content: space-between; padding: 0 40px; }
.bar h2 { font-size: 30px; font-weight: 800; display: flex; gap: 20px; }
.bar h2 i { font-style: normal; color: #e7bc65; }
.bar p { font-size: 22px; color: #a9c2be; font-weight: 500; }
.chrome { position: absolute; top: ${NAV.chromeY}px; width: ${NAV.w}px; height: 44px; background: #dfe3e2; border-radius: 12px 12px 0 0;
  direction: ltr; display: flex; align-items: center; gap: 4px; padding: 0 8px; color: #3c4a49; }
.btn { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; transition: none; }
.btn.dim { opacity: .35; }
.btn.press { background: #b9c3c1; box-shadow: 0 0 0 4px rgba(231,165,42,.55); }
.url { flex: 1; height: 32px; margin: 0 6px; background: #fff; border-radius: 16px; display: flex; align-items: center; gap: 8px; padding: 0 14px; font-size: 17px; color: #1e2b2a; overflow: hidden; white-space: nowrap; min-width: 0; }
.url svg { flex: none; color: #5d6d6b; }
.url span { overflow: hidden; text-overflow: ellipsis; unicode-bidi: plaintext; }
.url.typed span { background: #c8dcf7; }
.badge { flex: none; border-radius: 999px; padding: 3px 18px; font-size: 19px; font-weight: 800; color: #0b2f32; direction: rtl; }
.badge.old { background: #c9d3d0; } .badge.new { background: #e7bc65; }
.ptr { position: absolute; display: none; pointer-events: none; filter: drop-shadow(0 2px 3px rgba(0,0,0,.35)); }
.panel { position: absolute; top: ${NAV.panelY}px; width: ${NAV.w}px; height: 204px; background: #0b2f32; border-radius: 14px; color: #fff; padding: 16px 22px 16px; }
.top { display: flex; justify-content: space-between; align-items: center; height: 88px; }
.label { display: flex; flex-direction: column; gap: 2px; }
.label b { font-size: 28px; font-weight: 700; color: #d5e2df; }
.label span { font-size: 21px; font-weight: 600; color: #a9c2be; }
.label span.done { color: #e7bc65; }
.clock { direction: ltr; font-size: 74px; font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: 1px; line-height: 1; }
.clock.done { color: #e7bc65; }
.chips { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-top: 10px; }
.chip { height: 74px; border-radius: 10px; border: 2px solid rgba(255,255,255,.12); background: rgba(255,255,255,.04); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; }
.chip span { font-size: 18px; color: #a9c2be; font-weight: 600; }
.chip b { font-size: 24px; font-weight: 800; min-height: 32px; }
.chip.on { border-color: #e7bc65; background: rgba(231,188,101,.12); }
.chip.on b { color: #e7bc65; }
.chip.wait b { color: rgba(255,255,255,.3); }
</style></head><body>
<div class="bar"><h2><i>۲</i><span>سرعت و روانی جابه‌جایی</span></h2>
  <p>هر دو روی شبکهٔ شبیه‌سازی‌شدهٔ <span style="unicode-bidi:isolate">4G</span> سریع، با حافظهٔ خالی مرورگر · حرکت‌ها و مکث‌ها یکسان</p></div>
${sideHtml("old")}${sideHtml("new")}
</body></html>`;

/*===== Per-frame state =====*/

/** Everything one side shows at video time t. */
function stateAt(s, t) {
  const stopped = t >= s.stop;
  const running = t >= PRE && !stopped;
  const elapsed = Math.min(Math.max(t - PRE, 0), s.stop - PRE);
  const urlNow = s.urls.filter((u) => u.t <= t).at(-1)?.url ?? s.home;
  const chips = s.steps.map((st) => (t >= st.end ? { cls: "", v: `${fa((st.end - st.start).toFixed(3))} ث` }
    : t >= st.start ? { cls: "on", v: `${fa((t - st.start).toFixed(3))} ث` } : { cls: "wait", v: "—" }));
  // Back button: the pointer comes up from the page over 0.9 s, presses at the step's start, then leaves.
  let ptr = null, press = false;
  for (const b of s.backs) {
    if (t >= b - 0.9 && t < b + 0.6) {
      const k = Math.min(1, (t - (b - 0.9)) / 0.8);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      ptr = { x: 140 + (25 - 140) * e, y: 140 + (24 - 140) * e };
    }
    if (t >= b - 0.05 && t < b + 0.3) press = true;
  }
  return {
    clock: clock(elapsed),
    state: stopped ? "✓ صفحهٔ نخست کامل نمایش داده شد" : running ? "در حال اجرا…" : "آماده",
    stopped,
    url: urlNow,
    typed: t < PRE,
    chips,
    ptr,
    press,
  };
}

/*===== Render =====*/

const out = path.join(DIR, "timers", "frames");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const N = Math.ceil(D * FPS);
const WORKERS = 4;
await Promise.all(Array.from({ length: WORKERS }, async (_, w) => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  for (let i = w; i < N; i += WORKERS) {
    const t = i / FPS;
    const st = { old: stateAt(sides.old, t), new: stateAt(sides.new, t) };
    await page.evaluate((st) => {
      for (const [side, s] of Object.entries(st)) {
        const $ = (id) => document.getElementById(`${side}-${id}`);
        $("clock").textContent = s.clock;
        $("clock").classList.toggle("done", s.stopped);
        $("state").textContent = s.state;
        $("state").classList.toggle("done", s.stopped);
        $("url").textContent = s.url;
        $("url").parentElement.classList.toggle("typed", s.typed);
        s.chips.forEach((c, k) => { $(`c${k}`).className = `chip ${c.cls}`; $(`v${k}`).textContent = c.v; });
        $("back").classList.toggle("press", s.press);
        const p = $("ptr");
        p.style.display = s.ptr ? "block" : "none";
        if (s.ptr) { p.style.left = `${s.ptr.x}px`; p.style.top = `${s.ptr.y}px`; }
      }
    }, st);
    await page.screenshot({ path: path.join(out, `${String(i).padStart(5, "0")}.jpg`), type: "jpeg", quality: 94 });
  }
}));
await browser.close();
fs.writeFileSync(path.join(DIR, "timers", "nav.json"), JSON.stringify({ D, PRE, NAV, old: { offset: sides.old.offset }, new: { offset: sides.new.offset } }, null, 1));
for (const side of ["old", "new"]) {
  const s = sides[side];
  console.log("overlay", side, s.steps.map((x) => (x.end - x.start).toFixed(3)).join(" · "), "clock stops at", clock(s.stop - PRE));
}
console.log("frames", N, "segment", D.toFixed(2) + "s");
