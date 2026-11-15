import { inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

import { db } from "#/db/client.server";
import { semester } from "#/db/schema";
import { readJalaliText } from "#/lib/university/semester";
import {
  createSemester,
  getCurrentSemester,
  getSemester,
  makeCurrent,
  removeSemester,
  saveSemester,
} from "#/orpc/calendar/service";
import { findCurrentSemester } from "#/orpc/calendar/repository";

/*===== Calendar Manager =====*/
// Runs against the real database (`DATABASE_URL`), which must hold a current semester (`seed pages calendar`). Each
// test copies it under a term number no real term has, and the copies are removed afterwards; the current semester is
// made current again if a test moved it.

const created: string[] = [];
const userId = "integration-test";
const original = await findCurrentSemester({ db });

afterAll(async () => {
  if (original) await makeCurrent({ db, userId, id: original.id });
  if (created.length) await db.delete(semester).where(inArray(semester.id, created));
  await db.$client.end();
});

let nextCode = 9901;
async function copy(): Promise<string> {
  const result = await createSemester({ db, userId, name: { fa: "نیم‌سال آزمایشی" }, code: nextCode++ });
  if (result.kind !== "success") throw new Error(`copy failed: ${result.kind}`);
  created.push(result.id);
  return result.id;
}

async function read(id: string) {
  const result = await getSemester({ db, id });
  if (result.kind !== "success") throw new Error(`semester ${id} not found`);
  return result.semester;
}

/** A save input as the admin's page sends it, from what it read. */
function inputOf(stored: Awaited<ReturnType<typeof read>>) {
  return {
    id: stored.id,
    updatedAt: stored.updatedAt,
    name: stored.name,
    code: stored.code,
    entryYears: stored.entryYears,
    sourceHref: stored.sourceHref,
    rules: stored.rules,
    dates: stored.dates,
  };
}

describe("calendar manager", () => {
  it("shows a new semester only once it's made current, and keeps the current one from being removed", async () => {
    if (!original) throw new Error("no current semester: run `pnpm db:seed:pages calendar`");
    const id = await copy();
    expect((await getCurrentSemester({ db }))?.code).toBe(original.code);

    // The copy has the current one's dates and rules, each date still pointing at its rule.
    const copied = await read(id);
    const current = await read(original.id);
    expect(copied.dates).toEqual(current.dates);
    expect(copied.rules).toEqual(current.rules);

    await makeCurrent({ db, userId, id });
    expect((await getCurrentSemester({ db }))?.code).toBe(copied.code);
    expect((await removeSemester({ db, userId, id })).kind).toBe("current");

    await makeCurrent({ db, userId, id: original.id });
    expect((await getCurrentSemester({ db }))?.code).toBe(original.code);
  });

  it("saves dates by start and keeps a date's rule when the rules are reordered", async () => {
    const id = await copy();
    const stored = await read(id);
    const input = inputOf(stored);
    const pointed = input.dates.find((date) => date.rule !== null);
    if (!pointed || pointed.rule === null) throw new Error("the seed has no date with a rule");
    const ruleText = input.rules[pointed.rule]?.text;

    // The rules reversed, the dates' places mapped to match, and one date moved to the end of the list.
    const reversed = input.rules.toReversed();
    const last = input.rules.length - 1;
    const [first, ...rest] = input.dates;
    if (!first) throw new Error("the seed has no dates");
    const result = await saveSemester({
      db,
      userId,
      input: {
        ...input,
        rules: reversed,
        dates: [...rest, first].map((date) => ({ ...date, rule: date.rule === null ? null : last - date.rule })),
      },
    });
    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    // Listed by start again, whatever order they were sent in.
    expect(result.semester.dates.map((date) => date.key)).toEqual(stored.dates.map((date) => date.key));
    const saved = result.semester.dates.find((date) => date.key === pointed.key);
    expect(saved?.rule == null ? null : result.semester.rules[saved.rule]?.text).toEqual(ruleText);

    // A save from the page that read the version before is refused.
    expect((await saveSemester({ db, userId, input })).kind).toBe("changed");
  });

  it("reads a typed day only when the month has it", () => {
    expect(readJalaliText("۱۴۰۵/۶/۳۱")).toEqual([1405, 6, 31]);
    expect(readJalaliText("1405-07-31")).toBeNull();
  });
});
