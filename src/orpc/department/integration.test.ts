import { randomUUID } from "node:crypto";

import { call } from "@orpc/server";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { db } from "#/db/client.server";
import { department, departmentLab, departmentMember } from "#/db/schema";
import { addDepartmentLabProcedure, editDepartmentFieldProcedure } from "#/orpc/department/procedure";
import { editDepartmentField, getDepartment } from "#/orpc/department/service";

// The role check is what's under test here, so the session comes from the request's own test header.
vi.mock("#/lib/auth.server", () => ({
  getRequestSession: (headers: Headers) => {
    const role = headers.get("x-test-role");
    return Promise.resolve(role ? { user: { id: "test-user", role, status: "active" } } : null);
  },
}));

/*===== Departments =====*/
// Runs against the real database (`DATABASE_URL`, after `pnpm db:push`). The department is created per run and its
// rows go with it (cascade).

const slug = `test-${randomUUID().slice(0, 8)}`;
let departmentId = "";

beforeAll(async () => {
  const [created] = await db
    .insert(department)
    .values({ slug, name: { fa: "آزمون" }, lede: { fa: "معرفی" }, intro: { fa: "یک\n\nدو" } })
    .returning({ id: department.id });
  if (!created) throw new Error("setup failed");
  departmentId = created.id;

  // Stored lecturer first, so the page's order has to come from the rank.
  const members = await db
    .insert(departmentMember)
    .values([
      { departmentId: created.id, kind: "faculty", rank: "lecturer", name: { fa: "مربی" }, position: 0 },
      { departmentId: created.id, kind: "faculty", rank: "associate", name: { fa: "دانشیار" }, position: 1 },
      { departmentId: created.id, kind: "staff", name: { fa: "کارشناس" }, position: 2 },
    ])
    .returning({ id: departmentMember.id });
  await db.update(department).set({ headMemberId: members[1]?.id }).where(eq(department.id, created.id));
});

afterAll(async () => {
  await db.delete(department).where(eq(department.slug, slug));
  await db.$client.end();
});

/*===== Editing =====*/
async function stored() {
  const [row] = await db.select().from(department).where(eq(department.id, departmentId));
  if (!row) throw new Error("expected the department");
  return row;
}

function edit(input: {
  target: "department.intro" | "department.quote" | "member.phone" | "member.email" | "member.rank";
  id?: string;
  value: string;
  locale?: "fa" | "en";
}) {
  return editDepartmentField({ db, userId: "test-user", id: departmentId, locale: "fa", ...input });
}

function callAs(role: string | null) {
  const headers = new Headers(role ? { "x-test-role": role } : {});
  return { context: { headers } };
}

describe("department editing", () => {
  it("refuses visitors and plain users", async () => {
    const input = { target: "department.intro", id: departmentId, value: "نفوذ" } as const;

    await expect(call(editDepartmentFieldProcedure, input, callAs(null))).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(call(editDepartmentFieldProcedure, input, callAs("user"))).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(call(addDepartmentLabProcedure, { departmentId, name: "نفوذ" }, callAs("user"))).rejects.toMatchObject(
      { code: "FORBIDDEN" },
    );

    expect((await stored()).intro.fa).toBe("یک\n\nدو");
    expect(await db.select().from(departmentLab).where(eq(departmentLab.departmentId, departmentId))).toEqual([]);
  });

  it("refuses an unknown target", async () => {
    const input = { target: "user.role", id: departmentId, value: "admin" };

    await expect(call(editDepartmentFieldProcedure, input as never, callAs("admin"))).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
  });

  it("changes one language only and moves «last updated»", async () => {
    const before = await stored();

    expect(await edit({ target: "department.intro", value: "Test", locale: "en" })).toEqual({ kind: "success" });
    const after = await stored();
    expect(after.intro).toEqual({ fa: "یک\n\nدو", en: "Test" });
    expect(after.updatedAt.getTime()).toBeGreaterThan(before.updatedAt.getTime());

    // Emptying the translation brings the Persian back.
    await edit({ target: "department.intro", value: "", locale: "en" });
    expect((await stored()).intro).toEqual({ fa: "یک\n\nدو" });
  });

  it("keeps Persian: a required field can't be emptied, an optional one is cleared", async () => {
    expect((await edit({ target: "department.intro", value: "  " })).kind).toBe("invalid");
    expect((await stored()).intro.fa).toBe("یک\n\nدو");

    expect((await edit({ target: "department.quote", value: "Only English", locale: "en" })).kind).toBe("invalid");
    await edit({ target: "department.quote", value: "نقل" });
    expect((await stored()).quote).toEqual({ fa: "نقل" });
    await edit({ target: "department.quote", value: "" });
    expect((await stored()).quote).toBeNull();
  });

  it("stores a member's phone as digits, refuses a malformed one, and clears on empty", async () => {
    const [member] = await db
      .select({ id: departmentMember.id })
      .from(departmentMember)
      .where(eq(departmentMember.departmentId, departmentId))
      .limit(1);
    if (!member) throw new Error("expected a member");
    const storedPhone = async () =>
      (await db.select().from(departmentMember).where(eq(departmentMember.id, member.id)))[0]?.phone;

    await edit({ target: "member.phone", id: member.id, value: "۰۸۱-۳۸۴۱۱۵۲۶" });
    expect(await storedPhone()).toBe("08138411526");

    expect((await edit({ target: "member.phone", id: member.id, value: "526" })).kind).toBe("invalid");
    expect((await edit({ target: "member.email", id: member.id, value: "not-an-address" })).kind).toBe("invalid");
    expect(await storedPhone()).toBe("08138411526");

    await edit({ target: "member.phone", id: member.id, value: "" });
    expect(await storedPhone()).toBeNull();
  });
});

async function storedRank(id: string) {
  return (await db.select().from(departmentMember).where(eq(departmentMember.id, id)))[0]?.rank;
}

describe("department rank editing", () => {
  it("changes a faculty member's rank, and only to a real rank", async () => {
    const members = await db.select().from(departmentMember).where(eq(departmentMember.departmentId, departmentId));
    const lecturer = members.find((member) => member.rank === "lecturer");
    const staff = members.find((member) => member.kind === "staff");
    if (!lecturer || !staff) throw new Error("expected the members");

    expect((await edit({ target: "member.rank", id: lecturer.id, value: "dean" })).kind).toBe("invalid");
    expect(await storedRank(lecturer.id)).toBe("lecturer");
    // Staff have no rank.
    expect((await edit({ target: "member.rank", id: staff.id, value: "professor" })).kind).toBe("not-found");
    expect(await storedRank(staff.id)).toBeNull();

    expect(await edit({ target: "member.rank", id: lecturer.id, value: "professor" })).toEqual({ kind: "success" });
    expect(await storedRank(lecturer.id)).toBe("professor");

    await edit({ target: "member.rank", id: lecturer.id, value: "lecturer" });
  });
});

describe("departments", () => {
  it("lists faculty by rank, apart from staff, with the head and the intro's paragraphs", async () => {
    const result = await getDepartment({ db, slug });
    if (result.kind !== "success") throw new Error("expected the department");

    expect(result.department.faculty.map((member) => member.name)).toEqual(["دانشیار", "مربی"]);
    expect(result.department.staff.map((member) => member.name)).toEqual(["کارشناس"]);
    expect(result.department.head?.name).toBe("دانشیار");
    expect(result.department.intro).toEqual(["یک", "دو"]);
  });

  it("treats an unknown or malformed slug as not found", async () => {
    expect(await getDepartment({ db, slug: "no-such-department" })).toEqual({ kind: "not-found" });
    expect(await getDepartment({ db, slug: "../ee" })).toEqual({ kind: "not-found" });
  });
});
