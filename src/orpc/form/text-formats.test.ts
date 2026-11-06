import { describe, expect, it } from "vitest";

import { isNationalId, TEXT_FORMAT } from "#/orpc/form/text-formats";

/*===== Text Formats =====*/
// The plan's rule 2: a preset brings what people type to one stored form, then checks it.

const normalize = (format: keyof typeof TEXT_FORMAT, value: string) => TEXT_FORMAT[format].normalize(value);

describe("text formats", () => {
  it("bring Persian digits and separators to one stored form", () => {
    expect(normalize("mobile", "+98 ۹۱۲ ۱۲۳-۴۵۶۷")).toBe("09121234567");
    expect(normalize("nationalId", "۰۰۱-۲۳۴۵۶۷-۹")).toBe("0012345679");
    expect(normalize("studentId", "۴۰۱ ۲۳ ۴۵")).toBe("4012345");
    expect(normalize("digits", "۱۲ ۳۴")).toBe("1234");
    expect(normalize("link", " hut.ac.ir/news ")).toBe("https://hut.ac.ir/news");
    expect(normalize("plain", " علي ")).toBe("علی");
  });

  it("give back a national ID's leading zeros", () => {
    expect(normalize("nationalId", "12345679")).toBe("0012345679");
  });

  it("refuse dots instead of dropping them", () => {
    expect(TEXT_FORMAT.digits.check(normalize("digits", "12.5"))).toBe(false);
  });

  it("accept only web links", () => {
    expect(TEXT_FORMAT.link.check(normalize("link", "hut.ac.ir"))).toBe(true);
    expect(TEXT_FORMAT.link.check(normalize("link", "javascript:alert(1)"))).toBe(false);
  });
});

describe("isNationalId", () => {
  it("checks the last digit against the other nine", () => {
    expect(isNationalId("0012345679")).toBe(true);
    expect(isNationalId("0012345678")).toBe(false);
  });

  it("refuses ten of the same digit, which pass the sum", () => {
    expect(isNationalId("1111111111")).toBe(false);
  });
});
