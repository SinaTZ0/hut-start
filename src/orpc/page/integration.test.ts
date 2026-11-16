import { randomUUID } from "node:crypto";

import { call } from "@orpc/server";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { db } from "#/db/client.server";
import { pageContent } from "#/db/schema";
import { phone, rows, text, textList } from "#/lib/content/field";
import { setPageValueProcedure } from "#/orpc/page/procedure";
import { getPage, replacePage, setPageValue } from "#/orpc/page/service";

// The role check is what's under test here, so the session comes from the request's own test header.
vi.mock("#/lib/auth.server", () => ({
  getRequestSession: (headers: Headers) => {
    const role = headers.get("x-test-role");
    return Promise.resolve(role ? { user: { id: "test-user", role, status: "active" } } : null);
  },
}));

/*===== A Test Page =====*/
// Stands in for a real page's declaration, so the test writes its own row and leaves the site's pages alone.

const label = () => "label";
const member = z.strictObject({
  id: z.string(),
  name: text({ label, max: 50 }),
  phone: phone({ label }).nullable(),
  /** Set by whoever writes the page, never from it. */
  role: z.string().nullable(),
});
const faq = z.strictObject({
  title: text({ label, max: 50 }),
  entries: rows({ label, row: z.strictObject({ id: z.string(), question: text({ label, max: 50 }) }) }),
});
const schema = z
  .strictObject({
    title: text({ label, max: 50 }),
    quote: text({ label, max: 50 }).nullable(),
    duties: textList({ label, max: 50 }),
    members: rows({ label, row: member }),
    sections: rows({ label, row: z.strictObject({ id: z.string(), title: text({ label, max: 50 }) }) }),
    headId: z.string().nullable(),
    /** Added after the test page's starting document was written, like a section added to a live page. */
    faq: faq.default({ title: { fa: "پرسش" }, entries: [{ id: "q1", question: { fa: "پرسش یک" } }] }),
  })
  .refine((page) => page.headId === null || page.members.some((one) => one.id === page.headId), "head is a member");

const initial = {
  title: { fa: "عنوان" },
  quote: null,
  duties: [{ fa: "یک" }],
  members: [{ id: "m1", name: { fa: "نام" }, phone: null, role: "head" }],
  sections: [{ id: "s1", title: { fa: "بخش" } }],
  headId: "m1",
};

const pageId = `test-${randomUUID().slice(0, 8)}`;

vi.mock("#/content/pages", () => ({
  storedPage: (id: string) => (id === pageId ? { schema, initial } : undefined),
}));

afterAll(async () => {
  await db.delete(pageContent).where(eq(pageContent.pageId, pageId));
  await db.$client.end();
});

/*===== Helpers =====*/
async function stored(): Promise<z.infer<typeof schema> | undefined> {
  const [row] = await db.select().from(pageContent).where(eq(pageContent.pageId, pageId));
  return row?.content as z.infer<typeof schema> | undefined;
}

function set(input: { path: string; value: string; locale?: "fa" | "en" }) {
  return setPageValue({ db, userId: "test-user", page: pageId, locale: "fa", ...input });
}

function callAs(role: string | null) {
  return { context: { headers: new Headers(role ? { "x-test-role": role } : {}) } };
}

/*===== Reading =====*/
describe("a page never edited", () => {
  it("shows its starting document, in the request's language, and stores nothing", async () => {
    const page = await getPage({ db, id: pageId });
    expect(page?.content).toMatchObject({ title: "عنوان", duties: ["یک"] });
    expect(page?.updatedAt).toBeNull();
    expect(await stored()).toBeUndefined();
  });
});

/*===== Sections Added Later =====*/
describe("a section added after the document was stored", () => {
  it("shows its default and can be edited, then stores it", async () => {
    const page = await getPage({ db, id: pageId });
    expect(page?.content).toMatchObject({ faq: { title: "پرسش", entries: [{ id: "q1", question: "پرسش یک" }] } });

    expect(await set({ path: "faq.entries[id=q1].question", value: "پرسش تازه" })).toEqual({ kind: "success" });
    expect((await stored())?.faq.entries[0]?.question).toEqual({ fa: "پرسش تازه" });

    await db.delete(pageContent).where(eq(pageContent.pageId, pageId));
  });
});

/*===== Access and Schema =====*/
describe("what can be written", () => {
  it("refuses visitors and plain users", async () => {
    const input = { page: pageId, path: "title", value: "نفوذ" };
    await expect(call(setPageValueProcedure, input, callAs(null))).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(call(setPageValueProcedure, input, callAs("user"))).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await stored()).toBeUndefined();
  });

  it("refuses anything the page didn't declare editable, and pages that aren't stored", async () => {
    const refusedPaths = [
      "members[id=m1].role", // in the schema, but not declared with a field
      "members[id=m1].id",
      "headId",
      "members[id=m1].salary", // not in the schema
      "title.fa",
      "members[0].name", // a row is named by its id
      "title]",
    ];
    for (const path of refusedPaths) expect((await set({ path, value: "نفوذ" })).kind).toBe("invalid");
    expect((await setPageValue({ db, userId: "u", locale: "fa", page: "user", path: "title", value: "x" })).kind).toBe(
      "not-found",
    );
    expect(await stored()).toBeUndefined();
  });

  it("refuses a value its field can't hold, and a row that isn't there", async () => {
    expect((await set({ path: "members[id=m1].phone", value: "12" })).kind).toBe("invalid");
    expect((await set({ path: "title", value: "ب".repeat(51) })).kind).toBe("invalid");
    expect((await set({ path: "members[id=nobody].phone", value: "08138411526" })).kind).toBe("not-found");
    expect(await stored()).toBeUndefined();
  });

  it("never changes the document's shape: nothing is added to a list or taken off it", async () => {
    expect((await set({ path: "duties[1]", value: "دو" })).kind).toBe("not-found");
    expect((await set({ path: "duties[0]", value: "" })).kind).toBe("invalid");
    expect((await set({ path: "members", value: "" })).kind).toBe("invalid");
    expect((await set({ path: "members[id=m1]", value: "" })).kind).toBe("invalid");
    expect(await stored()).toBeUndefined();
  });
});

/*===== Edits =====*/
describe("edits", () => {
  it("changes one language of a text, keeping Persian first", async () => {
    expect(await set({ path: "title", value: "Title", locale: "en" })).toEqual({ kind: "success" });
    expect((await stored())?.title).toEqual({ fa: "عنوان", en: "Title" });
    expect((await getPage({ db, id: pageId }))?.updatedAt).toBeInstanceOf(Date);

    expect((await set({ path: "quote", value: "Only English", locale: "en" })).kind).toBe("invalid");
    expect((await set({ path: "title", value: "" })).kind).toBe("invalid");
    await set({ path: "quote", value: "نقل" });
    await set({ path: "quote", value: "" });
    expect((await stored())?.quote).toBeNull();
  });

  it("changes a value in a row named by its id", async () => {
    await set({ path: "members[id=m1].phone", value: "۰۸۱-۳۸۴۱۱۵۲۶" });
    expect((await stored())?.members[0]?.phone).toBe("08138411526");
  });

  it("changes a text of a list by place, and its translation", async () => {
    await set({ path: "duties[0]", value: "یکم" });
    await set({ path: "duties[0]", value: "First", locale: "en" });
    expect((await stored())?.duties).toEqual([{ fa: "یکم", en: "First" }]);
    await set({ path: "duties[0]", value: "", locale: "en" });
    expect((await stored())?.duties).toEqual([{ fa: "یکم" }]);
  });
});

/*===== A Whole Document (a Studio Submit) =====*/
describe("replacing the whole document", () => {
  it("writes a document with a row added, handing the hook the one it replaces", async () => {
    const before = (await stored()) ?? initial;
    const next = structuredClone(before) as typeof initial;
    next.sections.push({ id: "s2", title: { fa: "بخش تازه" } });
    let replaced: unknown;
    const result = await replacePage({
      db,
      userId: "test-user",
      pageId,
      content: next,
      beforeSave: ({ current }) => {
        replaced = current;
        return Promise.resolve();
      },
    });
    expect(result).toEqual({ kind: "success" });
    expect((replaced as typeof initial).sections).toHaveLength(1);
    expect((await stored())?.sections.map((one) => one.id)).toEqual(["s1", "s2"]);
  });

  it("refuses a document the page's schema doesn't accept, and keeps the stored one", async () => {
    const kept = await stored();
    const result = await replacePage({ db, userId: "test-user", pageId, content: { ...kept, headId: "nobody" } });
    expect(result.kind).toBe("invalid");
    expect(await stored()).toEqual(kept);
    expect((await replacePage({ db, userId: "u", pageId: "user", content: {} })).kind).toBe("not-found");
  });
});
