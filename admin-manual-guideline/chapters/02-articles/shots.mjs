/*===== Chapter 2: What an Article Is =====*/
// The screenshots of chapter 2, taken by `tools/shoot.mjs`, signed out: what visitors see of an article. Each one shows
// the whole window, so he can tell where on the site the marked part is. The home page needs a written article on the
// site, newer than the mirrored news, so it leads «تازه‌های دانشگاه».

/** A written article on the home page: its address is `/articles/a` and ten more letters, a mirrored one's is digits. */
const WRITTEN = 'a[href^="/articles/a"]';

export const shots = [
  {
    id: "home-news",
    url: "/",
    before: async (page) => {
      // The section's heading just below the sticky header, the notices panel beside it.
      await page.locator("#home-news").evaluate((heading) => {
        window.scrollTo(0, heading.getBoundingClientRect().top + window.scrollY - 110);
      });
    },
    // Down to the first two stories: the photos further down come from the old site and don't load on a local copy.
    clip: { x: 0, y: 0, width: 1366, height: 580 },
    marks: [
      { n: 1, target: "#home-news" },
      { n: 2, target: `${WRITTEN} >> nth=0` },
    ],
  },
  {
    id: "article-page",
    url: "/",
    before: async (page) => {
      const href = await page.locator(WRITTEN).first().getAttribute("href");
      await page.goto(new URL(href, page.url()).href, { waitUntil: "networkidle" });
    },
    marks: [{ n: 1, target: "main h1" }],
  },
];
