// Chapter 2, navigation walk: films each site from an empty tab with a cold cache, in real time, into
// clips/nav-<side>.mp4, and writes clips/nav-<side>.json with every timed step and every address-bar change.
// Usage (from the repo root): node .tmp-claude/showcase/nav2.mjs [old|new ...]
//
// Both sides run the same choreography with the same fixed durations (holds, scrolls, pointer moves), so the
// only thing that differs between the two clocks is how long each page took to render.
// Page loads are filmed in real time; the moves between them run SLOW times slower and are played back at real
// speed, which gives the scrolling about twice the frames the screencast manages in real time.
import fs from "node:fs";
import { launch, openPage, recordVariable, glide, throttle } from "./rec-lib.mjs";

// CLIPS_DIR is set when Windows Node films into its own folder; win-film.sh copies the result back.
const CLIPS = process.env.CLIPS_DIR ?? ".tmp-claude/showcase/clips";
/** Filmed size; compose scales it to 942×736. 1280 keeps both sites on their desktop layout. */
export const VIEW = { width: 1280, height: 1000 };

const SITES = {
  old: {
    home: "https://hut.ac.ir/",
    article: { link: "درخشش دو دانشجو", url: "درخشش-دو-دانشجو", text: "درخشش دو دانشجو" },
    next: { link: "برگزاری مسابقات ورزشی", url: "برگزاری-مسابقات", text: "برگزاری مسابقات ورزشی" },
  },
  new: {
    home: "https://new.hut.ac.ir/",
    article: { link: "درخشش دو دانشجو", url: "/articles/19154842", text: "درخشش دو دانشجو" },
    next: { link: "برگزاری مسابقات ورزشی", url: "/articles/19155182", text: "برگزاری مسابقات ورزشی" },
  },
};

/*===== Timing helpers =====*/

const SLOW = 2;
const now = () => Date.now() / 1000;
// Path only: the old site's links carry the previous page's address in ?redirect=.
const has = (part) => (u) => { try { return decodeURIComponent(new URL(String(u)).pathname).includes(part); } catch { return false; } };

/**
 * True once the page shows its finished above-the-fold picture: the document is parsed, fonts are in,
 * the expected text is on the page and every image inside the viewport has decoded.
 * The load event isn't used: the old homepage fires it ~20 s after it looks finished (slow off-screen requests),
 * and the new site moves between pages without a document load at all.
 * While a view transition runs (the new site's page fade) the screen still shows the old page's snapshot,
 * so the step isn't over until the transition has finished.
 */
const rendered = ({ text, title, exactTitle }) => document.readyState !== "loading"
  && document.fonts.status === "loaded"
  && !document.documentElement.matches(":active-view-transition")
  && !document.getAnimations().some((a) => String(a.effect?.pseudoElement ?? "").includes("view-transition") && a.playState === "running")
  && (!text || document.body.innerText.includes(text))
  && (!title || document.title.includes(title))
  && (!exactTitle || document.title === exactTitle)
  && [...document.images].filter((i) => { const r = i.getBoundingClientRect(); return r.width > 2 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(i).visibility !== "hidden"; }).every((i) => i.complete && i.naturalWidth > 0)
  // CSS background pictures that are actually on screen (the old homepage's hero photo is one) must have finished
  // downloading. On a grid of points, only the top visible layer counts: walking down from the topmost element,
  // stop at the first background picture, image or opaque fill, and skip anything invisible (a slideshow's hidden
  // slides sit under the shown one). rec-lib raises the resource-timing buffer so no entry is dropped.
  && (() => {
    const shown = (el) => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const c = getComputedStyle(e); if (c.opacity === "0" || c.visibility === "hidden") return false; } return true; };
    const urls = new Set();
    for (let x = 0.04; x < 1; x += 0.12) for (let y = 0.04; y < 1; y += 0.12) {
      for (const el of document.elementsFromPoint(innerWidth * x, innerHeight * y)) {
        if (!shown(el)) continue;
        const c = getComputedStyle(el);
        const found = [...c.backgroundImage.matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1]).filter((u) => !u.startsWith("data:"));
        if (found.length) { found.forEach((u) => urls.add(u)); break; }
        if (/^(IMG|VIDEO|CANVAS|SVG)$/i.test(el.tagName) || /^rgb\(/.test(c.backgroundColor)) break;
      }
    }
    return [...urls].every((u) => performance.getEntriesByName(u).some((e) => e.responseEnd > 0));
  })();

/** Moves the pointer from `from` to `to` over ms of clip time, eased, so both sides spend the same time. */
async function moveTo(p, rec, from, to, ms) {
  const t0 = Date.now(), real = ms * rec.speed;
  for (;;) {
    const t = Math.min(1, (Date.now() - t0) / real);
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    await p.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
    if (t >= 1) break;
    await p.waitForTimeout(10);
  }
}

/** Page offset (y) and box of the first visible link whose text contains text. */
const linkBox = (p, text) => p.evaluate((text) => {
  const a = [...document.querySelectorAll("a[href]")].find((a) => a.textContent.replace(/\s+/g, " ").includes(text) && a.getBoundingClientRect().height > 0);
  if (!a) return null;
  // Aim at the title line inside a card, not the middle of its picture.
  const target = [...a.querySelectorAll("h1,h2,h3,h4,h5,span,div,p")].reverse().find((e) => e.children.length === 0 && e.textContent.includes(text)) ?? a;
  // The first line of the title's text itself: a block-level title can be much wider than its words.
  const range = document.createRange();
  range.selectNodeContents(target);
  const r = range.getClientRects()[0] ?? target.getBoundingClientRect();
  return { pageY: r.top + scrollY + r.height / 2, x: r.left + r.width / 2, h: r.height };
}, text);

/*===== Walk =====*/

/**
 * Runs the walk and returns { steps, urls, backs } in epoch seconds (the screencast's clock).
 * A step runs from its trigger (Enter, click, back) until rendered() holds on the destination, in real time;
 * everything between steps runs at SLOW.
 */
async function walk(p, rec, site) {
  const steps = [], urls = [], backs = [];
  const wait = (ms) => rec.wait(ms);
  p.on("framenavigated", (f) => { if (f === p.mainFrame() && f.url() !== "about:blank") urls.push({ t: now(), url: f.url() }); });
  const timed = async (name, go, arrived, check) => {
    await rec.setSpeed(1);
    const start = now();
    await go();
    await p.waitForURL(arrived, { waitUntil: "commit", timeout: 180000 });
    await p.waitForFunction(rendered, check, { timeout: 180000, polling: 30 });
    steps.push({ name, start, end: now() });
    await rec.setSpeed(SLOW);
  };
  let mouse = { x: VIEW.width * 0.5, y: VIEW.height * 0.85 };
  /** Scrolls a link to 45% of the screen height in two calm moves, then points at it and clicks it. */
  const scrollAndClick = async (name, to) => {
    const box = await linkBox(p, to.link);
    if (!box) throw new Error("no link " + to.link);
    const target = Math.max(0, box.pageY - VIEW.height * 0.45);
    const from = await p.evaluate(() => scrollY);
    await glide(p, { to: from + (target - from) * 0.55, ms: 1800 });
    await wait(700);
    await glide(p, { to: target, ms: 1600 });
    await wait(900);
    const b = await linkBox(p, to.link);
    const dest = { x: b.x, y: b.pageY - (await p.evaluate(() => scrollY)) };
    await moveTo(p, rec, mouse, dest, 1300);
    mouse = dest;
    await wait(600);
    await timed(name, () => p.mouse.click(dest.x, dest.y), has(to.url), { title: to.text });
  };
  const back = async (name, arrived, check) => {
    // The pointer leaves the page for the browser's back button, which overlay.mjs draws, pressed at the step's start.
    await p.evaluate(() => window.__hideCursor?.());
    await wait(1000);
    backs.push({ t: now() });
    await timed(name, () => p.goBack({ waitUntil: "commit", timeout: 180000 }), arrived, check);
  };

  /*------ 1. Empty tab, then the homepage address is entered ------*/
  await wait(1200);
  let homeUrl;
  await timed("home", async () => { await p.goto(site.home, { waitUntil: "commit", timeout: 180000 }); homeUrl = p.url(); }, () => true, { text: site.article.text });
  const homeTitle = await p.title();
  await wait(1800);
  /*------ 2. Down the homepage to the first article ------*/
  await scrollAndClick("article", site.article);
  await wait(1800);
  /*------ 3. Down the article to the second one ------*/
  await scrollAndClick("next", site.next);
  await wait(1800);
  /*------ 4. Back twice ------*/
  await back("back1", has(site.article.url), { title: site.article.text });
  await wait(1400);
  await back("back2", (u) => String(u) === homeUrl, { text: site.article.text, exactTitle: homeTitle });
  await rec.setSpeed(1);
  await wait(2500);
  return { steps, urls, backs, homeUrl };
}

/*===== Run =====*/

const sides = process.argv.slice(2).length ? process.argv.slice(2) : ["old", "new"];
const browser = await launch();
for (const side of sides) {
  // One side at a time: the screencast keeps its frame rate and the two sites don't share the connection.
  const page = await openPage(browser, { viewport: VIEW });
  // Both sides on the same simulated Fast 4G connection, so the comparison doesn't depend on this machine's line.
  await throttle(page);
  const rec = await recordVariable(page, `${CLIPS}/nav-${side}.mp4`);
  let out;
  try { out = await walk(page, rec, SITES[side]); } finally { await rec.stop(); }
  // All times as seconds into the clip.
  const v = rec.toVideo;
  const json = {
    view: VIEW,
    homeUrl: out.homeUrl,
    steps: out.steps.map((s) => ({ name: s.name, start: v(s.start), end: v(s.end) })),
    urls: out.urls.map((u) => ({ t: v(u.t), url: u.url })),
    backs: out.backs.map((b) => ({ t: v(b.t) })),
  };
  fs.writeFileSync(`${CLIPS}/nav-${side}.json`, JSON.stringify(json, null, 1));
  const s = json.steps.map((x) => `${x.name} ${(x.end - x.start).toFixed(3)}`).join(" · ");
  console.log(side, s, "total", (json.steps.at(-1).end - json.steps[0].start).toFixed(3));
  await page.context().close();
}
await browser.close();
