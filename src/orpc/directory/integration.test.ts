import { inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

import { db } from "#/db/client.server";
import { directoryUnit } from "#/db/schema";
import type { DirectoryGroup } from "#/orpc/directory/constants";
import { createUnit, getPhonebook, getUnit, listUnits, moveUnit, saveUnit } from "#/orpc/directory/service";

/*===== Phone Book Manager =====*/
// Runs against the real database (`DATABASE_URL`). Each test adds units of its own, last in their division, and removes
// them afterwards; the seeded units keep their order.

const created: string[] = [];
const userId = "integration-test";

afterAll(async () => {
  if (created.length) await db.delete(directoryUnit).where(inArray(directoryUnit.id, created));
  await db.$client.end();
});

async function newUnit(group: DirectoryGroup, fa: string): Promise<string> {
  const { id } = await createUnit({ db, userId, group, name: { fa } });
  created.push(id);
  return id;
}

async function current(id: string) {
  const result = await getUnit({ db, id });
  if (result.kind !== "success") throw new Error(`unit ${id} not found`);
  return result.unit;
}

const person = (fa: string, extensions: string[]) => ({ name: { fa, en: "" }, role: "staff" as const, extensions });

describe("phone book manager", () => {
  it("keeps a new unit off the page until it has people, then shows them in the admin's order", async () => {
    const id = await newUnit("other", "واحد آزمایشی");
    const hidden = await getPhonebook({ db });
    expect(hidden.units.some((unit) => unit.name === "واحد آزمایشی")).toBe(false);

    const unit = await current(id);
    const saved = await saveUnit({
      db,
      userId,
      id,
      updatedAt: unit.updatedAt,
      group: "other",
      name: { fa: "واحد آزمایشی" },
      entries: [person("دوم", ["902"]), person("اول", ["901", "905"])],
    });
    expect(saved.kind).toBe("success");

    const shown = await getPhonebook({ db });
    const row = shown.units.find((each) => each.name === "واحد آزمایشی");
    expect(row?.entries.map((entry) => [entry.name, entry.extensions])).toEqual([
      ["دوم", ["902"]],
      ["اول", ["901", "905"]],
    ]);
    // An empty English is left out, so `/en` falls back to the Persian.
    expect((await current(id)).entries[0]?.name).toEqual({ fa: "دوم" });
  });

  it("refuses a save from a page that read an older version", async () => {
    const id = await newUnit("other", "واحد نسخه");
    const read = await current(id);
    const first = await saveUnit({ db, userId, ...read, entries: [person("الف", ["911"])] });
    expect(first.kind).toBe("success");

    const stale = await saveUnit({ db, userId, ...read, entries: [] });
    expect(stale.kind).toBe("changed");
    expect((await current(id)).entries).toHaveLength(1);
  });

  it("moves a unit only within its division", async () => {
    const a = await newUnit("other", "واحد الف");
    const b = await newUnit("other", "واحد ب");
    await moveUnit({ db, userId, id: b, direction: "up" });
    const order = (await listUnits({ db })).units.map((unit) => unit.id);
    expect(order.indexOf(b)).toBeLessThan(order.indexOf(a));

    // Last in the first division: down would cross into the next one, so it stays.
    const last = await newUnit("leadership", "واحد رهبری");
    await moveUnit({ db, userId, id: last, direction: "down" });
    const units = (await listUnits({ db })).units;
    const at = units.findIndex((unit) => unit.id === last);
    expect(units[at]?.group).toBe("leadership");
    expect(units[at + 1]?.group).not.toBe("leadership");
  });
});
