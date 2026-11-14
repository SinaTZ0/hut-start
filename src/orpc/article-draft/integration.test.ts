import { randomUUID } from "node:crypto";

import { call } from "@orpc/server";
import { eq, inArray } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, describe, expect, it, vi } from "vitest";

import { db } from "#/db/client.server";
import { articleDraft, articleDraftAsset, feedArticle, media, user } from "#/db/schema";
import { objectUrl } from "#/lib/storage.server";
import { discardFileJob } from "#/lib/stored-file.server";
import type { ArticleContent } from "#/orpc/article-draft/content";
import {
  cancelArticleDraftScheduleProcedure,
  createArticleDraftProcedure,
  deleteArticleDraftProcedure,
  discardArticleDraftProcedure,
  findArticleDraftForPageProcedure,
  getArticleDraftProcedure,
  listArticleDraftsProcedure,
  previewArticleDraftProcedure,
  publishArticleDraftProcedure,
  saveArticleDraftProcedure,
  scheduleArticleDraftProcedure,
  unpublishArticleDraftProcedure,
  uploadArticleFileProcedure,
  uploadArticlePhotoProcedure,
} from "#/orpc/article-draft/procedure";
import {
  cancelSchedule,
  createDraft,
  deleteDraft,
  discardChanges,
  getDraft,
  previewDraft,
  publishDraft,
  publishDueDrafts,
  saveDraft,
  scheduleDraft,
  unpublishDraft,
  uploadDraftFile,
  uploadDraftPhoto,
} from "#/orpc/article-draft/service";
import type { ArticleBody } from "#/orpc/home-feed/article-body";
import { getArticle, listArchive } from "#/orpc/home-feed/service";
import { deleteReleasedMedia } from "#/orpc/media/service";
import { overwriteGetLocale } from "#/paraglide/runtime";

// The role check is under test too, so the session comes from the request's own test header.
vi.mock("#/lib/auth.server", () => ({
  getRequestSession: (headers: Headers) => {
    const role = headers.get("x-test-role");
    return Promise.resolve(role ? { user: { id: "test-user", role, status: "active" } } : null);
  },
}));

/*===== Setup =====*/
// Runs against the real database (`DATABASE_URL`). Every draft is made here and goes with the run, its live row too.

const userId = "test-user";
const made: string[] = [];

afterAll(async () => {
  const drafts = await db.select().from(articleDraft).where(inArray(articleDraft.id, made));
  const live = drafts.flatMap((draft) => draft.feedArticleId ?? []);
  if (live.length > 0) await db.delete(feedArticle).where(inArray(feedArticle.id, live));
  await db.delete(articleDraft).where(inArray(articleDraft.id, made));
  await db.$client.end();
});

/*===== Helpers =====*/
const text = (value: string): ArticleBody => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: value }] }],
});

/** Everything publishing asks for. */
const whole = (changes: Partial<ArticleContent> = {}): ArticleContent => ({
  kind: "news",
  category: null,
  title: "عنوان آزمون",
  summary: "خلاصه آزمون",
  body: text("متن آزمون"),
  cover: null,
  generalImage: null,
  source: "",
  en: null,
  ...changes,
});

const key = () => `file/${randomUUID()}.pdf`;
const file = (href: string) => ({
  type: "attachment" as const,
  attrs: { href, label: "فایل", ext: "pdf", size: null },
});

async function newDraft() {
  const draft = await createDraft({ db, userId });
  made.push(draft.id);
  return draft;
}

/** A new draft with this content saved, at the version the next action needs. */
async function saved(content: ArticleContent) {
  const draft = await newDraft();
  const result = await saveDraft({ db, id: draft.id, version: draft.version, content });
  if (result.kind !== "success") throw new Error("expected the save to work");
  return { ...draft, version: result.version };
}

async function published(content: ArticleContent) {
  const draft = await saved(content);
  const result = await publishDraft({ db, userId, id: draft.id, version: draft.version });
  if (result.kind !== "success") throw new Error("expected the publish to work");
  return result.draft;
}

/** What a visitor gets at the article's address. */
async function publicPage(pageId: string) {
  const result = await getArticle({ db, id: pageId });
  return result.kind === "success" ? result.article : null;
}

function callAs(role: string | null) {
  const headers = new Headers(role ? { "x-test-role": role } : {});
  return { context: { headers } };
}

/*===== Who Reaches It =====*/
describe("article drafts' access", () => {
  const id = randomUUID();
  /** A call to every procedure, as this role. */
  const attempts = (role: string | null) => [
    () => call(listArticleDraftsProcedure, undefined, callAs(role)),
    () => call(getArticleDraftProcedure, { id }, callAs(role)),
    () => call(previewArticleDraftProcedure, { id }, callAs(role)),
    () => call(findArticleDraftForPageProcedure, { pageId: "a0000000000" }, callAs(role)),
    () => call(createArticleDraftProcedure, undefined, callAs(role)),
    () => call(saveArticleDraftProcedure, { id, version: 1, content: whole() }, callAs(role)),
    () => call(publishArticleDraftProcedure, { id, version: 1 }, callAs(role)),
    () => call(scheduleArticleDraftProcedure, { id, version: 1, publishAt: new Date() }, callAs(role)),
    () => call(cancelArticleDraftScheduleProcedure, { id, version: 1 }, callAs(role)),
    () => call(unpublishArticleDraftProcedure, { id }, callAs(role)),
    () => call(discardArticleDraftProcedure, { id, version: 1 }, callAs(role)),
    () => call(deleteArticleDraftProcedure, { id }, callAs(role)),
    () => call(uploadArticlePhotoProcedure, { id, file: new File(["x"], "x.png") }, callAs(role)),
    () => call(uploadArticleFileProcedure, { id, file: new File(["x"], "x.pdf") }, callAs(role)),
  ];

  it("turns away visitors and users who aren't admins, from every procedure", async () => {
    for (const attempt of attempts(null)) await expect(attempt()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    for (const attempt of attempts("user")) await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("lets an admin through", async () => {
    const list = await call(listArticleDraftsProcedure, undefined, callAs("admin"));
    expect(Array.isArray(list)).toBe(true);
  });
});

/*===== What Visitors See =====*/
describe("what visitors can read", () => {
  it("shows nothing of a draft or a scheduled article", async () => {
    const word = `آزمون${randomUUID().slice(0, 8)}`;
    const draft = await saved(whole({ title: word }));

    expect(await publicPage(draft.pageId)).toBeNull();
    expect((await listArchive({ db, input: { q: word } })).total).toBe(0);

    await db
      .update(articleDraft)
      .set({ publishAt: new Date(Date.now() + 86_400_000) })
      .where(eq(articleDraft.id, draft.id));
    const scheduled = await getDraft({ db, id: draft.id });
    expect(scheduled).toMatchObject({ draft: { state: "scheduled" } });
    expect(await publicPage(draft.pageId)).toBeNull();
    expect((await listArchive({ db, input: { q: word } })).total).toBe(0);
  });

  it("shows a published article, and its later edits only once they're published", async () => {
    const draft = await published(whole({ title: "نسخه اول" }));
    expect(draft.state).toBe("published");
    expect(await publicPage(draft.pageId)).toMatchObject({ id: draft.pageId, title: "نسخه اول" });

    const edit = await saveDraft({
      db,
      id: draft.id,
      version: draft.version,
      content: { ...draft.content, title: "نسخه دوم" },
    });
    if (edit.kind !== "success") throw new Error("expected the save to work");
    expect(edit.state).toBe("changed");
    expect(await publicPage(draft.pageId)).toMatchObject({ title: "نسخه اول" });

    const again = await publishDraft({ db, userId, id: draft.id, version: edit.version });
    expect(again).toMatchObject({ kind: "success", draft: { state: "published" } });
    expect(await publicPage(draft.pageId)).toMatchObject({ title: "نسخه دوم" });
  });

  it("previews the working copy for the admin, while visitors keep what's live", async () => {
    const draft = await published(whole({ title: "نسخه اول" }));
    const edit = await saveDraft({
      db,
      id: draft.id,
      version: draft.version,
      content: { ...draft.content, title: "نسخه دوم" },
    });
    if (edit.kind !== "success") throw new Error("expected the save to work");

    expect(await previewDraft({ db, id: draft.id })).toMatchObject({
      visitorsSee: "older",
      article: { id: draft.pageId, title: "نسخه دوم", publishedOn: draft.publishedOn },
    });
    expect(await publicPage(draft.pageId)).toMatchObject({ title: "نسخه اول" });

    // A page can't be drawn without knowing what it's filed under, whatever else is missing.
    const blank = await newDraft();
    expect(await previewDraft({ db, id: blank.id })).toMatchObject({ visitorsSee: "nothing", article: null });
  });

  it("gets addresses for an article's photos and files, not their places in the bucket", async () => {
    const photo = `article/${randomUUID()}/full.webp`;
    const pdf = key();
    const draft = await newDraft();
    await db.insert(articleDraftAsset).values([
      { draftId: draft.id, key: photo },
      { draftId: draft.id, key: pdf },
    ]);
    const word = `نشانی${randomUUID().slice(0, 8)}`;
    const content = whole({
      title: word,
      cover: { src: photo, width: 1600, height: 900 },
      body: {
        type: "doc",
        content: [
          { type: "image", attrs: { src: photo, alt: "", width: 1600, height: 900 } },
          { type: "gallery", attrs: { images: [{ src: photo, alt: "" }] } },
          file(pdf),
        ],
      },
    });
    const edit = await saveDraft({ db, id: draft.id, version: draft.version, content });
    if (edit.kind !== "success") throw new Error("expected the save to work");
    await publishDraft({ db, userId, id: draft.id, version: edit.version });

    const page = await publicPage(draft.pageId);
    expect(page?.body.content).toEqual([
      { type: "image", attrs: { src: objectUrl(photo), alt: "", width: 1600, height: 900 } },
      { type: "gallery", attrs: { images: [{ src: objectUrl(photo), alt: "" }] } },
      file(objectUrl(pdf)),
    ]);
    const { items } = await listArchive({ db, input: { q: word } });
    // A card needs less of the photo than the page does.
    expect(items).toMatchObject([
      { url: `/articles/${draft.pageId}`, imageUrl: objectUrl(photo.replace("full", "md")) },
    ]);
  });

  it("takes an article off the site and brings it back at the same address", async () => {
    const draft = await published(whole());

    const off = await unpublishDraft({ db, userId, id: draft.id });
    expect(off).toMatchObject({ kind: "success", draft: { state: "draft", pageId: draft.pageId } });
    expect(await publicPage(draft.pageId)).toBeNull();

    if (off.kind !== "success") throw new Error("expected the unpublish to work");
    await publishDraft({ db, userId, id: draft.id, version: off.draft.version });
    expect(await publicPage(draft.pageId)).toMatchObject({ id: draft.pageId });
  });

  it("puts back what's on the site when the changes are discarded", async () => {
    const draft = await published(whole({ title: "روی سایت" }));
    const edit = await saveDraft({
      db,
      id: draft.id,
      version: draft.version,
      content: { ...draft.content, title: "تغییر" },
    });
    if (edit.kind !== "success") throw new Error("expected the save to work");

    const back = await discardChanges({ db, userId, id: draft.id, version: edit.version });
    expect(back).toMatchObject({ kind: "success", draft: { state: "published", content: { title: "روی سایت" } } });
  });
});

/*===== Older Tabs =====*/
describe("an older tab", () => {
  it("can't overwrite newer text or publish what its admin hasn't seen", async () => {
    const draft = await saved(whole({ title: "متن تازه" }));
    const older = draft.version - 1;

    expect(await saveDraft({ db, id: draft.id, version: older, content: whole({ title: "متن کهنه" }) })).toEqual({
      kind: "conflict",
    });
    expect(await publishDraft({ db, userId, id: draft.id, version: older })).toEqual({ kind: "conflict" });
    expect(await getDraft({ db, id: draft.id })).toMatchObject({ draft: { content: { title: "متن تازه" } } });
    expect(await publicPage(draft.pageId)).toBeNull();
  });
});

/*===== What Publishing Asks For =====*/
describe("scheduling", () => {
  const MINUTE = 60_000;

  /** A new article with this content, scheduled to go live a minute from now, and the moment just after that. */
  async function scheduled(content: ArticleContent) {
    const draft = await saved(content);
    const publishAt = new Date(Date.now() + MINUTE);
    const result = await scheduleDraft({ db, userId, id: draft.id, version: draft.version, publishAt });
    if (result.kind !== "success") throw new Error("expected the schedule to work");
    return { draft: result.draft, due: new Date(publishAt.getTime() + 1000) };
  }

  it("publishes a due article once, with what was saved by then, and not before its time", async () => {
    const { draft, due } = await scheduled(whole());
    const later = await saveDraft({
      db,
      id: draft.id,
      version: draft.version,
      content: whole({ title: "عنوان تازه" }),
    });
    expect(later).toMatchObject({ kind: "success", state: "scheduled" });

    await publishDueDrafts({ db, now: new Date(due.getTime() - 5000) });
    expect(await publicPage(draft.pageId)).toBeNull();

    expect((await publishDueDrafts({ db, now: due })).published).toBeGreaterThanOrEqual(1);
    expect((await publicPage(draft.pageId))?.title).toBe("عنوان تازه");

    const after = await getDraft({ db, id: draft.id });
    if (after.kind !== "success") throw new Error("expected the draft");
    expect(after.draft).toMatchObject({ state: "published", publishAt: null });

    // A second look finds nothing to do for it: its version doesn't move again.
    await publishDueDrafts({ db, now: due });
    expect(await getDraft({ db, id: draft.id })).toMatchObject({ draft: { version: after.draft.version } });
  });

  it("leaves what's live alone until an article's changes are due", async () => {
    const live = await published(whole());
    const changed = await saveDraft({
      db,
      id: live.id,
      version: live.version,
      content: whole({ title: "عنوان تازه" }),
    });
    if (changed.kind !== "success") throw new Error("expected the save to work");
    const publishAt = new Date(Date.now() + MINUTE);
    await scheduleDraft({ db, userId, id: live.id, version: changed.version, publishAt });

    expect((await publicPage(live.pageId))?.title).toBe("عنوان آزمون");
    await publishDueDrafts({ db, now: new Date(publishAt.getTime() + 1000) });
    expect((await publicPage(live.pageId))?.title).toBe("عنوان تازه");
  });

  it("stays off the site when it has stopped being publishable, without trying again", async () => {
    const { draft, due } = await scheduled(whole());
    const emptied = await saveDraft({ db, id: draft.id, version: draft.version, content: whole({ title: "" }) });
    if (emptied.kind !== "success") throw new Error("expected the save to work");

    await publishDueDrafts({ db, now: due });
    expect(await publicPage(draft.pageId)).toBeNull();
    const after = await getDraft({ db, id: draft.id });
    if (after.kind !== "success") throw new Error("expected the draft");
    expect(after.draft.state).toBe("draft");
    expect(after.draft.publishAt).toBeNull();
    expect(after.draft.publishMissedAt).toBeInstanceOf(Date);

    // Fixed, it waits for the admin: a half-typed title mustn't go out the moment it becomes valid.
    const fixed = await saveDraft({ db, id: draft.id, version: after.draft.version, content: whole() });
    if (fixed.kind !== "success") throw new Error("expected the save to work");
    await publishDueDrafts({ db, now: due });
    expect(await publicPage(draft.pageId)).toBeNull();

    const sent = await publishDraft({ db, userId, id: draft.id, version: fixed.version });
    expect(sent).toMatchObject({ kind: "success", draft: { publishMissedAt: null } });
  });

  it("doesn't publish one that was cancelled, and refuses a time that has passed or a draft that isn't complete", async () => {
    const { draft, due } = await scheduled(whole());
    const cancelled = await cancelSchedule({ db, userId, id: draft.id, version: draft.version });
    expect(cancelled).toMatchObject({ kind: "success", draft: { state: "draft", publishAt: null } });
    await publishDueDrafts({ db, now: due });
    expect(await publicPage(draft.pageId)).toBeNull();

    const incomplete = await saved(whole({ summary: "" }));
    const future = new Date(Date.now() + MINUTE);
    const base = { db, userId, id: incomplete.id, version: incomplete.version };
    expect(await scheduleDraft({ ...base, publishAt: new Date(Date.now() - MINUTE) })).toEqual({ kind: "past" });
    expect(await scheduleDraft({ ...base, publishAt: future })).toMatchObject({ kind: "invalid" });
  });
});

const asEnglishVisitor = async <Result>(read: () => Promise<Result>) => {
  overwriteGetLocale(() => "en");
  try {
    return await read();
  } finally {
    overwriteGetLocale(() => "fa");
  }
};

describe("an English version", () => {
  it("is all an English visitor gets, and without one they get all of the Persian", async () => {
    const word = randomUUID().replace(/[^a-f]/g, "");
    const draft = await published(
      whole({
        en: { title: `Festival ${word}`, summary: "Room for 30", body: text("The whole text, 1405") },
      }),
    );

    expect(await asEnglishVisitor(() => publicPage(draft.pageId))).toMatchObject({
      language: "en",
      title: `Festival ${word}`,
      summary: "Room for 30",
      // Not cleaned as Persian is, so its digits stay.
      body: { content: [{ content: [{ text: "The whole text, 1405" }] }] },
    });
    expect(await publicPage(draft.pageId)).toMatchObject({ language: "fa", title: "عنوان آزمون" });
    expect((await asEnglishVisitor(() => listArchive({ db, input: { q: word.toUpperCase() } }))).total).toBe(1);
    expect((await asEnglishVisitor(() => listArchive({ db, input: { q: word } }))).items[0]?.title).toBe(
      `Festival ${word}`,
    );

    const persianOnly = await published(whole());
    expect(await asEnglishVisitor(() => publicPage(persianOnly.pageId))).toMatchObject({
      language: "fa",
      title: "عنوان آزمون",
      summary: "خلاصه آزمون",
    });
  });

  it("is gone from the site once removed and published", async () => {
    const draft = await published(whole({ en: { title: "A title", summary: "A summary", body: text("The text") } }));
    const removed = await saveDraft({ db, id: draft.id, version: draft.version, content: whole() });
    if (removed.kind !== "success") throw new Error("expected the save to work");
    expect(removed.state).toBe("changed");
    // Still there until the removal goes out, like any edit.
    expect(await asEnglishVisitor(() => publicPage(draft.pageId))).toMatchObject({ language: "en" });

    await publishDraft({ db, userId, id: draft.id, version: removed.version });
    expect(await asEnglishVisitor(() => publicPage(draft.pageId))).toMatchObject({
      language: "fa",
      title: "عنوان آزمون",
    });
  });
});

describe("publishing", () => {
  it("refuses half an English version until it's whole or removed", async () => {
    const draft = await saved(whole({ en: { title: "A title", summary: "", body: text("") } }));

    const half = await publishDraft({ db, userId, id: draft.id, version: draft.version });
    if (half.kind !== "invalid") throw new Error("expected the publish to be refused");
    expect(Object.keys(half.fields).toSorted()).toEqual(["en.body", "en.summary"]);
    expect(await publicPage(draft.pageId)).toBeNull();

    const removed = await saveDraft({ db, id: draft.id, version: draft.version, content: whole() });
    if (removed.kind !== "success") throw new Error("expected the save to work");
    expect(await publishDraft({ db, userId, id: draft.id, version: removed.version })).toMatchObject({
      kind: "success",
    });
  });

  it("lists everything that's missing, and what each kind adds", async () => {
    const empty = await newDraft();
    const nothing = await publishDraft({ db, userId, id: empty.id, version: empty.version });
    if (nothing.kind !== "invalid") throw new Error("expected the publish to be refused");
    expect(Object.keys(nothing.fields).toSorted()).toEqual(["kind", "summary", "title"]);

    const notice = await saved(whole({ kind: "notice" }));
    const occasion = await saved(whole({ kind: "occasion" }));
    expect(await publishDraft({ db, userId, id: notice.id, version: notice.version })).toMatchObject({
      kind: "invalid",
      fields: { category: expect.any(String) },
    });
    expect(await publishDraft({ db, userId, id: occasion.id, version: occasion.version })).toMatchObject({
      kind: "invalid",
      fields: { cover: expect.any(String) },
    });
  });

  it("cleans the Persian text and leaves the English alone", async () => {
    const draft = await published(
      whole({
        title: "جشنواره سال 1405",
        summary: "خلاصه‌ای با كاف عربی",
        // A line of only a half-space is no line at all once it's clean.
        body: { type: "doc", content: [...text("ظرفیت 30 نفر").content, ...text("\u200C").content] },
        en: { title: "Festival of 1405", summary: "A summary", body: text("Room for 30") },
      }),
    );

    expect(await publicPage(draft.pageId)).toMatchObject({
      title: "جشنواره سال ۱۴۰۵",
      summary: "خلاصه‌ای با کاف عربی",
      body: { content: [{ content: [{ text: "ظرفیت ۳۰ نفر" }] }] },
    });
    expect((await publicPage(draft.pageId))?.body.content).toHaveLength(1);
    expect(draft.content.en?.title).toBe("Festival of 1405");
    expect(draft.content.title).toBe("جشنواره سال ۱۴۰۵");
    // The working copy took the cleaned text, so it isn't "changed" by a publish.
    expect(draft.state).toBe("published");
  });

  it("gives a kind its category and files a notice under the one chosen", async () => {
    const growth = await published(whole({ kind: "growth" }));
    const notice = await published(whole({ kind: "notice", category: "graduate" }));

    expect(await publicPage(growth.pageId)).toMatchObject({ kind: "growth", category: "growth" });
    expect(await publicPage(notice.pageId)).toMatchObject({ kind: "notice", category: "graduate" });
  });
});

/*===== Saving =====*/
describe("saving", () => {
  it("drops links, photos and files an article can't have, and keeps the rest", async () => {
    const draft = await newDraft();
    const ours = `file/${randomUUID()}.pdf`;
    await db.insert(articleDraftAsset).values({ draftId: draft.id, key: ours });

    const result = await saveDraft({
      db,
      id: draft.id,
      version: draft.version,
      content: whole({
        cover: { src: "https://elsewhere.example/cover.jpg", width: null, height: null },
        body: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                { type: "text", text: "بد", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] },
                { type: "text", text: "راه‌دور", marks: [{ type: "link", attrs: { href: "//elsewhere.example" } }] },
                { type: "text", text: "خوب", marks: [{ type: "link", attrs: { href: "/departments/ee" } }] },
              ],
            },
            { type: "image", attrs: { src: "https://elsewhere.example/a.jpg", alt: "", width: null, height: null } },
            file("https://elsewhere.example/a.pdf"),
            file(ours),
          ],
        },
      }),
    });
    expect(result.kind).toBe("success");

    const stored = await getDraft({ db, id: draft.id });
    if (stored.kind !== "success") throw new Error("expected the draft");
    expect(stored.draft.content.cover).toBeNull();
    expect(stored.draft.content.body.content).toEqual([
      {
        type: "paragraph",
        content: [
          { type: "text", text: "بد" },
          { type: "text", text: "راه‌دور" },
          { type: "text", text: "خوب", marks: [{ type: "link", attrs: { href: "/departments/ee" } }] },
        ],
      },
      file(ours),
    ]);
  });
});

/*===== Files =====*/
describe("an article's files", () => {
  it("stay until a publish leaves them unused, whichever language used them", async () => {
    const draft = await newDraft();
    const inPersian = key();
    const inEnglish = key();
    const removed = key();
    await db
      .insert(articleDraftAsset)
      .values([inPersian, inEnglish, removed].map((k) => ({ draftId: draft.id, key: k })));

    const result = await saveDraft({
      db,
      id: draft.id,
      version: draft.version,
      content: whole({
        body: { type: "doc", content: [file(inPersian)] },
        en: { title: "A title", summary: "A summary", body: { type: "doc", content: [file(inEnglish)] } },
      }),
    });
    if (result.kind !== "success") throw new Error("expected the save to work");

    const keys = async () =>
      (await db.select().from(articleDraftAsset).where(eq(articleDraftAsset.draftId, draft.id)))
        .map((asset) => asset.key)
        .toSorted();
    // Saved without it, it can still come back through an undo.
    expect(await keys()).toEqual([inPersian, inEnglish, removed].toSorted());

    await publishDraft({ db, userId, id: draft.id, version: result.version });
    expect(await keys()).toEqual([inPersian, inEnglish].toSorted());
  });

  it("go with a deleted draft, which has to be off the site first", async () => {
    const draft = await published(whole());
    await db.insert(articleDraftAsset).values({ draftId: draft.id, key: key() });

    expect(await deleteDraft({ db, userId, id: draft.id })).toEqual({ kind: "conflict" });

    await unpublishDraft({ db, userId, id: draft.id });
    expect(await deleteDraft({ db, userId, id: draft.id })).toEqual({ kind: "success" });
    expect(await getDraft({ db, id: draft.id })).toEqual({ kind: "not-found" });
    expect(await db.select().from(articleDraftAsset).where(eq(articleDraftAsset.draftId, draft.id))).toEqual([]);
  });

  it("are recorded by their upload, so a save keeps them and a delete takes them from storage too", async () => {
    // A photo's row names who uploaded it, so this one needs a real user. Runs against the real bucket as well.
    const uploader = { id: `test-${randomUUID()}`, role: "admin" as const };
    await db.insert(user).values({ id: uploader.id, name: "آزمون", email: `${uploader.id}@test.local`, role: "admin" });
    try {
      const draft = await newDraft();
      const png = await sharp({
        create: { width: 2000, height: 1000, channels: 3, background: "#123456" },
      })
        .png()
        .toBuffer();
      const photo = await uploadDraftPhoto({
        db,
        user: uploader,
        id: draft.id,
        file: new File([new Uint8Array(png)], "photo.png"),
      });
      const pdf = await uploadDraftFile({
        db,
        id: draft.id,
        file: new File(["%PDF-1.4 test"], "فرم نمونه.pdf"),
      });
      if (photo.kind !== "success" || pdf.kind !== "success") throw new Error("expected the uploads to work");
      // Its size is the one it's shown at, never cropped.
      expect(photo.photo).toMatchObject({ width: 1600, height: 800 });
      expect(pdf.file).toMatchObject({ label: "فرم نمونه", ext: "pdf" });

      const [record] = await db.select().from(media).where(eq(media.uploadedBy, uploader.id));
      if (!record) throw new Error("expected the photo's row");
      // Attached, or the orphan cleanup would delete it a day later.
      expect(record.attachedAt).toBeInstanceOf(Date);

      const body: ArticleBody = {
        type: "doc",
        content: [
          { type: "image", attrs: { ...photo.photo, alt: "" } },
          { type: "attachment", attrs: pdf.file },
        ],
      };
      const save = await saveDraft({ db, id: draft.id, version: draft.version, content: whole({ body }) });
      if (save.kind !== "success") throw new Error("expected the save to work");
      const reread = await getDraft({ db, id: draft.id });
      if (reread.kind !== "success") throw new Error("expected the draft to be there");
      expect(reread.draft.content.body).toEqual(body);

      // The delete releases both and queues their deletion, which no test runs: what the jobs run is called here.
      expect(await deleteDraft({ db, userId, id: draft.id })).toEqual({ kind: "success" });
      const [released] = await db.select().from(media).where(eq(media.uploadedBy, uploader.id));
      expect(released?.attachedAt).toBeNull();
      await deleteReleasedMedia({ db, mediaId: record.id });
      await discardFileJob.run({ key: pdf.file.href });
      expect(await db.select().from(media).where(eq(media.uploadedBy, uploader.id))).toEqual([]);
    } finally {
      await db.delete(user).where(eq(user.id, uploader.id));
    }
  });

  it("are refused when they aren't what they claim, or the draft is gone", async () => {
    const draft = await newDraft();
    const outcome = await uploadDraftFile({ db, id: draft.id, file: new File(["not a pdf"], "x.pdf") });
    expect(outcome).toMatchObject({ kind: "invalid" });
    expect(await uploadDraftFile({ db, id: randomUUID(), file: new File(["%PDF-"], "x.pdf") })).toEqual({
      kind: "not-found",
    });
  });
});
