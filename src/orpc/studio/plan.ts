import { z } from "zod";

import { NEW_PAGE_LIMITS, NEW_PAGE_PATH_PATTERN } from "#/lib/new-page/target";

/*===== Something Else's Plan =====*/
// A request for something else plans before it builds (docs/future-plan/cms/studio-rework.md → 6): the agent's answer
// ends with a `studio-plan` block (box/agents/AGENTS.md → Something Else: Plan First), the chat shows it as a card with
// Agree, and the server reads the same block from the stored events, never the browser's copy. Browser-safe.

const nameSchema = z.string().trim().min(1).max(NEW_PAGE_LIMITS.name);

/**
 * What the agent plans: the new page, a copy of a registry page at an address with its names (null for none), and the
 * existing pages it changes, by id. Its explanation for the admin is the prose above the block.
 */
export const studioPlanSchema = z.object({
  newPage: z
    .object({
      like: z.string().max(100),
      path: z.string().trim().max(NEW_PAGE_LIMITS.path).regex(NEW_PAGE_PATH_PATTERN),
      name: z.object({ fa: nameSchema, en: nameSchema }),
    })
    .nullable()
    .default(null),
  pages: z.array(z.string().max(100)).max(30).default([]),
});

export type StudioPlan = z.infer<typeof studioPlanSchema>;

const FENCE = /```studio-plan[^\n]*\n([\s\S]*?)```/g;

/**
 * The plan at the end of an answer, and the answer's text without it. `null` when the text has no plan block, or its
 * last one isn't a plan: the block then stays in the text, as the agent wrote it.
 */
export function splitPlan(text: string): { text: string; plan: StudioPlan } | null {
  const blocks = [...text.matchAll(FENCE)];
  const last = blocks.at(-1);
  if (!last) return null;
  let json: unknown;
  try {
    json = JSON.parse(last[1] ?? "");
  } catch {
    return null;
  }
  const parsed = studioPlanSchema.safeParse(json);
  if (!parsed.success) return null;
  return { text: text.replace(FENCE, "").trim(), plan: parsed.data };
}

/** A stored event, as `findEvents` reads it. */
type PlanEvent = { source: string; type: string; data: unknown };

const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};

/**
 * The newest plan the agent wrote in a request's events: its own session's (`sessionId`, named after its box) answers,
 * read as the transcript reads them (`transcript-model.ts`), newest first.
 */
export function lastPlan({ events, sessionId }: { events: PlanEvent[]; sessionId: string }): StudioPlan | null {
  for (const event of events.toReversed()) {
    const data = record(event.data);
    if (event.source !== "dsh" || event.type !== "session.event" || data.sessionId !== sessionId) continue;
    const inner = record(data.event);
    if (inner.type !== "assistant/message") continue;
    const content = record(record(inner.data).message).content;
    const blocks = Array.isArray(content) ? content : [];
    for (const block of blocks.toReversed()) {
      const { type, text } = record(block);
      if (type !== "text" || typeof text !== "string") continue;
      const found = splitPlan(text);
      if (found) return found.plan;
    }
  }
  return null;
}
