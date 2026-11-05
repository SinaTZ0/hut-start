import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

import { eq, inArray, isNotNull } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "#/db/client.server";
import { articleDraft, articleDraftAsset, feedArticle, feedPlacement, heroSlide } from "#/db/schema";
import { EMPTY_CONTENT, type ArticleContent } from "#/orpc/article-draft/content";
import { createDraft, publishDraft, saveDraft } from "#/orpc/article-draft/service";
import { SOURCE_ORIGIN } from "#/orpc/home-feed/constants";
import type { FeedItem } from "#/orpc/home-feed/contract";
import { findSlides } from "#/orpc/hero-slide/repository";
import { findNewestWrittenArticles } from "#/orpc/home-feed/repository";
import {
  getArticle,
  getHomeFeed,
  mixWritten,
  syncHomeFeed,
  type FetchPage,
  type Measure,
} from "#/orpc/home-feed/service";

// The sync's checks are about what's mirrored, so they turn off the written articles mixed into the feed: the article
// editor's tests publish some while these run, and a developer's database may hold others.
vi.mock("#/orpc/home-feed/repository", { spy: true });
// So do the hero's slides, which the hero's tests choose while these run.
vi.mock("#/orpc/hero-slide/repository", { spy: true });

/*===== Home Feed Sync =====*/
// Runs against the real database (`DATABASE_URL`, after `pnpm db:push`), with the old site replaced by the fixtures.
// A sync replaces the whole feed, so the mirrored feed already there is saved first and put back afterwards. Written
// articles have their drafts pointing at them and a sync doesn't touch them, so they're left where they are. The hero's
// slides of mirrored articles go with them when they're deleted, so those are put back too.

const homePage = readFileSync(new URL("fixtures/home.html", import.meta.url), "utf8");
const articlePage = readFileSync(new URL("fixtures/article.html", import.meta.url), "utf8");

// The fixtures' photos and files aren't fetched: every one measures as unknown.
const measure: Measure = { image: async () => null, file: async () => null };

let saved: { articles: (typeof feedArticle.$inferSelect)[]; placements: (typeof feedPlacement.$inferSelect)[] };

/**
 * The old site as the fixtures, counting the article pages read. Only the festival story's page is in them; every
 * other article's page loads without an article in it.
 */
function fakeSite({ home = homePage }: { home?: string } = {}) {
  const site = { articlePages: 0, fetchPage: (async () => "") as FetchPage };
  site.fetchPage = async (url) => {
    if (url === `${SOURCE_ORIGIN}/`) return home;
    site.articlePages++;
    return url.includes("/quran-festival") ? articlePage : "<html><body></body></html>";
  };
  return site;
}

beforeAll(async () => {
  saved = {
    articles: await db.select().from(feedArticle).where(isNotNull(feedArticle.url)),
    placements: await db.select().from(feedPlacement),
  };
});

afterAll(async () => {
  await db.transaction(async (tx) => {
    // Read now, not when the run began: the hero's tests set slides aside and put them back while this one runs.
    const slides = await tx.select().from(heroSlide);
    await tx.delete(feedArticle).where(isNotNull(feedArticle.url));
    if (saved.articles.length > 0) await tx.insert(feedArticle).values(saved.articles);
    if (saved.placements.length > 0) await tx.insert(feedPlacement).values(saved.placements);
    // Only the mirrored articles' slides went with them: a written article's was never touched.
    const mirrored = new Set(saved.articles.map((article) => article.id));
    const gone = slides.filter((slide) => mirrored.has(slide.articleId));
    if (gone.length > 0) await tx.insert(heroSlide).values(gone).onConflictDoNothing();
  });
  await db.$client.end();
});

describe("home feed sync", () => {
  beforeEach(() => {
    vi.mocked(findNewestWrittenArticles).mockResolvedValue([]);
    vi.mocked(findSlides).mockResolvedValue([]);
  });
  afterEach(() => {
    vi.mocked(findNewestWrittenArticles).mockReset();
    vi.mocked(findSlides).mockReset();
  });

  it("mirrors the old homepage, reading a new article's page once for its full title", async () => {
    const site = fakeSite();

    const first = await syncHomeFeed({ db, fetchPage: site.fetchPage, measure, pauseMs: 0 });
    if (first.kind !== "success") throw new Error("expected the sync to succeed");

    const feed = await getHomeFeed({ db });
    // A card links to its article page here once the old one has been read with an article in it.
    expect(feed.news.map((item) => item.url)).toEqual(["https://hut.ac.ir/fa/w/sports-week", "/articles/19148970"]);
    // The cut-short title is replaced by the article page's; the story and the achievement are one article.
    expect(feed.achievements[0]?.title).toBe(
      "درخشش دو دانشجوی دانشگاه صنعتی همدان در مرحله نیمه‌نهایی چهلمین جشنواره قرآن و عترت",
    );
    expect(feed.achievements[0]?.id).toBe(feed.news[1]?.id);
    // Every notice tab feeds «latest»; the placeholder image counts as none.
    expect(feed.notices.latest).toHaveLength(5);
    expect(feed.notices.latest.filter((item) => item.imageUrl?.includes("placeholder"))).toEqual([]);
    expect(feed.spotlight?.title).toBe("طرح احوال پرسی پسا جنگ");

    // Nothing new on the second run: no article page is read again.
    const pagesBefore = site.articlePages;
    const second = await syncHomeFeed({ db, fetchPage: site.fetchPage, measure, pauseMs: 0 });
    expect(second).toMatchObject({ kind: "success", summary: { added: 0, updated: 0, removed: 0, enriched: 0 } });
    expect(site.articlePages).toBe(pagesBefore);
  });

  it("keeps an article's page after the old homepage drops the article", async () => {
    const site = fakeSite();
    await syncHomeFeed({ db, fetchPage: site.fetchPage, measure, pauseMs: 0 });
    expect(await getArticle({ db, id: "19148970" })).toMatchObject({ kind: "success", article: { kind: "news" } });

    // The story (news and an achievement) leaves the old homepage: its cards go, its page stays.
    const dropped = fakeSite({ home: homePage.replaceAll("/fa/w/quran-festival", "/fa/w/next-story") });
    const run = await syncHomeFeed({ db, fetchPage: dropped.fetchPage, measure, pauseMs: 0 });
    expect(run).toMatchObject({ kind: "success", summary: { removed: 1 } });
    expect((await getHomeFeed({ db })).achievements.map((item) => item.url)).not.toContain("/articles/19148970");
    expect(await getArticle({ db, id: "19148970" })).toMatchObject({ kind: "success", article: { kind: "news" } });
  });

  it("leaves written articles alone", async () => {
    const draft = await createDraft({ db, userId: "test-user" });
    try {
      const content = { ...EMPTY_CONTENT, kind: "news" as const, title: "نوشته‌شده اینجا", summary: "خلاصه" };
      const save = await saveDraft({ db, id: draft.id, version: draft.version, content });
      if (save.kind !== "success") throw new Error("expected the save to work");
      await publishDraft({ db, userId: "test-user", id: draft.id, version: save.version });
      const before = await db.select().from(feedArticle).where(eq(feedArticle.pageId, draft.pageId));
      expect(before).toHaveLength(1);

      const run = await syncHomeFeed({ db, fetchPage: fakeSite().fetchPage, measure, pauseMs: 0 });

      expect(run.kind).toBe("success");
      expect(await db.select().from(feedArticle).where(eq(feedArticle.pageId, draft.pageId))).toEqual(before);
      expect(await getArticle({ db, id: draft.pageId })).toMatchObject({ kind: "success" });
    } finally {
      await db.delete(feedArticle).where(eq(feedArticle.pageId, draft.pageId));
      await db.delete(articleDraft).where(eq(articleDraft.id, draft.id));
    }
  });

  it("keeps the last good feed when the old homepage can't be read or has changed", async () => {
    const before = await getHomeFeed({ db });

    const down = await syncHomeFeed({
      db,
      measure,
      fetchPage: async () => {
        throw new Error("timeout");
      },
    });
    const changed = await syncHomeFeed({
      db,
      measure,
      fetchPage: async () => "<html><body>new layout</body></html>",
    });

    expect(down.kind).toBe("source-failed");
    expect(changed.kind).toBe("source-failed");
    expect(await getHomeFeed({ db })).toEqual(before);
  });
});

const item = (id: string, publishedOn: string | null): FeedItem => ({
  id,
  kind: "news",
  category: "university",
  title: id,
  summary: null,
  publishedOn,
  url: `/articles/${id}`,
  imageUrl: null,
});

describe("written articles on the home page", () => {
  it("go ahead of mirrored ones that are older or from the same day, which keep their order", () => {
    const mirrored = [
      item("newer", "2026-11-05"),
      item("same-day", "2026-11-03"),
      item("older", "2026-11-01"),
      item("undated", null),
    ];
    const written = [item("w1", "2026-11-04"), item("w2", "2026-11-03"), item("w3", "2026-11-02")];

    expect(mixWritten({ mirrored, written }).map(({ id }) => id)).toEqual([
      "newer",
      "w1",
      "w2",
      "same-day",
      "w3",
      "older",
      "undated",
    ]);
    expect(mixWritten({ mirrored: mirrored.slice(0, 1), written }).map(({ id }) => id)).toEqual([
      "newer",
      "w1",
      "w2",
      "w3",
    ]);
  });

  it("show under their block once published, and an occasion poster stays out of it", async () => {
    const drafts: string[] = [];
    // Letters only: publishing turns digits into Persian ones.
    const word = randomUUID().replace(/[^a-f]/g, "");
    const write = async (changes: Partial<ArticleContent>, publish = true) => {
      const draft = await createDraft({ db, userId: "test-user" });
      drafts.push(draft.id);
      const photo = `article/${randomUUID()}/full.webp`;
      await db.insert(articleDraftAsset).values({ draftId: draft.id, key: photo });
      const content: ArticleContent = {
        ...EMPTY_CONTENT,
        summary: "خلاصه",
        cover: { src: photo, width: 1600, height: 900 },
        ...changes,
      };
      const save = await saveDraft({ db, id: draft.id, version: draft.version, content });
      if (save.kind !== "success") throw new Error("expected the save to work");
      if (publish) await publishDraft({ db, userId: "test-user", id: draft.id, version: save.version });
    };

    try {
      await write({ kind: "notice", category: "industry", title: `live ${word}` });
      await write({ kind: "notice", category: "industry", title: `draft ${word}` }, false);
      await write({ kind: "occasion", title: `poster ${word}` });

      const feed = await getHomeFeed({ db });
      const titles = (items: FeedItem[]) => items.map(({ title }) => title).filter((title) => title.includes(word));
      expect(titles(feed.notices.industry)).toEqual([`live ${word}`]);
      expect(titles(feed.notices.latest)).toEqual([`live ${word}`]);
      expect(titles(feed.notices.graduate)).toEqual([]);
      expect(titles(feed.heroSlides)).toEqual([]);
    } finally {
      const rows = await db.select().from(articleDraft).where(inArray(articleDraft.id, drafts));
      const live = rows.flatMap((row) => row.feedArticleId ?? []);
      if (live.length > 0) await db.delete(feedArticle).where(inArray(feedArticle.id, live));
      await db.delete(articleDraft).where(inArray(articleDraft.id, drafts));
    }
  });
});
