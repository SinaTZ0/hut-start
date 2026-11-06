import { describe, expect, it } from "vitest";

import { type FormQuestion, publishedQuestionsSchema } from "#/orpc/form/catalogue";
import { compileForm } from "#/orpc/form/compile";

/*===== Fixtures =====*/

const text = (fa: string) => ({ fa });
const none = text("");

const QUESTIONS: FormQuestion[] = [
  { type: "section", id: "section01", title: text("درباره شما"), help: none },
  {
    type: "text",
    id: "student01",
    title: text("شماره دانشجویی"),
    help: none,
    required: true,
    format: "studentId",
    minLength: null,
    maxLength: null,
  },
  { type: "number", id: "age000001", title: text("سن"), help: none, required: false, min: 16, max: 99, integer: true },
  {
    type: "choice",
    id: "meals0001",
    title: text("کدام وعده‌ها؟"),
    help: none,
    required: true,
    options: [
      { id: "breakfast", label: text("صبحانه") },
      { id: "lunch0001", label: text("ناهار") },
      { id: "dinner001", label: text("شام") },
    ],
    multiple: true,
    minChoices: 1,
    maxChoices: 2,
    display: "list",
  },
  {
    type: "scale",
    id: "rating001",
    title: text("چقدر راضی هستید؟"),
    help: none,
    required: true,
    points: 5,
    lowLabel: none,
    highLabel: none,
  },
  { type: "date", id: "visited01", title: text("کی آمدید؟"), help: none, required: false, range: "past" },
  { type: "consent", id: "agree0001", title: text("می‌پذیرم"), help: none },
];

// 2026-11-06 at noon in Iran.
const now = () => new Date("2026-11-06T08:30:00Z");
const schema = compileForm({ questions: QUESTIONS, now });

const answers = {
  student01: "۴۰۱۲۳۴۵",
  age000001: "۲۰",
  meals0001: ["dinner001", "breakfast", "dinner001"],
  rating001: "4",
  visited01: "2026-11-01",
  agree0001: true,
};

const refused = (patch: Record<string, unknown>) => !schema.safeParse({ ...answers, ...patch }).success;

/*===== Compiling =====*/

describe("compileForm", () => {
  it("stores what the inputs give in one form, and passes it again unchanged", () => {
    const stored = schema.parse(answers);
    expect(stored).toEqual({
      student01: "4012345",
      age000001: 20,
      meals0001: ["breakfast", "dinner001"],
      rating001: 4,
      visited01: "2026-11-01",
      agree0001: true,
    });
    // The browser sends what it checked; the server must accept the same thing (the plan's rule 3).
    expect(schema.parse(stored)).toEqual(stored);
  });

  it("drops a key that isn't one of the questions", () => {
    const stored = schema.parse({ ...answers, section01: "x", isAdmin: true });
    expect(stored).not.toHaveProperty("section01");
    expect(stored).not.toHaveProperty("isAdmin");
  });

  it("asks for a required answer and leaves out a blank optional one", () => {
    const result = schema.safeParse({ ...answers, student01: "  ", age000001: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual(["student01"]);
    expect(schema.parse({ ...answers, age000001: "" })).not.toHaveProperty("age000001");
  });

  it("refuses answers outside the question's rules", () => {
    expect(refused({ meals0001: ["breakfast", "lunch0001", "dinner001"] })).toBe(true);
    expect(refused({ meals0001: ["brunch"] })).toBe(true);
    expect(refused({ rating001: 6 })).toBe(true);
    expect(refused({ visited01: "2026-11-07" })).toBe(true);
    expect(refused({ agree0001: false })).toBe(true);
  });
});

/*===== Publishing =====*/

describe("publishedQuestionsSchema", () => {
  it("refuses a minimum above the maximum", () => {
    const [, , number] = QUESTIONS;
    const result = publishedQuestionsSchema.safeParse([{ ...number, min: 50, max: 20 }]);
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual(["0.max"]);
  });
});
