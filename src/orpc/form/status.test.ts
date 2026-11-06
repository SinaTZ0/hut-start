import { describe, expect, it } from "vitest";

import { formState } from "#/orpc/form/status";

/*===== Form State =====*/
// The plan's rule 4: a form closes by itself at its close date, with nothing running on a timer.

const schedule = { opensAt: new Date("2026-11-01T00:00:00Z"), closesAt: new Date("2026-11-15T00:00:00Z") };

describe("formState", () => {
  it("takes answers only between its dates, and is closed from the close moment on", () => {
    expect(formState({ schedule, now: new Date("2026-10-31T23:59:59Z") })).toBe("waiting");
    expect(formState({ schedule, now: new Date("2026-11-14T23:59:59Z") })).toBe("open");
    expect(formState({ schedule, now: schedule.closesAt })).toBe("closed");
  });

  it("is a draft until it's published", () => {
    expect(formState({ schedule: null, now: new Date() })).toBe("draft");
  });
});
