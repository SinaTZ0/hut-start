import { randomUUID } from "node:crypto";

import { call } from "@orpc/server";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { db } from "#/db/client.server";
import { discardFile } from "#/lib/stored-file.server";
import { department, departmentDocument, departmentMember, office, officeList, officeListItem } from "#/db/schema";
import type { EditTarget } from "#/orpc/edit/fields";
import { editFieldProcedure, editFileProcedure } from "#/orpc/edit/procedure";
import { editField, editFile } from "#/orpc/edit/service";

// The role check is what's under test here, so the session comes from the request's own test header.
vi.mock("#/lib/auth.server", () => ({
  getRequestSession: (headers: Headers) => {
    const role = headers.get("x-test-role");
    return Promise.resolve(role ? { user: { id: "test-user", role, status: "active" } } : null);
  },
}));

/*===== Setup =====*/
// Runs against the real database (`DATABASE_URL`, after `pnpm db:push`). The rows are created per run and go with their
// department (cascade).

const slug = `test-${randomUUID().slice(0, 8)}`;
let departmentId = "";
let facultyId = "";
let staffId = "";

beforeAll(async () => {
  const [created] = await db
    .insert(department)
    .values({ slug, name: { fa: "آزمون" }, lede: { fa: "معرفی" }, intro: { fa: "یک\n\nدو" } })
    .returning({ id: department.id });
  if (!created) throw new Error("setup failed");
  departmentId = created.id;

  const members = await db
    .insert(departmentMember)
    .values([
      { departmentId, kind: "faculty", rank: "lecturer", name: { fa: "مربی" }, position: 0 },
      { departmentId, kind: "staff", name: { fa: "کارشناس" }, position: 1 },
    ])
    .returning({ id: departmentMember.id });
  facultyId = members[0]?.id ?? "";
  staffId = members[1]?.id ?? "";
});

afterAll(async () => {
  await db.delete(department).where(eq(department.slug, slug));
  await db.$client.end();
});

/*===== Helpers =====*/
async function storedDepartment() {
  const [row] = await db.select().from(department).where(eq(department.id, departmentId));
  if (!row) throw new Error("expected the department");
  return row;
}

async function storedMember(id: string) {
  const [row] = await db.select().from(departmentMember).where(eq(departmentMember.id, id));
  if (!row) throw new Error("expected the member");
  return row;
}

function edit(input: { target: EditTarget; id?: string; value: string; index?: number; locale?: "fa" | "en" }) {
  return editField({ db, userId: "test-user", id: departmentId, locale: "fa", ...input });
}

function callAs(role: string | null) {
  const headers = new Headers(role ? { "x-test-role": role } : {});
  return { context: { headers } };
}

/*===== Access =====*/
describe("who can edit", () => {
  it("refuses visitors and plain users", async () => {
    const input = { target: "department.intro", id: departmentId, value: "نفوذ" } as const;

    await expect(call(editFieldProcedure, input, callAs(null))).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(call(editFieldProcedure, input, callAs("user"))).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect((await storedDepartment()).intro.fa).toBe("یک\n\nدو");
  });

  it("refuses a value that isn't declared, metadata included", async () => {
    for (const target of ["user.role", "department.name", "department.lede"]) {
      const input = { target, id: departmentId, value: "نفوذ" };
      await expect(call(editFieldProcedure, input as never, callAs("admin"))).rejects.toMatchObject({
        code: "INVALID_INPUT",
      });
    }
    expect((await storedDepartment()).name.fa).toBe("آزمون");
  });
});

/*===== Text =====*/
describe("text", () => {
  it("changes one language only and moves «last updated»", async () => {
    const before = await storedDepartment();

    expect(await edit({ target: "department.intro", value: "Test", locale: "en" })).toEqual({ kind: "success" });
    const after = await storedDepartment();
    expect(after.intro).toEqual({ fa: "یک\n\nدو", en: "Test" });
    expect(after.updatedAt.getTime()).toBeGreaterThan(before.updatedAt.getTime());

    // Emptying the translation brings the Persian back.
    await edit({ target: "department.intro", value: "", locale: "en" });
    expect((await storedDepartment()).intro).toEqual({ fa: "یک\n\nدو" });
  });

  it("keeps Persian: a required field can't be emptied, an optional one is cleared", async () => {
    expect((await edit({ target: "department.intro", value: "  " })).kind).toBe("invalid");
    expect((await storedDepartment()).intro.fa).toBe("یک\n\nدو");

    expect((await edit({ target: "department.quote", value: "Only English", locale: "en" })).kind).toBe("invalid");
    await edit({ target: "department.quote", value: "نقل" });
    expect((await storedDepartment()).quote).toEqual({ fa: "نقل" });
    await edit({ target: "department.quote", value: "" });
    expect((await storedDepartment()).quote).toBeNull();
  });

  it("doesn't move «last updated» when nothing changed", async () => {
    const before = await storedDepartment();
    await edit({ target: "department.intro", value: "یک\n\nدو" });
    expect((await storedDepartment()).updatedAt).toEqual(before.updatedAt);
  });
});

/*===== Values =====*/
describe("values", () => {
  it("stores a phone as digits, refuses a malformed one, and clears on empty", async () => {
    await edit({ target: "member.phone", id: facultyId, value: "۰۸۱-۳۸۴۱۱۵۲۶" });
    expect((await storedMember(facultyId)).phone).toBe("08138411526");

    expect((await edit({ target: "member.phone", id: facultyId, value: "526" })).kind).toBe("invalid");
    expect((await edit({ target: "member.email", id: facultyId, value: "not-an-address" })).kind).toBe("invalid");
    expect((await storedMember(facultyId)).phone).toBe("08138411526");

    await edit({ target: "member.phone", id: facultyId, value: "" });
    expect((await storedMember(facultyId)).phone).toBeNull();
  });

  it("takes only a real link, never one that runs a script", async () => {
    await edit({ target: "member.homepageUrl", id: facultyId, value: " https://hut.ac.ir/x " });
    expect((await storedMember(facultyId)).homepageUrl).toBe("https://hut.ac.ir/x");
    for (const value of ["javascript:alert(1)", "hut.ac.ir", "https://a b"]) {
      expect((await edit({ target: "member.homepageUrl", id: facultyId, value })).kind).toBe("invalid");
    }
    await edit({ target: "member.homepageUrl", id: facultyId, value: "" });
    expect((await storedMember(facultyId)).homepageUrl).toBeNull();
  });

  it("takes a count in any digits, and refuses zero", async () => {
    await edit({ target: "department.studentCount", value: "۵۰۰" });
    expect((await storedDepartment()).studentCount).toBe(500);
    expect((await edit({ target: "department.studentCount", value: "0" })).kind).toBe("invalid");
  });
});

/*===== Offices =====*/
describe("offices", () => {
  const officeSlug = `test-${randomUUID().slice(0, 8)}`;

  afterAll(async () => {
    await db.delete(office).where(eq(office.slug, officeSlug));
  });

  it("moves the office's «last updated», through a list too, and keeps its name locked", async () => {
    const [created] = await db
      .insert(office)
      .values({ slug: officeSlug, section: "about", name: { fa: "دفتر" }, lede: { fa: "معرفی" } })
      .returning();
    if (!created) throw new Error("setup failed");
    const [list] = await db
      .insert(officeList)
      .values({ officeId: created.id, title: { fa: "فهرست" } })
      .returning();
    if (!list) throw new Error("setup failed");
    const [item] = await db
      .insert(officeListItem)
      .values({ listId: list.id, title: { fa: "مورد" } })
      .returning();
    if (!item) throw new Error("setup failed");

    expect(await edit({ target: "officeListItem.title", id: item.id, value: "تازه" })).toEqual({ kind: "success" });
    const [after] = await db.select().from(office).where(eq(office.id, created.id));
    expect(after?.updatedAt.getTime()).toBeGreaterThan(created.updatedAt.getTime());

    const input = { target: "office.name", id: created.id, value: "نفوذ" };
    await expect(call(editFieldProcedure, input as never, callAs("admin"))).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
  });
});

/*===== Lists of Texts =====*/
describe("lists of texts", () => {
  const officeSlug = `test-${randomUUID().slice(0, 8)}`;
  let officeId = "";

  beforeAll(async () => {
    const [created] = await db
      .insert(office)
      .values({
        slug: officeSlug,
        section: "about",
        name: { fa: "دفتر" },
        lede: { fa: "معرفی" },
        duties: [{ fa: "یک", en: "One" }, { fa: "دو" }],
        faq: [{ question: { fa: "پرسش" }, answer: { fa: "پاسخ" } }],
      })
      .returning({ id: office.id });
    officeId = created?.id ?? "";
  });

  afterAll(async () => {
    await db.delete(office).where(eq(office.slug, officeSlug));
  });

  const stored = async () => {
    const [row] = await db.select().from(office).where(eq(office.id, officeId));
    if (!row) throw new Error("expected the office");
    return row;
  };
  const editList = (input: { target: EditTarget; value: string; index?: number; locale?: "fa" | "en" }) =>
    edit({ ...input, id: officeId });

  it("changes one item in one language, adds at the end, and removes on empty", async () => {
    await editList({ target: "office.duties", index: 0, value: "تازه" });
    expect((await stored()).duties[0]).toEqual({ fa: "تازه", en: "One" });

    await editList({ target: "office.duties", index: 1, value: "Two", locale: "en" });
    expect((await stored()).duties[1]).toEqual({ fa: "دو", en: "Two" });

    expect((await editList({ target: "office.duties", index: 2, value: "New", locale: "en" })).kind).toBe("invalid");
    await editList({ target: "office.duties", index: 2, value: "سه" });
    expect((await stored()).duties).toHaveLength(3);

    await editList({ target: "office.duties", index: 0, value: "" });
    expect((await stored()).duties.map((duty) => duty.fa)).toEqual(["دو", "سه"]);

    expect((await editList({ target: "office.duties", index: 9, value: "دور" })).kind).toBe("invalid");
    expect((await editList({ target: "office.duties", value: "بی‌جا" })).kind).toBe("invalid");
    expect((await stored()).duties).toHaveLength(2);
  });

  it("edits one part of an item, and can't empty it or add a new item with it", async () => {
    await editList({ target: "office.faq.answer", index: 0, value: "پاسخ تازه" });
    expect((await stored()).faq).toEqual([{ question: { fa: "پرسش" }, answer: { fa: "پاسخ تازه" } }]);

    expect((await editList({ target: "office.faq.question", index: 0, value: "" })).kind).toBe("invalid");
    expect((await editList({ target: "office.faq.question", index: 1, value: "نو" })).kind).toBe("invalid");
    expect((await stored()).faq).toHaveLength(1);
  });
});

/*===== Photos =====*/
describe("photos", () => {
  it("refuses an upload that isn't there or isn't a portrait", async () => {
    expect((await edit({ target: "member.photo", id: facultyId, value: "not-an-id" })).kind).toBe("invalid");
    expect((await edit({ target: "member.photo", id: facultyId, value: randomUUID() })).kind).toBe("invalid");
    expect((await storedMember(facultyId)).photoMediaId).toBeNull();
  });
});

/*===== Choices =====*/
describe("choices", () => {
  it("allows no honorific where a field names that choice", async () => {
    await edit({ target: "member.honorific", id: facultyId, value: "doctor" });
    expect((await storedMember(facultyId)).honorific).toBe("doctor");
    await edit({ target: "member.honorific", id: facultyId, value: "" });
    expect((await storedMember(facultyId)).honorific).toBeNull();
    expect((await edit({ target: "member.rank", id: facultyId, value: "" })).kind).toBe("invalid");
  });

  it("picks a head only from the same department's faculty", async () => {
    const [other] = await db
      .insert(department)
      .values({ slug: `${slug}-b`, name: { fa: "دیگر" }, lede: { fa: "معرفی" }, intro: { fa: "متن" } })
      .returning({ id: department.id });
    if (!other) throw new Error("setup failed");
    const [outsider] = await db
      .insert(departmentMember)
      .values({ departmentId: other.id, kind: "faculty", name: { fa: "بیرونی" }, position: 0 })
      .returning({ id: departmentMember.id });
    if (!outsider) throw new Error("setup failed");

    expect((await edit({ target: "department.head", value: outsider.id })).kind).toBe("invalid");
    expect((await edit({ target: "department.head", value: staffId })).kind).toBe("invalid");
    expect((await storedDepartment()).headMemberId).toBeNull();

    expect(await edit({ target: "department.head", value: facultyId })).toEqual({ kind: "success" });
    expect((await storedDepartment()).headMemberId).toBe(facultyId);

    await db.delete(department).where(eq(department.id, other.id));
  });

  it("changes a faculty member's rank, and only to a real rank", async () => {
    expect((await edit({ target: "member.rank", id: facultyId, value: "dean" })).kind).toBe("invalid");
    expect((await storedMember(facultyId)).rank).toBe("lecturer");

    // Staff have no rank.
    expect((await edit({ target: "member.rank", id: staffId, value: "professor" })).kind).toBe("not-found");
    expect((await storedMember(staffId)).rank).toBeNull();

    expect(await edit({ target: "member.rank", id: facultyId, value: "professor" })).toEqual({ kind: "success" });
    expect((await storedMember(facultyId)).rank).toBe("professor");
  });
});

/*===== Files =====*/
const OLD_FILE = { title: { fa: "چارت" }, url: "https://old.example/chart.docx", format: "docx" };

async function newDocument() {
  const [row] = await db
    .insert(departmentDocument)
    .values({ departmentId, degree: "bsc", title: { fa: "ردیف" }, files: [OLD_FILE] })
    .returning({ id: departmentDocument.id });
  if (!row) throw new Error("setup failed");
  return row.id;
}

async function storedFiles(id: string) {
  const [row] = await db.select().from(departmentDocument).where(eq(departmentDocument.id, id));
  if (!row) throw new Error("expected the document");
  return row.files;
}

const pdf = () => new File(["%PDF-1.4 test"], "chart.pdf");

function editFileAt(input: { id: string; index: number; title?: string; file?: File; locale?: "fa" | "en" }) {
  return editFile({ db, userId: "test-user", locale: "fa", target: "document.files", file: pdf(), ...input });
}

describe("a row's files", () => {
  it("refuses visitors and plain users", async () => {
    const id = await newDocument();
    const input = { target: "document.files", id, index: 0, file: pdf() } as const;

    await expect(call(editFileProcedure, input, callAs(null))).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(call(editFileProcedure, input, callAs("user"))).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(await storedFiles(id)).toEqual([OLD_FILE]);
  });

  it("refuses a file whose bytes aren't what its name says", async () => {
    const id = await newDocument();
    const file = new File(["<html><script>alert(1)</script></html>"], "chart.pdf");

    expect((await editFileAt({ id, index: 0, file })).kind).toBe("invalid");
    expect(await storedFiles(id)).toEqual([OLD_FILE]);
  });

  it("replaces a file with its title kept, and the format follows", async () => {
    const id = await newDocument();

    expect((await editFileAt({ id, index: 0 })).kind).toBe("success");

    const [file] = await storedFiles(id);
    await discardFile(file?.url ?? "");
    expect(file?.title).toEqual(OLD_FILE.title);
    expect(file?.url).toMatch(/^file\/[0-9a-f-]{36}\.pdf$/);
    expect(file?.format).toBe("pdf");
  });

  it("adds another with a Persian title, and takes one off by its place", async () => {
    const id = await newDocument();

    expect((await editFileAt({ id, index: 1 })).kind).toBe("invalid");
    expect((await editFileAt({ id, index: 1, title: "dars", locale: "en" })).kind).toBe("invalid");
    expect((await editFileAt({ id, index: 1, title: "برنامه" })).kind).toBe("success");

    const files = await storedFiles(id);
    expect(files.map((file) => file.title.fa)).toEqual(["چارت", "برنامه"]);

    expect((await edit({ target: "document.files", id, value: "", index: 1 })).kind).toBe("success");
    expect(await storedFiles(id)).toEqual([OLD_FILE]);
  });

  it("changes a file's title in the language being viewed, and can't empty it in Persian", async () => {
    const id = await newDocument();
    const title = (value: string, locale: "fa" | "en") =>
      editField({ db, userId: "test-user", locale, target: "document.fileTitle", id, index: 0, value });

    expect((await title("Chart", "en")).kind).toBe("success");
    expect((await storedFiles(id))[0]?.title).toEqual({ fa: "چارت", en: "Chart" });
    expect((await title("", "fa")).kind).toBe("invalid");
  });
});
