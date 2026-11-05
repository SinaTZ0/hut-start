import { describe, expect, it } from "vitest";

import { normalizePersianText, persianLineDirection } from "#/lib/persian-text";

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

describe("persianLineDirection", () => {
  it("reads a line right to left if it has any Persian, whatever word it starts with", () => {
    expect(persianLineDirection("HTML یک زبان است")).toBe("rtl");
    expect(persianLineDirection("زبان HTML را همه می‌شناسند")).toBe("rtl");
  });

  it("reads a line with no Persian letters left to right, its digits Persian or not", () => {
    expect(persianLineDirection("This is English.")).toBe("ltr");
    expect(persianLineDirection("Python ۳.۱۲")).toBe("ltr");
  });

  it("leaves a line with no letters to what's around it", () => {
    expect(persianLineDirection("")).toBeUndefined();
    expect(persianLineDirection("۱۴۰۵/۰۸/۱۴")).toBeUndefined();
    expect(persianLineDirection("2026 - 11")).toBeUndefined();
  });
});
