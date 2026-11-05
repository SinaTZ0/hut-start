import { describe, expect, it } from "vitest";

import { lineDirection, normalizePersianText } from "#/lib/persian-text";

/*===== Persian Text =====*/
// Text that looks the same must be stored the same, or searches and comparisons miss it. What carries meaning (a ZWNJ
// inside a word, Latin digits) must survive.

describe("normalizePersianText", () => {
  it("turns Arabic yeh and kaf into Persian", () => {
    expect(normalizePersianText("علي كتاب")).toBe("علی کتاب");
  });

  it("removes direction marks", () => {
    expect(normalizePersianText("‏سلام‎")).toBe("سلام");
  });

  it("keeps a ZWNJ inside a word and Latin digits", () => {
    expect(normalizePersianText("می‌خواهم 3 تا")).toBe("می‌خواهم 3 تا");
  });

  it("leaves clean text unchanged", () => {
    const text = "یادداشت‌های من برای ۱۴۰۳";

    expect(normalizePersianText(text)).toBe(text);
  });
});

const persian = (line: string) => lineDirection({ line, language: "fa" });
const english = (line: string) => lineDirection({ line, language: "en" });

describe("lineDirection", () => {
  it("reads a line of a Persian article right to left if it has any Persian, whatever word it starts with", () => {
    expect(persian("HTML یک زبان است")).toBe("rtl");
    expect(persian("زبان HTML را همه می‌شناسند")).toBe("rtl");
  });

  it("reads a line of a Persian article with no Persian letters left to right, its digits Persian or not", () => {
    expect(persian("This is English.")).toBe("ltr");
    expect(persian("Python ۳.۱۲")).toBe("ltr");
  });

  it("reads a line of an English article the other way round", () => {
    expect(english("The word دانشگاه means university")).toBe("ltr");
    expect(english("دانشگاه is a word")).toBe("ltr");
    expect(english("دانشگاه صنعتی همدان")).toBe("rtl");
  });

  it("leaves a line with no letters to what's around it", () => {
    for (const line of ["", "۱۴۰۵/۰۸/۱۴", "2026 - 11"]) {
      expect(persian(line)).toBeUndefined();
      expect(english(line)).toBeUndefined();
    }
  });
});
