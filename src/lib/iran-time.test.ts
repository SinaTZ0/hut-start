import { describe, expect, it } from "vitest";

import { fromIranTime, toIranTime } from "#/lib/iran-time";

describe("Iran time", () => {
  it("turns a Jalali date and a time in Iran into the right moment, and back", () => {
    const moment = fromIranTime({ date: [1405, 8, 20], hour: 9, minute: 0 });
    expect(moment.toISOString()).toBe("2026-11-11T05:30:00.000Z");
    expect(toIranTime(moment)).toEqual({ date: [1405, 8, 20], hour: 9, minute: 0 });
  });

  it("keeps the day when the time is close to midnight in Iran", () => {
    const moment = fromIranTime({ date: [1405, 8, 20], hour: 0, minute: 10 });
    expect(moment.toISOString()).toBe("2026-11-10T20:40:00.000Z");
    expect(toIranTime(moment).date).toEqual([1405, 8, 20]);
  });
});
