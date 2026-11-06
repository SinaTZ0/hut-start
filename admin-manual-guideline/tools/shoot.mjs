/*===== Screenshots =====*/
// Takes a chapter's screenshots from the running app and records where each numbered marker goes.
//
//   node admin-manual-guideline/tools/shoot.mjs <chapter> [--base http://localhost:3100]
//
// A chapter's shots are listed in `chapters/<chapter>/shots.mjs`. Each shot writes `manual/images/<chapter>/<id>.png`
// and its markers into `chapters/<chapter>/shots.json`, in the image's own pixels, so the build draws the boxes on top
// of the picture instead of into it: the numbers stay sharp at any zoom and a re-shoot moves them with the page.

import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const args = process.argv.slice(2);
const chapter = args[0];
const base = args.includes("--base") ? args[args.indexOf("--base") + 1] : "http://localhost:3100";
if (!chapter) throw new Error("Usage: shoot.mjs <chapter> [--base <url>]");

const { shots } = await import(path.join(ROOT, "chapters", chapter, "shots.mjs"));
const outDir = path.join(ROOT, "manual", "images", chapter);
await mkdir(outDir, { recursive: true });

/*===== Helpers =====*/

/** The page-space box of a selector, or of a raw `{ x, y, width, height }`. Throws when the selector matches nothing. */
async function boxOf(page, target) {
  if (typeof target !== "string") return target;
  const box = await page.locator(target).first().boundingBox({ timeout: 5000 });
  if (!box) throw new Error(`Nothing to mark: ${target}`);
  return box;
}

/** The smallest box holding all the given boxes, grown by `pad` and kept inside the viewport. */
function around(boxes, pad, viewport) {
  const x = Math.max(0, Math.min(...boxes.map((b) => b.x)) - pad);
  const y = Math.max(0, Math.min(...boxes.map((b) => b.y)) - pad);
  const right = Math.min(viewport.width, Math.max(...boxes.map((b) => b.x + b.width)) + pad);
  const bottom = Math.min(viewport.height, Math.max(...boxes.map((b) => b.y + b.height)) + pad);
  return { x, y, width: right - x, height: bottom - y };
}

/*===== Shoot =====*/

const browser = await chromium.launch();
const context = await browser.newContext({ locale: "fa-IR", colorScheme: "light", deviceScaleFactor: 2 });
const record = {};

for (const shot of shots) {
  // An ordinary laptop's window, the one he most likely has.
  const viewport = shot.viewport ?? { width: 1366, height: 768 };
  const page = await context.newPage();
  await page.setViewportSize(viewport);
  await page.goto(base + shot.url, { waitUntil: "networkidle" });
  if (shot.before) await shot.before(page);
  await page.evaluate(() => document.fonts.ready);
  // Hover and focus rings would land in the picture; park the pointer in a corner.
  await page.mouse.move(viewport.width - 2, viewport.height - 2);
  // Page fades and menu openings would be caught halfway; wait until every finite animation has ended.
  await page.waitForFunction(
    () =>
      document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
    undefined,
    { timeout: 10_000 },
  );
  await page.waitForTimeout(300);

  /*------ Markers and crop ------*/
  const marks = [];
  for (const mark of shot.marks ?? []) marks.push({ ...mark, box: await boxOf(page, mark.target) });
  const clip =
    shot.clip === "viewport" || !shot.clip
      ? { x: 0, y: 0, ...viewport }
      : typeof shot.clip === "object" && !Array.isArray(shot.clip)
        ? shot.clip
        : around(await Promise.all([shot.clip].flat().map((t) => boxOf(page, t))), shot.pad ?? 24, viewport);
  // `wide`: the window's whole width, cropped only above and below, so he sees where on the page the part is.
  if (shot.wide) Object.assign(clip, { x: 0, width: viewport.width });

  await page.screenshot({ path: path.join(outDir, `${shot.id}.png`), clip });
  record[shot.id] = {
    width: Math.round(clip.width),
    height: Math.round(clip.height),
    marks: marks.map(({ n, style, inset, at, box }) => ({
      n,
      style: style ?? "box",
      inset: Boolean(inset),
      // `at: "end"`: the number inside the box at its end side, the box still outside (tools/build.mjs).
      ...(at ? { at } : {}),
      x: Math.round(box.x - clip.x),
      y: Math.round(box.y - clip.y),
      width: Math.round(box.width),
      height: Math.round(box.height),
    })),
  };
  console.info(`${chapter}/${shot.id}: ${record[shot.id].width}×${record[shot.id].height}, ${marks.length} marks`);
  await page.close();
}

await browser.close();
await writeFile(path.join(ROOT, "chapters", chapter, "shots.json"), JSON.stringify(record, null, 2) + "\n");
