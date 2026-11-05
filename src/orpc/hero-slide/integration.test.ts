import { randomUUID } from "node:crypto";

import { call } from "@orpc/server";
import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { db } from "#/db/client.server";
import { articleDraft, articleDraftAsset, feedArticle, heroSlide } from "#/db/schema";
import { EMPTY_CONTENT, type ArticleContent } from "#/orpc/article-draft/content";
import { createDraft, publishDraft, saveDraft, unpublishDraft } from "#/orpc/article-draft/service";
import {
  addHeroSlideProcedure,
  listHeroSlidesProcedure,
  moveHeroSlideProcedure,
  removeHeroSlideProcedure,
  searchHeroCandidatesProcedure,
} from "#/orpc/hero-slide/procedure";
import type { ChosenSlide } from "#/orpc/hero-slide/repository";
import { addSlide, listSlides } from "#/orpc/hero-slide/service";
import { posterPlaces } from "#/orpc/hero-slide/slides";
import type { FeedItem } from "#/orpc/home-feed/contract";
import { getHomeFeed } from "#/orpc/home-feed/service";

// The role check is under test too, so the session comes from the request's own test header.
vi.mock("#/lib/auth.server", () => ({
  getRequestSession: (headers: Headers) => {
    const role = headers.get("x-test-role");
    return Promise.resolve(role ? { user: { id: "test-user", role, status: "active" } } : null);
  },
}));

/*===== Setup =====*/
// Runs against the real database (`DATABASE_URL`). Every article is written here and goes with the run, its slide too. The
// carousel holds five, so the slides a developer chose are set aside for the run and put back after it.

const userId = "test-user";
const made: string[] = [];
let setAside: (typeof heroSlide.$inferSelect)[] = [];

beforeAll(async () => {
  setAside = await db.delete(heroSlide).returning();
});

afterAll(async () => {
  await db.delete(heroSlide);
  if (setAside.length > 0) await db.insert(heroSlide).values(setAside).onConflictDoNothing();
  const drafts = await db.select().from(articleDraft).where(inArray(articleDraft.id, made));
  const live = drafts.flatMap((draft) => draft.feedArticleId ?? []);
  if (live.length > 0) await db.delete(feedArticle).where(inArray(feedArticle.id, live));
  await db.delete(articleDraft).where(inArray(articleDraft.id, made));
  await db.$client.end();
});

function callAs(role: string | null) {
  const headers = new Headers(role ? { "x-test-role": role } : {});
  return { context: { headers } };
}

/** A live written article with a cover and one photo in its body. */
async function liveArticle() {
  const draft = await createDraft({ db, userId });
  made.push(draft.id);
  const cover = `article/${randomUUID()}/full.webp`;
  const inBody = `article/${randomUUID()}/full.webp`;
  await db.insert(articleDraftAsset).values([
    { draftId: draft.id, key: cover },
    { draftId: draft.id, key: inBody },
  ]);
  const content: ArticleContent = {
    ...EMPTY_CONTENT,
    kind: "news",
    title: "عنوان آزمون",
    summary: "خلاصه آزمون",
    cover: { src: cover, width: 1600, height: 800 },
    body: {
      type: "doc",
      content: [{ type: "image", attrs: { src: inBody, alt: "", width: 1600, height: 1200 } }],
    },
  };
  const save = await saveDraft({ db, id: draft.id, version: draft.version, content });
  if (save.kind !== "success") throw new Error("expected the save to work");
  const live = await publishDraft({ db, userId, id: draft.id, version: save.version });
  if (live.kind !== "success" || !live.draft.publishedOn) throw new Error("expected the publish to work");
  const [row] = await db
    .select()
    .from(articleDraft)
    .where(inArray(articleDraft.id, [draft.id]));
  if (!row?.feedArticleId) throw new Error("expected a live row");
  return { draft: live.draft, content, articleId: row.feedArticleId, cover, inBody };
}

const slideOf = async (articleId: string) =>
  (await listSlides({ db })).slides.find((slide) => slide.articleId === articleId);

/*===== Who Reaches It =====*/
describe("the hero menu's access", () => {
  const id = randomUUID();
  const attempts = (role: string | null) => [
    () => call(listHeroSlidesProcedure, undefined, callAs(role)),
    () => call(searchHeroCandidatesProcedure, { q: "" }, callAs(role)),
    () => call(addHeroSlideProcedure, { articleId: id, photo: "x" }, callAs(role)),
    () => call(moveHeroSlideProcedure, { id, direction: "up" }, callAs(role)),
    () => call(removeHeroSlideProcedure, { id }, callAs(role)),
  ];

  it("turns away visitors and users who aren't admins, from every procedure", async () => {
    for (const attempt of attempts(null)) await expect(attempt()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    for (const attempt of attempts("user")) await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

/*===== Slides =====*/
describe("hero slides", () => {
  it("take only a photo of their own article, and show on the home page with it", async () => {
    const { articleId, inBody } = await liveArticle();

    expect(await addSlide({ db, userId, articleId, photo: "https://example.com/elsewhere.jpg" })).toEqual({
      kind: "not-its-photo",
    });
    expect(await addSlide({ db, userId, articleId, photo: inBody })).toEqual({ kind: "success" });
    expect(await addSlide({ db, userId, articleId, photo: inBody })).toEqual({ kind: "already" });

    const slide = (await getHomeFeed({ db })).heroSlides.find((item) => item.id === articleId);
    expect(slide?.imageUrl).toContain(inBody.replace("full.webp", "md.webp"));
  });

  it("go when a publish leaves their photo out, saying so, and when the article is taken off the site", async () => {
    const first = await liveArticle();
    await addSlide({ db, userId, articleId: first.articleId, photo: first.inBody });

    // Published again without the body's photo: the slide goes, and the answer says so.
    const save = await saveDraft({
      db,
      id: first.draft.id,
      version: first.draft.version,
      content: { ...first.content, body: { type: "doc", content: [] } },
    });
    if (save.kind !== "success") throw new Error("expected the save to work");
    const republished = await publishDraft({ db, userId, id: first.draft.id, version: save.version });
    expect(republished).toMatchObject({ kind: "success", heroSlideDropped: true });
    expect(await slideOf(first.articleId)).toBeUndefined();

    const second = await liveArticle();
    await addSlide({ db, userId, articleId: second.articleId, photo: second.cover });
    expect(await slideOf(second.articleId)).toBeDefined();
    await unpublishDraft({ db, userId, id: second.draft.id });
    expect(await slideOf(second.articleId)).toBeUndefined();
  });
});

/*===== The Old Site's Slides =====*/
const poster = (id: string): FeedItem => ({
  id,
  kind: "occasion",
  category: "university",
  title: id,
  summary: null,
  publishedOn: null,
  url: `/articles/${id}`,
  imageUrl: `https://hut.ac.ir/${id}.jpg`,
});
const chose = (id: string, shown = true) =>
  ({
    slide: { photo: shown ? "photo" : "gone" },
    article: { id, imageUrl: "photo", body: null },
  }) as unknown as ChosenSlide;

describe("the old site's slides", () => {
  it("fill the places the shown choices leave, in their order, and skip one that was chosen", () => {
    const posters = ["p1", "p2", "p3", "p4"].map(poster);
    const places = (chosen: ChosenSlide[]) =>
      posterPlaces({ chosen, posters }).map(({ id, shown }) => `${id}:${shown ? "in" : "out"}`);

    expect(places([])).toEqual(["p1:in", "p2:in", "p3:in", "p4:in"]);
    expect(places([chose("a"), chose("b")])).toEqual(["p1:in", "p2:in", "p3:in", "p4:out"]);
    // A choice whose photo is gone takes no place; a chosen poster isn't listed twice.
    expect(places([chose("a"), chose("b", false), chose("p2")])).toEqual(["p1:in", "p3:in", "p4:in"]);
    expect(places(["a", "b", "c", "d", "e"].map((id) => chose(id)))).toEqual(["p1:out", "p2:out", "p3:out", "p4:out"]);
  });
});
