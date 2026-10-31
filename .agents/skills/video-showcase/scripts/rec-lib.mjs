import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);

export const FF = path.resolve(".tmp-claude/showcase/tools/ffmpeg-7.0.2-amd64-static/ffmpeg");
const UA_DESK = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const UA_PHONE = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36";

/** Chrome DevTools' "Fast 4G" preset: 165 ms latency, 8.1 Mbps down, 1.35 Mbps up (bytes per second here). */
export const FAST_4G = { offline: false, latency: 165, downloadThroughput: (9e6 * 0.9) / 8, uploadThroughput: (1.5e6 * 0.9) / 8 };

/** Applies network conditions to a page for the rest of its life (all its requests, every navigation). */
export async function throttle(page, conditions = FAST_4G) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", conditions);
  return cdp;
}

export async function openPage(browser, { phone = false, viewport = { width: 1920, height: 1000 } } = {}) {
  // Desktop is filmed at 1920×1000 CSS px: the screencast only delivers CSS-pixel frames, so this is the crisp size.
  const ctx = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA_PHONE, locale: "fa-IR" }
    : { viewport, deviceScaleFactor: 1, userAgent: UA_DESK, locale: "fa-IR" });
  await ctx.addInitScript(PAGE_INIT);
  const page = await ctx.newPage();
  return page;
}

/**
 * Runs in every page before its own scripts. Gives the page a clock that can run slower than real time
 * (timers, Date.now, performance.now, rAF all follow it) so JS-driven motion keeps its real speed once the
 * clip is sped back up, and draws a mouse pointer, which a headless screencast doesn't show.
 */
const PAGE_INIT = `(() => {
  // Room for every request of a heavy page: nav2.mjs reads these entries to know a background picture has arrived.
  performance.setResourceTimingBufferSize(5000);
  let factor = 1;
  const rNow = performance.now.bind(performance);
  let aReal = rNow(), aVirt = aReal;
  const vNow = () => aVirt + (rNow() - aReal) / factor;
  window.__setSlow = (f) => { aVirt = vNow(); aReal = rNow(); factor = f; };
  const dateOffset = Date.now() - rNow();
  performance.now = vNow;
  Date.now = () => Math.round(dateOffset + vNow());
  const sT = window.setTimeout.bind(window), sI = window.setInterval.bind(window), rAF = window.requestAnimationFrame.bind(window);
  window.setTimeout = (fn, ms = 0, ...a) => sT(fn, ms * factor, ...a);
  window.setInterval = (fn, ms = 0, ...a) => sI(fn, ms * factor, ...a);
  window.requestAnimationFrame = (cb) => rAF(() => cb(vNow()));
  if (matchMedia("(pointer: coarse)").matches) return;
  addEventListener("DOMContentLoaded", () => {
    // --hide-scrollbars only works headless; a headed window (Windows) needs this.
    const st = document.createElement("style");
    st.textContent = "html{scrollbar-width:none}::-webkit-scrollbar{display:none}";
    document.documentElement.appendChild(st);
    const c = document.createElement("div");
    c.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M4 2l15 11.2-6.6.9 4 7.6-2.9 1.5-4-7.7L4 20z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    c.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;display:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))";
    document.documentElement.appendChild(c);
    addEventListener("mousemove", (e) => { c.style.display = "block"; c.style.transform = "translate(" + (e.clientX - 4) + "px," + (e.clientY - 2) + "px)"; }, true);
    window.__hideCursor = () => { c.style.display = "none"; };
    // A ring at each click, so a viewer can follow what was pressed.
    addEventListener("mousedown", (e) => {
      const r = document.createElement("div");
      r.style.cssText = "position:fixed;z-index:2147483646;pointer-events:none;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;border:4px solid #e7a52a;left:" + e.clientX + "px;top:" + e.clientY + "px";
      document.documentElement.appendChild(r);
      r.animate([{ transform: "scale(.3)", opacity: 1 }, { transform: "scale(1.2)", opacity: 0 }], { duration: 600, easing: "ease-out" }).onfinish = () => r.remove();
    }, true);
  });
})();`;

/** Moves the pointer to the centre of the first visible element matching sel whose text matches re, in steps. */
export async function pointAt(page, { sel = "a, button", text, steps = 30 }) {
  const box = await page.evaluate(({ sel, src }) => {
    const re = new RegExp(src);
    const el = [...document.querySelectorAll(sel)].find((e) => {
      const r = e.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight)) return false;
      if (!re.test(e.textContent.trim().replace(/\s+/g, " "))) return false;
      // Skip anything covered (e.g. by a sticky header) at its centre.
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return top && (top === e || e.contains(top) || top.contains(e));
    });
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, { sel, src: text.source });
  if (!box) throw new Error("pointAt: nothing visible for " + sel + " " + text);
  await page.mouse.move(box.x, box.y, { steps: steps * SLOW });
  return box;
}

/** Points at an element, pauses briefly, then clicks it. */
export async function clickOn(page, opts) {
  const box = await pointAt(page, opts);
  await wait(page, 350);
  await page.mouse.click(box.x, box.y);
}

/** Types text one character at a time at a calm pace. */
export async function typeSlow(page, text, perChar = 140) {
  for (const ch of text) { await page.keyboard.type(ch); await wait(page, perChar); }
}

/** Walks down the page in screen-sized steps with a pause at each, up to maxSteps. */
export async function tour(page, { steps = 99, step = 0.8, ms = 1400, pause = 800, lead = 0 } = {}) {
  const vh = page.viewportSize().height;
  for (let i = 0; i < steps; i++) {
    const atEnd = await page.evaluate(() => scrollY + innerHeight >= document.scrollingElement.scrollHeight - 4);
    if (atEnd) break;
    if (lead) await wait(page, lead);
    await glide(page, { by: vh * step, ms });
    await wait(page, pause);
  }
}

export async function launch() {
  // On Windows (nav2.mjs run by Windows Node) film headed, so it draws on the GPU. Edge rather than Chrome:
  // the installed Chrome hands an automated launch to the copy already running and exits.
  if (process.platform === "win32") return chromium.launch({
    executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    headless: false,
    args: ["--hide-scrollbars", "--window-size=1320,1140", "--window-position=0,0", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling"],
  });
  return chromium.launch({ args: ["--hide-scrollbars"] });
}

/** Goes to a URL, waits for load, walks the page once so lazy images load, returns to the top. */
export async function prime(page, url, { settle = 1500 } = {}) {
  await page.goto(url, { waitUntil: "load", timeout: 180000 });
  await page.waitForTimeout(settle);
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  const vh = page.viewportSize().height;
  for (let y = 0; y < h; y += vh * 0.7) {
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);
}

/** Slow-motion factor: the page runs this many times slower while filmed, and the clip is sped back up. */
export const SLOW = 2;

/** Waits ms of video time. */
export const wait = (page, ms) => page.waitForTimeout(ms * SLOW);

/** Smoothly scrolls the window to y (or by dy) over ms, eased, driven by rAF inside the page. */
export async function glide(page, { to, by, ms = 2000 }) {
  await page.evaluate(({ to, by, ms }) => new Promise((done) => {
    const el = document.scrollingElement;
    document.documentElement.style.scrollBehavior = "auto";
    const from = el.scrollTop;
    const max = el.scrollHeight - innerHeight;
    const target = Math.max(0, Math.min(max, to ?? from + by));
    const t0 = performance.now();
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const step = () => {
      const now = performance.now();
      const t = Math.min(1, (now - t0) / ms);
      el.scrollTop = from + (target - from) * ease(t);
      if (t < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  }), { to, by, ms });
}

/**
 * Records the page with CDP screencast; stop() writes a constant-30fps H.264 clip.
 * realtime: no slow motion, so the clip runs at the page's real speed and its timings can be measured from it.
 * stop() resolves to { firstT }, the screencast time (seconds) of the clip's first frame.
 */
export async function record(page, outFile, { realtime = false } = {}) {
  const f = realtime ? 1 : SLOW;
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
    frames.push({ t: metadata.timestamp, data });
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  const vp = page.viewportSize();
  const dpr = await page.evaluate(() => devicePixelRatio);
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 95, maxWidth: Math.round(vp.width * dpr), maxHeight: Math.round(vp.height * dpr), everyNthFrame: 1 });
  await page.evaluate((f) => window.__setSlow?.(f), f);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / f });
  const tStart = Date.now() / 1000;
  return {
    async stop() {
      // Hold the last frame a moment so the clip ends on a still picture.
      await page.waitForTimeout(300 * f);
      await cdp.send("Page.stopScreencast");
      await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
      await page.evaluate(() => window.__setSlow?.(1)).catch(() => {});
      const tEnd = Date.now() / 1000;
      const dir = outFile + ".frames";
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      let list = "ffconcat version 1.0\n";
      // Durations are already divided by the slow-motion factor, so encodeFrames() plays the list as is.
      frames.forEach((fr, i) => {
        const name = `f${String(i).padStart(5, "0")}.jpg`;
        fs.writeFileSync(path.join(dir, name), Buffer.from(fr.data, "base64"));
        const next = i + 1 < frames.length ? frames[i + 1].t : Math.max(fr.t + 0.05, tEnd - tStart + frames[0].t);
        list += `file '${name}'\nduration ${((next - fr.t) / f).toFixed(4)}\n`;
      });
      list += `file 'f${String(frames.length - 1).padStart(5, "0")}.jpg'\n`;
      fs.writeFileSync(path.join(dir, "list.txt"), list);
      fs.writeFileSync(outFile + ".times.json", JSON.stringify(frames.map((x) => x.t)));
      const span = (frames.length ? frames.at(-1).t - frames[0].t : 0) / f;
      console.log(path.basename(outFile), `${frames.length} frames over ${span.toFixed(1)}s ≈ ${(frames.length / Math.max(span, 0.01)).toFixed(1)} fps`);
      // Windows has no ffmpeg here: win-film.sh encodes the frames from WSL.
      if (process.platform !== "win32") await encodeFrames(outFile);
      return { firstT: frames[0]?.t ?? null };
    },
  };
}

/**
 * Like record(), but the speed can change while filming: setSpeed(f) runs the page f times slower from now on
 * (its clock, timers, rAF and CSS/Web animations), and the clip plays every stretch back at real speed.
 * Used where page loads must stay real time (they're being timed) but the moves in between should be filmed
 * with more frames than the screencast manages in real time.
 * toVideo(t) turns an epoch-seconds time into seconds from the clip's first frame; valid after stop().
 */
export async function recordVariable(page, outFile) {
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    frames.push({ t: metadata.timestamp, data });
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  const vp = page.viewportSize();
  await cdp.send("Animation.enable");
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 95, maxWidth: vp.width, maxHeight: vp.height, everyNthFrame: 1 });
  // Speed changes in epoch seconds; the stretch from each one to the next ran f times slower.
  const switches = [{ t: Date.now() / 1000, f: 1 }];
  let origin = null;
  const virtual = (t) => {
    let v = 0;
    for (let i = 0; i < switches.length; i++) {
      const a = Math.max(switches[i].t, origin), b = Math.min(i + 1 < switches.length ? switches[i + 1].t : Infinity, t);
      if (b > a) v += (b - a) / switches[i].f;
    }
    return v;
  };
  let speed = 1;
  return {
    get speed() { return speed; },
    /** The page runs f times slower from now on; also call it again after a full page load, which resets the page clock. */
    async setSpeed(f) {
      await page.evaluate((f) => window.__setSlow?.(f), f).catch(() => {});
      await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / f });
      if (f !== speed) switches.push({ t: Date.now() / 1000, f });
      speed = f;
    },
    /** Waits ms of clip time at the current speed. */
    wait: (ms) => page.waitForTimeout(ms * speed),
    toVideo: (t) => virtual(t),
    async stop() {
      await page.waitForTimeout(300 * speed);
      const tEnd = Date.now() / 1000;
      await cdp.send("Page.stopScreencast");
      await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
      origin = frames[0].t;
      const dir = outFile + ".frames";
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      let list = "ffconcat version 1.0\n";
      frames.forEach((fr, i) => {
        const name = `f${String(i).padStart(5, "0")}.jpg`;
        fs.writeFileSync(path.join(dir, name), Buffer.from(fr.data, "base64"));
        const next = i + 1 < frames.length ? frames[i + 1].t : Math.max(fr.t + 0.05, tEnd);
        list += `file '${name}'\nduration ${(virtual(next) - virtual(fr.t)).toFixed(4)}\n`;
      });
      list += `file 'f${String(frames.length - 1).padStart(5, "0")}.jpg'\n`;
      fs.writeFileSync(path.join(dir, "list.txt"), list);
      fs.writeFileSync(outFile + ".times.json", JSON.stringify(frames.map((x) => virtual(x.t))));
      const span = virtual(frames.at(-1).t);
      console.log(path.basename(outFile), `${frames.length} frames over ${span.toFixed(1)}s of clip ≈ ${(frames.length / span).toFixed(1)} fps`);
      // Windows has no ffmpeg here: leave the frames for encodeFrames() in WSL.
      if (process.platform === "win32") return;
      await encodeFrames(outFile);
    },
  };
}

/** Encodes <outFile>.frames/list.txt (left by recordVariable) into outFile and removes the frames. */
export async function encodeFrames(outFile, dir = outFile + ".frames") {
  await run(FF, ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(dir, "list.txt"),
    "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "16", outFile]);
  fs.rmSync(dir, { recursive: true, force: true });
}
