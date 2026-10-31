// Films each scene of the showcase into clips/<name>.mp4.
// Usage (from the repo root): node .tmp-claude/showcase/record.mjs [scene ...]   (no names = all scenes)
import fs from "node:fs";
import { launch, openPage, prime, glide, record, wait, tour, clickOn, pointAt, typeSlow, SLOW } from "./rec-lib.mjs";

const OLD = "https://hut.ac.ir";
const NEW = "https://new.hut.ac.ir";
// Chapter 7 films the new site from a local production server: the phone layout there isn't live yet.
// Windows Edge reaches the WSL server through WSL's localhost forwarding.
const LOCAL = process.env.LOCAL_URL ?? "http://localhost:3000";
// Chapters 3 and 4 hold two seconds after every scroll, so each screen can be read.
const HOLD = 2000;
// CLIPS_DIR is set when Windows Node films into its own folder (win-film.sh). Chapter 2 is filmed by nav2.mjs.
const CLIPS = process.env.CLIPS_DIR ?? ".tmp-claude/showcase/clips";

/*===== Helpers =====*/

/**
 * Waits out a full page load started by a click (the old site reloads for every filter and link). A new document
 * starts with a real-time clock, so the slow-motion factor is set again for its timers and animations.
 */
async function afterLoad(p, before) {
  await p.waitForURL((u) => u.href !== before, { timeout: 60000 });
  await p.waitForLoadState("load", { timeout: 180000 });
  await p.evaluate((f) => window.__setSlow?.(f), SLOW).catch(() => {});
}

/** Moves the pointer onto a box and clicks it. */
async function clickBox(p, box) {
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 30 * SLOW });
  await wait(p, 350);
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/*===== Scenes =====*/

/** Each scene gets a primed page and a running recorder; it only performs the moves. */
const desktop = {
  /*------ 1. Home ------*/
  "home-old": { url: `${OLD}/`, run: async (p) => { await wait(p, 2500); await tour(p, { steps: 10 }); await wait(p, 1000); } },
  // Section by section: each one comes up under the header and holds, then the footer.
  "home-new": {
    url: `${NEW}/`,
    run: async (p) => {
      const stops = await p.evaluate(() => {
        const header = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
        const kids = [...document.querySelector("main").children].filter((e) => e.getBoundingClientRect().height > 40).slice(1);
        return kids.map((e) => Math.round(e.getBoundingClientRect().top + scrollY - header));
      });
      await wait(p, 5000);
      for (const to of stops) {
        await glide(p, { to, ms: 1500 });
        await wait(p, 5000);
      }
      await glide(p, { to: 1e6, ms: 1500 });
      await wait(p, 2000);
    },
  },

  /*------ 2b. Main menu (no longer in the video) ------*/
  "menu-old": {
    url: `${OLD}/`,
    run: async (p) => {
      await wait(p, 1000);
      for (const t of [/^دانشگاه$/, /^آموزش$/, /^پژوهش$/, /^دانشجویی/]) {
        await pointAt(p, { sel: "a.has-more-svg", text: t, steps: 25 });
        await wait(p, 2300);
      }
    },
  },
  "menu-new": {
    url: `${NEW}/`,
    run: async (p) => {
      await wait(p, 1000);
      for (const t of [/^دانشگاه$/, /^آموزش$/, /^پژوهش و فناوری$/, /^زندگی دانشجویی$/]) {
        await pointAt(p, { sel: "header button", text: t, steps: 25 });
        await wait(p, 2300);
      }
      await p.keyboard.press("Escape");
      await wait(p, 800);
    },
  },

  /*------ 3. News ------*/
  // The old side keeps its earlier take (the list, scrolled): the filter-then-article version hits the old site's
  // «خطای غیر منتظره‌ای به وجود آمد» toast in Edge every time, and its article link never opens.
  "news-old": { url: `${OLD}/web/hut/اخبار`, run: async (p) => { await wait(p, 2000); await tour(p, { steps: 3 }); await wait(p, 800); } },
  "news-new": {
    url: `${NEW}/news`,
    run: async (p) => {
      await wait(p, 2000);
      await clickOn(p, { text: /^اطلاعیه‌ها/ });
      await wait(p, 2000);
      await clickOn(p, { text: /^آموزش\s*[۰-۹٬]+$/ });
      await wait(p, 2000);
      await clickOn(p, { sel: "[role=combobox]", text: /^همه سال‌ها/ });
      await wait(p, 1200);
      await clickOn(p, { sel: "[role=option]", text: /^[۰-۹]{4}/ });
      await wait(p, 2200);
      await clickOn(p, { sel: "main a[href*='/articles/']", text: /\S/ });
      await wait(p, 2500);
      await tour(p, { steps: 2, pause: HOLD });
      await wait(p, 800);
    },
  },

  /*------ 4. Departments ------*/
  "groups-old": { url: `${OLD}/groups`, run: async (p) => { await wait(p, 2000); await glide(p, { by: 550, ms: 1600 }); await wait(p, HOLD); } },
  "ee-old": { url: "http://ee.hut.ac.ir/", run: async (p) => { await wait(p, 2000); await tour(p, { steps: 4, pause: HOLD }); } },
  "groups-new": { url: `${NEW}/departments`, run: async (p) => { await wait(p, 2000); await tour(p, { steps: 2, pause: HOLD }); } },
  "ee-new": { url: `${NEW}/departments/ee`, run: async (p) => { await wait(p, 2500); await tour(p, { steps: 5, pause: HOLD }); } },

  /*------ 5. Phone book ------*/
  "phonebook-old": {
    url: `${OLD}/تلفن-داخلی`,
    run: async (p) => {
      await wait(p, 1500);
      // Its pager first: the table shows a few rows a page.
      await clickBox(p, await p.locator("input[value='2']").first().boundingBox());
      await wait(p, 2000);
      const box = await p.evaluate(() => {
        const r = [...document.querySelectorAll("input")].map((i) => i.getBoundingClientRect()).find((r) => r.top > 200 && r.width > 100);
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      });
      await p.mouse.move(box.x + box.width - 40, box.y + box.height / 2, { steps: 50 });
      await wait(p, 300);
      await p.mouse.click(box.x + box.width - 40, box.y + box.height / 2);
      await typeSlow(p, "کامپیوتر");
      await p.keyboard.press("Enter");
      await wait(p, 3500);
    },
  },
  "phonebook-new": {
    url: `${NEW}/phonebook`,
    run: async (p) => {
      await wait(p, 1500);
      // Filter by division, open an office's full list, point at an extension (a call link), then search.
      await clickOn(p, { sel: "main button", text: /^گروه‌های آموزشی/ });
      await wait(p, 2000);
      await glide(p, { by: 450, ms: 1500 });
      await wait(p, 1500);
      await clickOn(p, { sel: "main button", text: /^همه [۰-۹]+ نفر$/ });
      await wait(p, 2000);
      await pointAt(p, { sel: "main a[href^='tel:']", text: /\S/ });
      await wait(p, 1500);
      await glide(p, { to: 0, ms: 1500 });
      await wait(p, 800);
      const box = await p.locator("main input").first().boundingBox();
      await p.mouse.move(box.x + box.width - 60, box.y + box.height / 2, { steps: 50 });
      await p.mouse.click(box.x + box.width - 60, box.y + box.height / 2);
      await typeSlow(p, "کامپیوتر");
      await wait(p, 2200);
      await glide(p, { by: 500, ms: 1500 });
      await wait(p, 1800);
    },
  },

  /*------ 6. Calendar ------*/
  // The page is short, so a full scroll lands on the footer: stop with the download button at the bottom edge and hold.
  "calendar-old": {
    url: `${OLD}/web/edu/تقویم-آموزشی`,
    run: async (p) => {
      await wait(p, 2000);
      const to = await p.evaluate(() => {
        const b = [...document.querySelectorAll("a, button")].find((e) => /دانلود تقویم/.test(e.textContent));
        return b ? scrollY + b.getBoundingClientRect().bottom + 50 - innerHeight : 500;
      });
      await glide(p, { to, ms: 1600 });
      await wait(p, 4000);
    },
  },
  "calendar-new": {
    url: `${NEW}/calendar`,
    run: async (p) => {
      await wait(p, 1500);
      await glide(p, { by: 600, ms: 1500 });
      await wait(p, 1000);
      await clickOn(p, { text: /^۱۴۰۴$/ });
      await wait(p, 2500);
      await tour(p, { steps: 1 });
      await wait(p, 3500);
    },
  },

  /*------ 8. English ------*/
  "en-old": { url: "https://en.hut.ac.ir/en", run: async (p) => { await wait(p, 2000); await tour(p, { steps: 2 }); await wait(p, 800); } },
  "en-new": {
    url: `${NEW}/departments/ee`,
    run: async (p) => {
      await wait(p, 1500);
      await clickOn(p, { sel: "header a", text: /^English$/ });
      await wait(p, 3000);
      await tour(p, { steps: 2 });
      await wait(p, 1000);
    },
  },
};

/*------ 9. Dark mode (new site only) ------*/
// The hero is a photo and barely changes in dark mode, so the switch happens over the news section, then the walk
// goes on through two more sections and into the achievements list to show the choice carries to the next page.
const dark = {
  "dark-new": {
    url: `${NEW}/`,
    run: async (p) => {
      const at = (t) => p.evaluate((t) => {
        const h = [...document.querySelectorAll("main h2")].find((e) => e.textContent.includes(t));
        return Math.round(h.getBoundingClientRect().top + scrollY - 150);
      }, t);
      await wait(p, 1500);
      await glide(p, { to: await at("تازه‌های دانشگاه"), ms: 1600 });
      await wait(p, 1500);
      await clickOn(p, { sel: "header button[aria-label='حالت تیره']", text: /^$/ });
      await wait(p, 2500);
      await glide(p, { to: await at("تقویم آموزشی"), ms: 1600 });
      await wait(p, 2000);
      await glide(p, { to: await at("دستاوردها و افتخارات"), ms: 1600 });
      await wait(p, 2000);
      await clickOn(p, { sel: "main a[href*='kind=achievement']", text: /\S/ });
      await wait(p, 3000);
    },
  },
};
Object.assign(desktop, dark);

/*------ 7. Phones, filmed side by side ------*/
async function phones(browser) {
  const [po, pn] = await Promise.all([openPage(browser, { phone: true }), openPage(browser, { phone: true })]);
  await Promise.all([prime(po, `${OLD}/`), prime(pn, `${LOCAL}/`)]);
  const [ro, rn] = await Promise.all([record(po, `${CLIPS}/phone-old.mp4`), record(pn, `${CLIPS}/phone-new.mp4`)]);
  const moves = async (p) => { await wait(p, 2500); await tour(p, { steps: 9, step: 0.75, ms: 1300, pause: 700, lead: 3000 }); await wait(p, 1000); };
  await Promise.all([moves(po), moves(pn)]);
  // Pad the shorter one so both clips end together.
  await Promise.all([ro.stop(), rn.stop()]);
}

/*===== Run =====*/

const only = process.argv.slice(2);
const browser = await launch();
const names = Object.keys(desktop).filter((n) => !only.length || only.includes(n));
// Old pages take ~20 s each to load, so prime a few at once.
// Filming runs one scene at a time so the screencast keeps its frame rate.
const queue = [...names];
let lock = Promise.resolve();
const exclusive = (fn) => { const next = lock.then(fn); lock = next.catch(() => {}); return next; };
await Promise.all([0, 1, 2].map(async () => {
  while (queue.length) {
    const name = queue.shift();
    const page = await openPage(browser);
    try {
      await prime(page, desktop[name].url);
      await exclusive(async () => {
        await page.evaluate(() => scrollTo(0, 0));
        await page.waitForTimeout(500);
        const r = await record(page, `${CLIPS}/${name}.mp4`, { realtime: !!desktop[name].realtime });
        try { await desktop[name].run(page); } finally {
          await r.stop();
        }
      });
    } catch (e) {
      console.log("SCENE FAILED", name, e.message.split("\n")[0]);
    }
    await page.context().close();
  }
}));
if (!only.length || only.includes("phones")) await phones(browser);
await browser.close();
