import { randomUUID } from "node:crypto";

import { call } from "@orpc/server";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { db } from "#/db/client.server";
import { pageMeta } from "#/db/schema";
import { setPageMetaProcedure } from "#/orpc/page-meta/procedure";
import { listPageMeta, setPageMeta } from "#/orpc/page-meta/service";
import type { PageMetaRecord } from "#/orpc/page-meta/repository";

// The role check is what's under test here, so the session comes from the request's own test header.
vi.mock("#/lib/auth.server", () => ({
  getRequestSession: (headers: Headers) => {
    const role = headers.get("x-test-role");
    return Promise.resolve(role ? { user: { id: "test-user", role, status: "active" } } : null);
  },
}));

/*===== A Real Page, Put Back After =====*/
// Only registry pages can be chosen for, so the test uses one and puts back whatever the database held for it.

const pageId = "privacy";
let before: PageMetaRecord | undefined;

beforeAll(async () => {
  [before] = await db.select().from(pageMeta).where(eq(pageMeta.pageId, pageId));
  await db.delete(pageMeta).where(eq(pageMeta.pageId, pageId));
});

afterAll(async () => {
  await db.delete(pageMeta).where(eq(pageMeta.pageId, pageId));
  if (before) await db.insert(pageMeta).values(before);
  await db.$client.end();
});

/*===== Helpers =====*/
const NOTHING = { name: null, searchTitle: null, description: null, image: null };

function save(input: Partial<Parameters<typeof setPageMeta>[0]["input"]>) {
  return setPageMeta({ db, userId: "test-user", input: { page: pageId, ...NOTHING, ...input } });
}

async function stored() {
  const all = await listPageMeta({ db });
  return all.find((one) => one.pageId === pageId);
}

function callAs(role: string | null) {
  return { context: { headers: new Headers(role ? { "x-test-role": role } : {}) } };
}

/*===== Access =====*/
describe("who can choose", () => {
  it("refuses visitors and plain users, and pages the registry doesn't list", async () => {
    const input = { page: pageId, ...NOTHING, name: { fa: "نفوذ" } };
    await expect(call(setPageMetaProcedure, input, callAs(null))).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(call(setPageMetaProcedure, input, callAs("user"))).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await save({ page: `not-a-page-${randomUUID()}` })).toEqual({ kind: "not-found" });
    expect(await stored()).toBeUndefined();
  });
});

/*===== Choosing and Going Back =====*/
describe("a page's choices", () => {
  it("are stored cleaned, and all of them cleared puts the page back to the registry's", async () => {
    expect(await save({ name: { fa: "  حریم خصوصی ", en: "" }, description: { fa: "متن", en: "Text" } })).toEqual({
      kind: "ok",
    });
    expect(await stored()).toMatchObject({
      name: { fa: "حریم خصوصی" },
      searchTitle: null,
      description: { fa: "متن", en: "Text" },
      image: null,
    });

    // Emptying a value is the same as leaving it to the registry.
    expect(await save({ name: { fa: "", en: "" } })).toEqual({ kind: "ok" });
    expect(await stored()).toBeUndefined();
  });

  it("refuses a translation with no Persian, a value past its limit and an image that isn't a usable upload", async () => {
    const refused = await save({
      name: { fa: "", en: "Privacy" },
      searchTitle: { fa: "ا".repeat(151) },
      image: { mediaId: randomUUID(), alt: null },
    });
    expect(refused).toMatchObject({
      kind: "invalid",
      fields: { name: expect.any(String), searchTitle: expect.any(String) },
    });

    // The texts are checked first; with them right, the image is what's refused, and nothing is stored.
    expect(await save({ name: { fa: "حریم خصوصی" }, image: { mediaId: randomUUID(), alt: null } })).toMatchObject({
      kind: "invalid",
      fields: { image: expect.any(String) },
    });
    expect(await stored()).toBeUndefined();
  });
});
