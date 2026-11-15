import { inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

import { db } from "#/db/client.server";
import { consultationRequest, feedbackMessage } from "#/db/schema";
import { submitConsultation } from "#/orpc/consultation/service";
import { submitFeedback } from "#/orpc/feedback/service";
import type { InboxAnswer } from "#/orpc/inbox/answer";
import { answerInboxMessage, closeInboxMessage, trackInboxMessage } from "#/orpc/inbox/service";

/*===== Inbox =====*/
// Runs against the real database (`DATABASE_URL`): "answered once" is the update's own condition. Every row is created
// per run and removed afterwards.

const feedbackCodes: string[] = [];
const consultationCodes: string[] = [];

afterAll(async () => {
  if (feedbackCodes.length)
    await db.delete(feedbackMessage).where(inArray(feedbackMessage.trackingCode, feedbackCodes));
  if (consultationCodes.length) {
    await db.delete(consultationRequest).where(inArray(consultationRequest.trackingCode, consultationCodes));
  }
  await db.$client.end();
});

async function newFeedback(): Promise<string> {
  const result = await submitFeedback({
    db,
    input: {
      firstName: "سارا",
      mobile: "09121234567",
      unit: "security",
      kind: "complaint",
      body: "چراغ پارکینگ خاموش است.",
    },
  });
  if (result.kind !== "success") throw new Error(`expected success, got ${JSON.stringify(result)}`);
  feedbackCodes.push(result.receipt.trackingCode);
  return result.receipt.trackingCode;
}

const ANSWER: InboxAnswer = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "چراغ‌ها تعمیر شد." }] }, { type: "paragraph" }],
};

describe("inbox", () => {
  it("answers a message once, and the visitor sees only its state and the answer", async () => {
    const code = await newFeedback();

    // The empty line the editor keeps for the caret isn't stored.
    expect(await answerInboxMessage({ db, code, answer: ANSWER })).toMatchObject({
      kind: "success",
      message: { state: "answered", answer: { content: [ANSWER.content[0]] } },
    });

    expect(await answerInboxMessage({ db, code, answer: ANSWER })).toEqual({ kind: "already-handled" });
    expect(await closeInboxMessage({ db, code })).toEqual({ kind: "already-handled" });

    // Typed by hand: lower case and Persian digits still find it.
    const typed = code.toLowerCase().replace("0", "۰");
    const tracked = await trackInboxMessage({ db, code: typed });
    if (tracked.kind !== "found") throw new Error("expected the message to be found");
    expect(tracked.message).toMatchObject({
      kind: "feedback",
      state: "answered",
      answer: { content: [ANSWER.content[0]] },
    });
    expect(Object.keys(tracked.message).toSorted()).toEqual(["answer", "createdAt", "handledAt", "kind", "state"]);
  });

  it("closes a consultation question without an answer", async () => {
    const sent = await submitConsultation({
      db,
      input: {
        gender: "unspecified",
        age: 20,
        maritalStatus: "unspecified",
        faculty: "unspecified",
        fieldOfStudy: "unspecified",
        question: "برای مشاوره تحصیلی چه زمانی وقت بگیرم؟",
      },
    });
    if (sent.kind !== "success") throw new Error(`expected success, got ${JSON.stringify(sent)}`);
    consultationCodes.push(sent.receipt.trackingCode);

    expect(await closeInboxMessage({ db, code: sent.receipt.trackingCode })).toMatchObject({
      kind: "success",
      message: { kind: "consultation", state: "closed", answer: null },
    });
  });

  it("refuses an empty answer and a script link, and leaves the message open", async () => {
    const code = await newFeedback();
    const empty = await answerInboxMessage({ db, code, answer: { type: "doc", content: [{ type: "paragraph" }] } });
    expect(empty).toMatchObject({ kind: "invalid", fields: { answer: expect.any(String) } });

    const scripted: InboxAnswer = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "اینجا", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }],
        },
      ],
    };
    expect(await answerInboxMessage({ db, code, answer: scripted })).toMatchObject({ kind: "invalid" });

    const tracked = await trackInboxMessage({ db, code });
    expect(tracked).toMatchObject({ kind: "found", message: { state: "open", answer: null } });
  });

  it("finds nothing for a code from another form", async () => {
    expect(await trackInboxMessage({ db, code: "HUT-F0500000000" })).toEqual({ kind: "not-found" });
  });
});
