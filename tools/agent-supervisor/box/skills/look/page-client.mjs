// @ts-check
/*===== look --person: the Page's Half =====*/
// Served into every preview page by the site's Vite config (`vite-plugins/person-look.ts`), but it acts only in the
// frame the app opens for `look --person` (named `spb-look`, out of sight in the person's chat tab), and in the studio's
// preview, where it says which page is shown (`spb-preview:location`, so the studio's Reload keeps it) and, when the
// address has a fragment (a page link in the chat, `/departments/ee#department-documents`), scrolls to that section
// and highlights it for a moment (`showSection`): everywhere else it returns at once. There it records what fails to load, and when the app asks, it scrolls through the page like `look` does and
// draws screenshots with modern-screenshot, in the person's own browser, on their network. They're drawn from the
// page's elements, not real pixels: no page can read its own pixels without asking.
//
// Messages, with the app (the frame's parent) only:
//   → { type: "spb-look:ready" }                               once the page has loaded
//   ← { type: "spb-look:capture", id, at?, viewportHeight, scale }
//   → { type: "spb-look:result", id, shots: { label, blob }[], report }  or  { type: "spb-look:result", id, error }
//   → { type: "spb-preview:location", path }                     in the preview, as the page moves (any origin: the
//                                                                  page's own address isn't a secret)

const FRAME_NAME = "spb-look";
/** Whole-page slices at most, and slices of one tall `at` element: as `look.mjs`. */
const MAX_SLICES = 6;
const MAX_ELEMENT_SLICES = 3;
/** Entries of each list kept; the report shows fewer. */
const MAX_ENTRIES = 50;
/** How long images may keep loading before the screenshots are taken anyway. */
const IMAGES_WAIT_MS = 10_000;

if (window.parent !== window) {
  if (window.name === FRAME_NAME) start();
  else {
    reportLocation();
    showSection();
  }
}

/*===== Location =====*/

/**
 * Tells the studio which page its preview shows: the studio can't read a sandboxed frame's address. The site moves
 * between pages without loading (client-side navigation), so the address is checked once a second. Not with the
 * Navigation API: the preview's frame has no origin of its own, and there the API has no entries and fires no events.
 */
function reportLocation() {
  let last = "";
  const report = () => {
    // The fragment as it reads: a heading the agent linked to is Persian.
    const path = location.pathname + location.search + safeDecode(location.hash);
    if (path === last) return;
    last = path;
    window.parent.postMessage({ type: "spb-preview:location", path }, "*");
  };
  report();
  setInterval(report, 1000);
}

/*===== Section =====*/

/** How long the highlight stays, fading out; the same without motion, as a ring that's then removed. */
const HIGHLIGHT_MS = 2600;
/** Room above the section for the site's sticky desktop header (76px). */
const HEADER_ROOM = 96;

/**
 * Scrolls to the section the address's fragment names and highlights it: the agent's link to a page it changed carries
 * the section it changed (AGENTS.md → Your Answer to the Admin). Waits for the page to load and its fonts and images
 * to settle first, so the section is where it will stay. A fragment that names nothing leaves the page at its top.
 */
function showSection() {
  const fragment = safeDecode(location.hash.slice(1));
  if (!fragment) return;
  const run = async () => {
    await document.fonts.ready;
    await imagesLoaded();
    await sleep(300);
    const element = findSection(fragment);
    if (!element) return;
    const top = element.getBoundingClientRect().top + window.scrollY - HEADER_ROOM;
    window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
    await sleep(100);
    highlight(element);
  };
  if (document.readyState === "complete") void run();
  else window.addEventListener("load", () => void run(), { once: true });
}

/**
 * The element a fragment names: the one with that `id`, or else the section of the heading that reads it (the same
 * text, then text that holds it), compared without spaces, `-`, `_`, the zero-width non-joiner or case, so a
 * heading the agent wrote with `-` for spaces still matches. A section without an `id` is found by its heading.
 * @param {string} fragment
 * @returns {Element | null}
 */
function findSection(fragment) {
  const byId = document.getElementById(fragment);
  if (byId) return byId;
  const wanted = loose(fragment);
  if (!wanted) return null;
  const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")];
  const heading =
    headings.find((element) => loose(element.textContent ?? "") === wanted) ??
    headings.find((element) => loose(element.textContent ?? "").includes(wanted));
  return heading ? (heading.closest("section") ?? heading) : null;
}

/** @param {string} text */
function loose(text) {
  return text.replace(/[\s\-_‌]+/g, "").toLowerCase();
}

/** @param {string} text */
function safeDecode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/**
 * A ring and a light tint over `element`'s box, above the page and out of the pointer's way, fading out with a CSS
 * animation (none with reduced motion), then removed. Drawn over the element rather than styled on it, so the page's
 * own styles are never touched.
 * @param {Element} element
 */
function highlight(element) {
  if (!document.getElementById("spb-highlight-style")) {
    const style = document.createElement("style");
    style.id = "spb-highlight-style";
    style.textContent = `
      @keyframes spb-highlight { 0% { opacity: 0 } 12% { opacity: 1 } 65% { opacity: 1 } 100% { opacity: 0 } }
      .spb-highlight {
        position: absolute; z-index: 2147483647; pointer-events: none; border-radius: 12px;
        border: 3px solid #f59e0b; background: rgb(245 158 11 / 0.1); box-shadow: 0 0 0 6px rgb(245 158 11 / 0.25);
        animation: spb-highlight ${HIGHLIGHT_MS}ms ease-in-out forwards;
      }
      @media (prefers-reduced-motion: reduce) { .spb-highlight { animation: none } }
    `;
    document.head.append(style);
  }
  // Inside the section's box, so the ring's glow isn't cut off at the window's edges by a full-width section.
  const inset = 6;
  const box = element.getBoundingClientRect();
  const ring = document.createElement("div");
  ring.className = "spb-highlight";
  ring.setAttribute("aria-hidden", "true");
  Object.assign(ring.style, {
    top: `${box.top + window.scrollY + inset}px`,
    left: `${box.left + window.scrollX + inset}px`,
    width: `${Math.max(0, box.width - 2 * inset)}px`,
    height: `${Math.max(0, box.height - 2 * inset)}px`,
  });
  document.body.append(ring);
  setTimeout(() => ring.remove(), HIGHLIGHT_MS);
}

/*===== Recording =====*/

function start() {
  /** @type {string[]} */
  const consoleErrors = [];
  /** @type {string[]} */
  const failedLoads = [];

  // An image, stylesheet or script that fails to load fires `error` on its element, which doesn't bubble: caught on
  // the way down. A script error fires on `window` itself.
  window.addEventListener(
    "error",
    (event) => {
      const target = /** @type {Partial<HTMLImageElement & HTMLLinkElement> | null} */ (event.target);
      const url =
        target && target !== /** @type {unknown} */ (window) ? (target.currentSrc ?? target.src ?? target.href) : "";
      // A broken <img> is reported with the page's images (`brokenImages`); this list is for the other files.
      if (url && !(target instanceof HTMLImageElement)) keep(failedLoads, `${tagOf(target)} ${url}`);
      else if (event.message) keep(consoleErrors, event.message);
    },
    true,
  );
  window.addEventListener("unhandledrejection", (event) => keep(consoleErrors, `unhandled: ${String(event.reason)}`));
  const originalError = console.error;
  console.error = (...args) => {
    const text = args.map(String).join(" ");
    // Vite's own HMR chatter isn't the page's problem.
    if (!text.includes("[vite]")) keep(consoleErrors, text.slice(0, 600));
    originalError.apply(console, args);
  };

  // The page's own width: a classic scrollbar (Windows) would take 15px of it, and a phone has none.
  const style = document.createElement("style");
  style.textContent = "html { scrollbar-width: none; }";
  document.head.append(style);

  /*------ Messages ------*/
  window.addEventListener("message", (event) => {
    // From the app that framed this page, and no one else; the answer goes back to its origin only.
    if (event.source !== window.parent) return;
    const message =
      /** @type {{ type?: string, id?: string, at?: string, viewportHeight?: number, scale?: number }} */ (
        event.data ?? {}
      );
    if (message.type !== "spb-look:capture" || typeof message.id !== "string") return;
    const reply = (/** @type {Record<string, unknown>} */ body) =>
      window.parent.postMessage({ type: "spb-look:result", id: message.id, ...body }, event.origin);
    capture({
      at: typeof message.at === "string" ? message.at : undefined,
      viewportHeight: Number(message.viewportHeight) || window.innerHeight,
      scale: Number(message.scale) || 1,
      consoleErrors,
      failedLoads,
    }).then(
      (result) => reply(result),
      (error) => reply({ error: `couldn't draw the page: ${error instanceof Error ? error.message : String(error)}` }),
    );
  });

  if (document.readyState === "complete") announceReady();
  else window.addEventListener("load", announceReady, { once: true });
}

/** Tells the app the page has loaded. Nothing in it is secret, so it goes to any origin; answers go to the asker's. */
function announceReady() {
  window.parent.postMessage({ type: "spb-look:ready" }, "*");
}

/*===== Capture =====*/

/**
 * Scrolls through the page, then draws it: screen-sized slices of the whole page, or of the `at` element.
 * @param {{ at?: string, viewportHeight: number, scale: number, consoleErrors: string[], failedLoads: string[] }} input
 */
async function capture({ at, viewportHeight, scale, consoleErrors, failedLoads }) {
  await document.fonts.ready;
  await imagesLoaded();

  /*------ Scroll Through ------*/
  // As `look.mjs`: scroll-triggered animations and lazy images only appear once scrolled to.
  const step = viewportHeight * 0.8;
  for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
    window.scrollTo(0, y);
    await sleep(120);
  }
  window.scrollTo(0, 0);
  await sleep(500);
  await imagesLoaded();

  // Loaded only when asked: every preview page carries this file, and few are ever drawn.
  const library = await import("virtual:spb-modern-screenshot");
  const domToCanvas = drawWith(library);
  const font = await fontOptions();
  const pageHeight = document.documentElement.scrollHeight;
  /** @type {{ label: string, blob: Blob }[]} */
  const shots = [];
  /** @type {string[]} */
  const notes = [];

  if (at) {
    /*------ One Element ------*/
    const element = findElement(at);
    if (!element) {
      notes.push(`nothing matches --at "${at}"`);
    } else {
      element.scrollIntoView({ block: "start" });
      await sleep(700);
      const canvas = await domToCanvas(element, { scale, font });
      const height = canvas.height / scale;
      const sliceHeight = height <= viewportHeight * 1.5 ? height : viewportHeight;
      const count = Math.min(MAX_ELEMENT_SLICES, Math.ceil(height / sliceHeight));
      for (let index = 0; index < count; index++) {
        const top = index * sliceHeight;
        shots.push({
          label: count === 1 ? at : `${at}, from ${Math.round(top)}px`,
          blob: await crop({ canvas, top: top * scale, height: Math.min(sliceHeight, height - top) * scale }),
        });
      }
      if (height > count * sliceHeight) notes.push(`"${at}" continues below the last slice`);
    }
  } else {
    /*------ The Whole Page ------*/
    // Each slice is drawn with the page scrolled to it, so what animates in as it's scrolled to is shown in; only the
    // slice is kept. The drawing stops at the last slice: a canvas can't be taller than about 32,000px.
    const count = Math.min(MAX_SLICES, Math.ceil(pageHeight / viewportHeight));
    const drawn = Math.min(pageHeight, count * viewportHeight);
    for (let index = 0; index < count; index++) {
      const top = index * viewportHeight;
      window.scrollTo(0, top);
      await sleep(400);
      const canvas = await domToCanvas(document.documentElement, { scale, height: drawn, font });
      const height = Math.min(viewportHeight, pageHeight - top);
      shots.push({
        label: `${top}px to ${top + height}px`,
        blob: await crop({ canvas, top: top * scale, height: height * scale }),
      });
    }
    if (pageHeight > drawn) notes.push(`the page is ${pageHeight}px tall; the slices stop at ${drawn}px`);
  }

  /*------ Report ------*/
  // A web font that fails inside a stylesheet fires no element's `error`.
  for (const face of document.fonts) if (face.status === "error") keep(failedLoads, `font ${face.family}`);
  const brokenImages = [...document.images]
    .filter((image) => image.complete && image.naturalWidth === 0 && (image.currentSrc || image.src))
    .map((image) => image.currentSrc || image.src);
  return {
    shots,
    report: {
      title: document.title,
      width: document.documentElement.clientWidth,
      height: pageHeight,
      userAgent: navigator.userAgent,
      brokenImages: [...new Set(brokenImages)].slice(0, MAX_ENTRIES),
      failedLoads,
      consoleErrors,
      notes,
    },
  };
}

/*===== Drawing =====*/

/**
 * modern-screenshot's `domToCanvas`, made to work in a page with no origin of its own (the studio frames the preview
 * sandboxed without `allow-same-origin`). The library reads the browser's default style of each kind of element from a
 * frame it adds to the page, to leave those styles out of the drawing; in such a page that frame gets an origin of its
 * own and can't be read ("Blocked a frame with origin null"). Without defaults it inlines every style, which made a
 * phone-sized page take longer than the 45 s a drawing may.
 *
 * So it gets a stand-in: a shadow root with no stylesheets, under a host that `all: initial` cuts off from the page's
 * inherited styles. An element in it has the browser's default style, as in the library's own frame.
 * @param {{ createContext: Function, domToCanvas: Function }} library
 * @returns {(node: Node, options: Record<string, unknown>) => Promise<HTMLCanvasElement>}
 */
function drawWith({ createContext, domToCanvas }) {
  if (window.origin !== "null") return (node, options) => domToCanvas(node, options);
  return async (node, options) => {
    const context = await createContext(node, { ...options, autoDestruct: true });
    context.sandbox = defaultStyleSandbox();
    return domToCanvas(context);
  };
}

/** What modern-screenshot uses of its helper frame (`getDefaultStyle`), over a shadow root in this page. */
function defaultStyleSandbox() {
  const host = document.createElement("div");
  host.style.cssText = "all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; overflow: hidden;";
  const shadow = host.attachShadow({ mode: "closed" });
  document.documentElement.append(host);
  return {
    contentWindow: {
      document: {
        createElement: (/** @type {string} */ name) => document.createElement(name),
        createElementNS: (/** @type {string} */ namespace, /** @type {string} */ name) =>
          document.createElementNS(namespace, name),
        // `appendChild` and `removeChild`, as on a body.
        body: shadow,
      },
      getComputedStyle: (/** @type {Element} */ element, /** @type {string | null} */ pseudo) =>
        window.getComputedStyle(element, pseudo),
    },
    remove: () => host.remove(),
  };
}

/*===== Fonts =====*/

/**
 * The page's web fonts, inlined, for modern-screenshot. Left to itself it skips another site's stylesheets (Google
 * Fonts, say), and the drawing falls back to the browser's font; given CSS, it uses it as is, so the fonts in it must
 * already be data URLs (a drawing can't load anything). Only the faces the browser actually loaded are inlined: it
 * fetches a subset (latin, arabic, …) only when the page uses it. `undefined` (its own search) when there are none.
 * @returns {Promise<{ cssText: string } | undefined>}
 */
async function fontOptions() {
  /** @type {string[]} */
  const faces = [];
  for (const sheet of document.styleSheets) await collectFaces({ sheet, faces });
  const loaded = new Set([...document.fonts].filter((face) => face.status === "loaded").map((face) => faceKey(face)));
  const used = faces.filter((face) => loaded.has(faceKey(descriptors(face))));
  const inlined = await Promise.all(used.map((face) => inlineUrls(face)));
  return inlined.length > 0 ? { cssText: inlined.join("\n") } : undefined;
}

/**
 * Adds a stylesheet's `@font-face` rules, and those of the sheets it imports, with their URLs made absolute.
 * @param {{ sheet: CSSStyleSheet, faces: string[] }} input
 */
async function collectFaces({ sheet, faces }) {
  const base = sheet.href ?? location.href;
  /** @type {CSSRuleList} */
  let rules;
  try {
    rules = sheet.cssRules;
  } catch {
    // Another site's stylesheet can't be read, only fetched; font services allow that.
    if (sheet.href) faces.push(...(await fetchFaces(sheet.href)));
    return;
  }
  for (const rule of rules) {
    if (rule instanceof CSSFontFaceRule) faces.push(absoluteUrls({ css: rule.cssText, base }));
    else if (rule instanceof CSSImportRule && rule.styleSheet) await collectFaces({ sheet: rule.styleSheet, faces });
  }
}

/**
 * The `@font-face` rules of another site's stylesheet, fetched (and those of the sheets it imports). None when it
 * can't be fetched: the drawing falls back to the browser's font there.
 * @param {string} href
 * @returns {Promise<string[]>}
 */
async function fetchFaces(href) {
  try {
    const css = await (await fetch(href)).text();
    const faces = (css.match(/@font-face\s*{[^}]*}/g) ?? []).map((face) => absoluteUrls({ css: face, base: href }));
    for (const [, imported] of css.matchAll(/@import\s+(?:url\()?["']?([^"')\s]+)["']?\)?/g)) {
      faces.push(...(await fetchFaces(new URL(imported, href).href)));
    }
    return faces;
  } catch {
    return [];
  }
}

/**
 * A face's descriptors, read from its `@font-face` rule, with the browser's defaults.
 * @param {string} css
 */
function descriptors(css) {
  const read = (/** @type {string} */ name) => new RegExp(`${name}\\s*:\\s*([^;}]+)`).exec(css)?.[1]?.trim();
  return {
    family: read("font-family") ?? "",
    weight: read("font-weight") ?? "normal",
    style: read("font-style") ?? "normal",
    unicodeRange: read("unicode-range") ?? "U+0-10FFFF",
  };
}

/**
 * What tells one face from another, written the same way whether it comes from a rule or from `document.fonts`
 * (which writes `400` for `normal`, and `U+0-FF` for `U+0000-00FF`).
 * @param {{ family: string, weight: string, style: string, unicodeRange: string }} face
 */
function faceKey({ family, weight, style, unicodeRange }) {
  const name = family.replace(/^["']|["']$/g, "").toLowerCase();
  const weights = weight
    .replace(/\bnormal\b/, "400")
    .replace(/\bbold\b/, "700")
    .trim();
  const ranges = unicodeRange
    .split(",")
    .map((range) =>
      range
        .trim()
        .replace(/^U\+/i, "")
        .split("-")
        .map((hex) => parseInt(hex, 16))
        .join("-"),
    )
    .join(",");
  return `${name}|${weights}|${style.trim()}|${ranges}`;
}

/**
 * A rule with each `url(…)` replaced by the file's data URL. One that can't be fetched stays a URL (and the drawing
 * falls back to the browser's font for that face).
 * @param {string} css
 */
async function inlineUrls(css) {
  let result = css;
  for (const [match, , url] of css.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/g)) {
    if (url.startsWith("data:")) continue;
    try {
      const blob = await (await fetch(url)).blob();
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener("load", () => resolve(String(reader.result)));
        reader.addEventListener("error", () => reject(reader.error));
        reader.readAsDataURL(blob);
      });
      result = result.replace(match, `url("${dataUrl}")`);
    } catch {
      // Left as a URL.
    }
  }
  return result;
}

/**
 * CSS with its `url(…)`s made absolute against `base`, so they still point at the fonts once embedded elsewhere.
 * @param {{ css: string, base: string }} input
 */
function absoluteUrls({ css, base }) {
  return css.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (match, quote, url) => {
    if (url.startsWith("data:")) return match;
    try {
      return `url(${quote}${new URL(url, base).href}${quote})`;
    } catch {
      return match;
    }
  });
}

/*===== Helpers =====*/

/**
 * The element `at` names: a CSS selector, or `text=…` for the innermost element showing that text (as Playwright).
 * @param {string} at
 * @returns {Element | null}
 */
function findElement(at) {
  if (at.startsWith("text=")) {
    const wanted = at.slice(5).trim().toLowerCase();
    let found = /** @type {Element | null} */ (null);
    for (const element of document.body.querySelectorAll("*")) {
      if (element instanceof HTMLElement && element.innerText?.toLowerCase().includes(wanted)) found = element;
    }
    return found;
  }
  try {
    return document.querySelector(at);
  } catch {
    return null;
  }
}

/** Resolves once every image has loaded or failed, or after `IMAGES_WAIT_MS`. */
async function imagesLoaded() {
  const pending = [...document.images].filter((image) => !image.complete);
  if (pending.length === 0) return;
  await Promise.race([
    Promise.all(
      pending.map(
        (image) =>
          new Promise((resolve) => {
            image.addEventListener("load", resolve, { once: true });
            image.addEventListener("error", resolve, { once: true });
          }),
      ),
    ),
    sleep(IMAGES_WAIT_MS),
  ]);
}

/**
 * A band of the canvas as a PNG.
 * @param {{ canvas: HTMLCanvasElement, top: number, height: number }} input
 * @returns {Promise<Blob>}
 */
function crop({ canvas, top, height }) {
  const band = document.createElement("canvas");
  band.width = canvas.width;
  band.height = Math.max(1, Math.round(height));
  band.getContext("2d")?.drawImage(canvas, 0, -Math.round(top));
  return new Promise((resolve, reject) =>
    band.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("the browser couldn't encode a PNG"))), "image/png"),
  );
}

/**
 * Adds an entry to a list once, while it has room.
 * @param {string[]} list
 * @param {string} entry
 */
function keep(list, entry) {
  if (list.length < MAX_ENTRIES && !list.includes(entry)) list.push(entry);
}

/** @param {unknown} element */
function tagOf(element) {
  const tag = element instanceof Element ? element.tagName.toLowerCase() : "";
  return tag === "img" ? "image" : tag === "link" ? "stylesheet" : tag === "script" ? "script" : tag || "file";
}

/** @param {number} ms */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
