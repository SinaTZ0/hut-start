import type { FeedbackUnit, FeedbackKind } from "#/orpc/feedback/constants";
import type { InboxState } from "#/orpc/inbox/constants";
import type { InboxMessage, InboxRow, TrackedMessage } from "#/orpc/inbox/contract";
import type { ConsultationRecord, FeedbackRecord } from "#/orpc/inbox/repository";

/*===== Inbox Mapper =====*/
// Stored rows to the inbox's shapes. The state follows from the two handling columns (src/db/schema.ts).

type Found = { kind: "feedback"; record: FeedbackRecord } | { kind: "consultation"; record: ConsultationRecord };

const EXCERPT_LENGTH = 160;

function stateOf(record: FeedbackRecord | ConsultationRecord): InboxState {
  if (!record.handledAt) return "open";
  return record.answer ? "answered" : "closed";
}

/** The start of a text on one line, for the list. */
function excerpt(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > EXCERPT_LENGTH ? `${line.slice(0, EXCERPT_LENGTH).trimEnd()}…` : line;
}

function handling(record: FeedbackRecord | ConsultationRecord) {
  return {
    code: record.trackingCode,
    state: stateOf(record),
    createdAt: record.createdAt,
    handledAt: record.handledAt,
  };
}

// The stored option values were checked against these lists when the message was sent.
const unitOf = (record: FeedbackRecord) => record.unit as FeedbackUnit;
const feedbackKindOf = (record: FeedbackRecord) => record.kind as FeedbackKind;

export function toInboxRow(found: Found): InboxRow {
  if (found.kind === "feedback") {
    const { record } = found;
    return {
      kind: "feedback",
      ...handling(record),
      name: [record.firstName, record.lastName].filter(Boolean).join(" "),
      unit: unitOf(record),
      feedbackKind: feedbackKindOf(record),
      excerpt: excerpt(record.body),
    };
  }
  const { record } = found;
  return {
    kind: "consultation",
    ...handling(record),
    fieldOfStudy: record.fieldOfStudy,
    excerpt: excerpt(record.question),
  };
}

export function toInboxMessage(found: Found): InboxMessage {
  if (found.kind === "feedback") {
    const { record } = found;
    return {
      kind: "feedback",
      ...handling(record),
      answer: record.answer,
      firstName: record.firstName,
      lastName: record.lastName,
      mobile: record.mobile,
      email: record.email,
      studentId: record.studentId,
      unit: unitOf(record),
      feedbackKind: feedbackKindOf(record),
      body: record.body,
    };
  }
  const { record } = found;
  return {
    kind: "consultation",
    ...handling(record),
    answer: record.answer,
    gender: record.gender,
    age: record.age,
    maritalStatus: record.maritalStatus,
    email: record.email,
    mobile: record.mobile,
    faculty: record.faculty,
    fieldOfStudy: record.fieldOfStudy,
    question: record.question,
  };
}

/** Only the state and the answer: the message and the contact details stay out (docs/frontend/inbox.md → The Rules). */
export function toTrackedMessage(found: Found): TrackedMessage {
  const { code: _code, ...rest } = handling(found.record);
  return { kind: found.kind, ...rest, answer: found.record.answer };
}
