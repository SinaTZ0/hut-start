import { describe, expect, it } from "vitest";

import { readDateText } from "#/components/shared/form-questions/date-answer";

describe("readDateText", () => {
  it("reads a Jalali date in Persian or Latin digits", () => {
    expect(readDateText("۱۴۰۵/۸/۱۵")).toBe("2026-11-06");
    expect(readDateText("1405-08-15")).toBe("2026-11-06");
  });

  it("reads a year from 1700 on as Western", () => {
    expect(readDateText("2026/11/06")).toBe("2026-11-06");
  });

  it("refuses a day the month doesn't have", () => {
    expect(readDateText("1405/07/31")).toBeNull();
    expect(readDateText("2026/02/30")).toBeNull();
    expect(readDateText("1405/13/01")).toBeNull();
    expect(readDateText("15 Aban")).toBeNull();
  });
});
