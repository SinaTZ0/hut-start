import { chromium } from "@playwright/test";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const b = await chromium.launch();
const res = {};
for (let run = 0; run < 3; run++) for (const [name, url] of [["old", "https://hut.ac.ir/"], ["new", "https://new.hut.ac.ir/"]]) {
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1000 }, userAgent: UA });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  let bytes = 0, reqs = 0;
  cdp.on("Network.requestWillBeSent", () => reqs++);
  cdp.on("Network.loadingFinished", (e) => (bytes += e.encodedDataLength));
  await p.goto(url, { waitUntil: "load", timeout: 180000 });
  const nav = await p.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; const fcp = performance.getEntriesByName("first-contentful-paint")[0]; return { load: n.loadEventStart, dcl: n.domContentLoadedEventEnd, fcp: fcp?.startTime }; });
  await p.waitForTimeout(4000);
  const r = { ...nav, MB: bytes / 1e6, reqs };
  (res[name] ??= []).push(r);
  console.log(name, run, JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v * 100) / 100]))));
  await ctx.close();
}
const med = (a) => a.sort((x, y) => x - y)[1];
for (const k of ["old", "new"]) console.log("MEDIAN", k, ["load", "dcl", "fcp", "MB", "reqs"].map((f) => f + "=" + med(res[k].map((r) => r[f])).toFixed(2)).join(" "));
await b.close();
