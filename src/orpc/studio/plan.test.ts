import { describe, expect, it } from "vitest";

import { lastPlan, splitPlan } from "#/orpc/studio/plan";

const block = (json: string) => `I'll make the page.\n\n\`\`\`studio-plan\n${json}\n\`\`\``;
const answer = (n: number, text: string) => ({
  source: "dsh",
  type: "session.event",
  n,
  data: {
    sessionId: "box1",
    event: { type: "assistant/message", data: { message: { content: [{ type: "text", text }] } } },
  },
});

// What the admin agrees to is read from the agent's own words (docs/future-plan/cms/studio-rework.md → 6).
describe("something else's plan", () => {
  it("is the block at the end of an answer, taken out of its text", () => {
    const split = splitPlan(
      block('{"newPage": {"like": "office-press", "path": "/offices/robotics", "name": {"fa": "ر", "en": "R"}}}'),
    );
    expect(split?.text).toBe("I'll make the page.");
    expect(split?.plan).toEqual({
      newPage: { like: "office-press", path: "/offices/robotics", name: { fa: "ر", en: "R" } },
      pages: [],
    });
  });

  it("is no plan when the block isn't one", () => {
    expect(splitPlan(block("{not json"))).toBeNull();
    expect(
      splitPlan(block('{"newPage": {"like": "x", "path": "Offices/X", "name": {"fa": "a", "en": "b"}}}')),
    ).toBeNull();
  });

  it("is the newest the agent's own session wrote", () => {
    const helper = { ...answer(3, block('{"newPage": null, "pages": ["home"]}')), data: { sessionId: "helper" } };
    const events = [answer(1, block('{"newPage": null, "pages": ["about"]}')), answer(2, "No plan here."), helper];
    expect(lastPlan({ events, sessionId: "box1" })?.pages).toEqual(["about"]);
  });
});
