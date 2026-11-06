import { randomUUID } from "node:crypto";

import { call } from "@orpc/server";
import { eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";

import { db } from "#/db/client.server";
import { form, formSubmission } from "#/db/schema";
import { TRACKING_CODE_PATTERN } from "#/lib/tracking-code";
import type { FormQuestion } from "#/orpc/form/catalogue";
import type { FormContent } from "#/orpc/form/content";
import {
  exportFormProcedure,
  formResultsProcedure,
  getFormProcedure,
  listFormsProcedure,
  readFormProcedure,
} from "#/orpc/form/procedure";
import { exportForm, formResults } from "#/orpc/form/results";
import {
  closeForm,
  createForm,
  deleteForm,
  moveCloseDate,
  publishForm,
  readForm,
  saveForm,
  submitForm,
} from "#/orpc/form/service";

// The role check is under test too, so the session comes from the request's own test header.
vi.mock("#/lib/auth.server", () => ({
  getRequestSession: (headers: Headers) => {
    const role = headers.get("x-test-role");
    return Promise.resolve(role ? { user: { id: "test-user", role, status: "active" } } : null);
  },
}));

/*===== Setup =====*/
// Runs against the real database (`DATABASE_URL`). Every form is made here with this run's slugs and goes with the run,
// its versions and answers too.

const run = randomUUID().slice(0, 8);
const userId = "test-user";
const DAY = 86_400_000;
const made: string[] = [];

afterAll(async () => {
  if (made.length > 0) await db.delete(form).where(inArray(form.id, made));
  await db.$client.end();
});

/*===== Fixtures =====*/
const text = (fa: string) => ({ fa });
const none = text("");

const meal: FormQuestion = {
  type: "choice",
  id: "mealsq001",
  title: text("کدام غذا را بیشتر دوست دارید؟"),
  help: none,
  required: true,
  options: [
    { id: "kebab0001", label: text("کباب") },
    { id: "stew00001", label: text("خورش") },
    { id: "pasta0001", label: text("ماکارونی") },
  ],
  multiple: false,
  minChoices: null,
  maxChoices: null,
  display: "list",
};
const rating: FormQuestion = {
  type: "scale",
  id: "rating001",
  title: text("از غذای سلف چقدر راضی هستید؟"),
  help: none,
  required: true,
  points: 5,
  lowLabel: text("خیلی بد"),
  highLabel: text("عالی"),
};
const comment: FormQuestion = {
  type: "longText",
  id: "comment01",
  title: text("پیشنهاد شما"),
  help: none,
  required: false,
  maxLength: 500,
};

const survey = (questions: FormQuestion[] = [meal, rating, comment]): FormContent => ({
  title: text("نظرسنجی غذای سلف"),
  intro: none,
  questions,
});

const slugOf = (name: string) => `t-${run}-${name}`;
const week = (from: Date) => new Date(from.getTime() + 7 * DAY);

/*===== Helpers =====*/
async function newForm(name: string) {
  const result = await createForm({ db, slug: slugOf(name), userId, now: new Date() });
  if (result.kind !== "success") throw new Error(`expected the form to be created: ${JSON.stringify(result)}`);
  made.push(result.form.id);
  return result.form;
}

async function savedForm(name: string, content = survey()) {
  const created = await newForm(name);
  const result = await saveForm({ db, id: created.id, version: created.version, content, now: new Date() });
  if (result.kind !== "success") throw new Error("expected the save to work");
  return { ...created, version: result.version };
}

async function publishedForm(name: string, content = survey()) {
  const saved = await savedForm(name, content);
  const now = new Date();
  const result = await publishForm({
    db,
    id: saved.id,
    version: saved.version,
    opensAt: now,
    closesAt: week(now),
    userId,
    now,
  });
  if (result.kind !== "success") throw new Error(`expected the publish to work: ${JSON.stringify(result)}`);
  return result.form;
}

async function answered(slug: string, answers: Record<string, unknown>) {
  const result = await submitForm({ db, slug, answers, now: new Date() });
  if (result.kind !== "success") throw new Error(`expected the answer to be taken: ${JSON.stringify(result)}`);
  return result.receipt;
}

function callAs(role: string | null) {
  const headers = new Headers(role ? { "x-test-role": role } : {});
  return { context: { headers } };
}

/*===== Who Reaches It =====*/
describe("forms' access", () => {
  const id = randomUUID();
  const attempts = (role: string | null) => [
    () => call(listFormsProcedure, undefined, callAs(role)),
    () => call(getFormProcedure, { id }, callAs(role)),
    () => call(formResultsProcedure, { id }, callAs(role)),
    () => call(exportFormProcedure, { id }, callAs(role)),
  ];

  it("keeps the admin's procedures from visitors and users who aren't admins (rule 10)", async () => {
    for (const attempt of attempts(null)) await expect(attempt()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    for (const attempt of attempts("user")) await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("shows nothing of a form never published", async () => {
    const draft = await savedForm("draft");
    await expect(call(readFormProcedure, { slug: draft.slug }, callAs(null))).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

/*===== Addresses =====*/
describe("form addresses", () => {
  it("are normalized, and refused when malformed", async () => {
    const created = await newForm(`Food-۱۴۰۵`);
    expect(created.slug).toBe(slugOf("food-1405"));

    const malformed = await createForm({ db, slug: "غذا", userId, now: new Date() });
    expect(malformed).toMatchObject({ kind: "invalid", fields: { slug: expect.any(String) } });
  });

  it("stay taken by a deleted published form, and come free when a draft is deleted (rule 5)", async () => {
    const published = await publishedForm("kept");
    await deleteForm({ db, id: published.id, userId, now: new Date() });
    expect(await createForm({ db, slug: published.slug, userId, now: new Date() })).toMatchObject({
      kind: "invalid",
      fields: { slug: expect.any(String) },
    });
    expect(await readForm({ db, slug: published.slug, now: new Date() })).toMatchObject({
      form: { state: "closed", questions: null },
    });

    const draft = await newForm("typo");
    await deleteForm({ db, id: draft.id, userId, now: new Date() });
    expect((await db.select().from(form).where(eq(form.id, draft.id))).length).toBe(0);
    await newForm("typo");
  });
});

/*===== Publishing =====*/
describe("publishing a form", () => {
  it("asks for a title and questions, and a close date in the future", async () => {
    const empty = await newForm("empty");
    const now = new Date();
    const result = await publishForm({
      db,
      id: empty.id,
      version: empty.version,
      opensAt: now,
      closesAt: week(now),
      userId,
      now,
    });
    expect(result).toMatchObject({ kind: "invalid", fields: { "content.title.fa": expect.any(String) } });

    const saved = await savedForm("late");
    const late = await publishForm({
      db,
      id: saved.id,
      version: saved.version,
      opensAt: new Date(now.getTime() - 2 * DAY),
      closesAt: new Date(now.getTime() - DAY),
      userId,
      now,
    });
    expect(late).toMatchObject({ kind: "invalid", fields: { closesAt: expect.any(String) } });
  });

  it("refuses a save from a tab that has fallen behind", async () => {
    const saved = await savedForm("tabs");
    const stale = await saveForm({ db, id: saved.id, version: saved.version - 1, content: survey(), now: new Date() });
    expect(stale).toEqual({ kind: "conflict" });
  });

  it("rewrites a version until it has an answer, then adds one (rule 6)", async () => {
    const published = await publishedForm("versions");
    expect(published).toMatchObject({ state: "open", versionNumber: 1, hasChanges: false });

    const now = new Date();
    const reworded = survey([{ ...meal, title: text("غذای دلخواه شما؟") }, rating, comment]);
    const saved = await saveForm({ db, id: published.id, version: published.version, content: reworded, now });
    if (saved.kind !== "success") throw new Error("expected the save to work");
    const again = await publishForm({
      db,
      id: published.id,
      version: saved.version,
      opensAt: now,
      closesAt: week(now),
      userId,
      now,
    });
    expect(again).toMatchObject({ form: { versionNumber: 1 } });

    await answered(published.slug, { mealsq001: "pasta0001", rating001: 2 });

    if (again.kind !== "success") throw new Error("expected the publish to work");
    const withoutPasta = survey([{ ...meal, options: meal.options.slice(0, 2) }, rating, comment]);
    const next = await saveForm({ db, id: published.id, version: again.form.version, content: withoutPasta, now });
    if (next.kind !== "success") throw new Error("expected the save to work");
    const third = await publishForm({
      db,
      id: published.id,
      version: next.version,
      opensAt: now,
      closesAt: week(now),
      userId,
      now,
    });
    expect(third).toMatchObject({ form: { versionNumber: 2 } });

    // The removed option keeps the answer it got.
    const results = await formResults({ db, id: published.id });
    if (results.kind !== "success") throw new Error("expected results");
    const mealResult = results.results.questions.find((question) => question.id === meal.id);
    expect(mealResult).toMatchObject({
      options: [
        { id: "kebab0001", count: 0, removed: false },
        { id: "stew00001", count: 0, removed: false },
        { id: "pasta0001", count: 1, removed: true },
      ],
    });
  });

  it("refuses a type change on a question that has answers", async () => {
    const published = await publishedForm("types");
    await answered(published.slug, { mealsq001: "kebab0001", rating001: 5 });

    const now = new Date();
    const changed = survey([meal, { ...comment, id: rating.id }]);
    const saved = await saveForm({ db, id: published.id, version: published.version, content: changed, now });
    if (saved.kind !== "success") throw new Error("expected the save to work");
    const result = await publishForm({
      db,
      id: published.id,
      version: saved.version,
      opensAt: now,
      closesAt: week(now),
      userId,
      now,
    });
    expect(result).toMatchObject({ kind: "invalid", fields: { "content.questions.1.type": expect.any(String) } });
  });
});

/*===== Answering =====*/
describe("answering a form", () => {
  it("stores checked answers under a form code, dropping keys that aren't questions", async () => {
    const published = await publishedForm("answers");
    const receipt = await answered(published.slug, {
      mealsq001: "stew00001",
      rating001: "۴",
      comment01: "  غذا سرد است ",
      isAdmin: true,
    });
    expect(receipt.trackingCode).toMatch(TRACKING_CODE_PATTERN);
    expect(receipt.trackingCode.startsWith("HUT-F")).toBe(true);

    const [row] = await db.select().from(formSubmission).where(eq(formSubmission.trackingCode, receipt.trackingCode));
    expect(row?.answers).toEqual({ mealsq001: "stew00001", rating001: 4, comment01: "غذا سرد است" });
  });

  it("answers a wrong answer with a message on its question", async () => {
    const published = await publishedForm("wrong");
    const result = await submitForm({ db, slug: published.slug, answers: { mealsq001: "pizza0001" }, now: new Date() });
    expect(result).toMatchObject({
      kind: "invalid",
      fields: { mealsq001: expect.any(String), rating001: expect.any(String) },
    });
  });

  it("takes answers only while open, and again once the close date is moved (rule 4)", async () => {
    const published = await publishedForm("dates");
    const now = new Date();
    const afterClose = new Date(now.getTime() + 8 * DAY);
    const late = await submitForm({
      db,
      slug: published.slug,
      answers: { mealsq001: "kebab0001", rating001: 3 },
      now: afterClose,
    });
    expect(late).toMatchObject({ kind: "closed" });
    expect(await readForm({ db, slug: published.slug, now: afterClose })).toMatchObject({
      form: { state: "closed", questions: null },
    });

    await closeForm({ db, id: published.id, userId, now });
    expect(await readForm({ db, slug: published.slug, now: new Date() })).toMatchObject({ form: { state: "closed" } });
    expect(
      await moveCloseDate({ db, id: published.id, closesAt: new Date(now.getTime() - DAY), userId, now }),
    ).toMatchObject({
      kind: "invalid",
    });

    const reopened = await moveCloseDate({ db, id: published.id, closesAt: week(new Date()), userId, now: new Date() });
    expect(reopened).toMatchObject({ form: { state: "open" } });
    await answered(published.slug, { mealsq001: "kebab0001", rating001: 3 });
  });
});

/*===== Summary =====*/
describe("the summary", () => {
  it("counts numbers, dates, scales and texts over every answer", async () => {
    const age: FormQuestion = {
      type: "number",
      id: "agequest1",
      title: text("سن"),
      help: none,
      required: true,
      min: null,
      max: null,
      integer: true,
    };
    const visited: FormQuestion = {
      type: "date",
      id: "visited01",
      title: text("آخرین بار کی آمدید؟"),
      help: none,
      required: true,
      range: "any",
    };
    const published = await publishedForm("summary", survey([rating, age, visited, comment]));
    await answered(published.slug, { rating001: 5, agequest1: 20, visited01: "2026-10-23", comment01: "خوب" });
    await answered(published.slug, { rating001: 4, agequest1: 30, visited01: "2026-10-22" });

    const result = await formResults({ db, id: published.id });
    if (result.kind !== "success") throw new Error("expected results");
    const { total, perDay, questions } = result.results;
    expect(total).toBe(2);
    expect(perDay.reduce((sum, day) => sum + day.count, 0)).toBe(2);
    expect(questions).toEqual([
      expect.objectContaining({ id: "rating001", counts: [0, 0, 0, 1, 1], average: 4.5 }),
      expect.objectContaining({ id: "agequest1", answered: 2, lowest: 20, average: 25, highest: 30 }),
      // 1 Aban 1405 is 23 October 2026: one answer in each month.
      expect.objectContaining({
        id: "visited01",
        months: [
          { year: 1405, month: 7, count: 1 },
          { year: 1405, month: 8, count: 1 },
        ],
      }),
      expect.objectContaining({ id: "comment01", answered: 1, latest: [{ text: "خوب", createdAt: expect.any(Date) }] }),
    ]);
  });
});

/*===== Export =====*/
describe("exporting answers", () => {
  it("writes CSV that Excel reads as Persian, with an answer that looks like a formula kept as text", async () => {
    const published = await publishedForm("export");
    await answered(published.slug, { mealsq001: "kebab0001", rating001: 1, comment01: '=HYPERLINK("x")' });

    const result = await exportForm({ db, id: published.id });
    if (result.kind !== "success") throw new Error("expected the export to work");
    expect(result.csv.startsWith("﻿")).toBe(true);
    expect(result.csv).toContain("کباب");
    expect(result.csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
