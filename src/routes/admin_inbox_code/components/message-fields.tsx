import type { ReactNode } from "react";

import {
  FACULTY_LABELS,
  FIELD_OF_STUDY_LABELS,
  GENDER_LABELS,
  MARITAL_STATUS_LABELS,
} from "#/lib/public-forms/consultation-options";
import { KIND_OPTIONS, UNIT_LABELS } from "#/lib/public-forms/feedback-options";
import { formatNumber } from "#/lib/locale";
import type { Faculty, FieldOfStudy, Gender, MaritalStatus } from "#/orpc/consultation/constants";
import type { InboxMessage } from "#/orpc/inbox/contract";
import { m } from "#/paraglide/messages";

/*===== Message Fields =====*/

type Field = { label: string; value: ReactNode };

/** A stored option's name, or its key when the form no longer offers it. */
function named<Key extends string>(labels: Record<Key, () => string>, key: string): string {
  return labels[key as Key]?.() ?? key;
}

/** Contact details read left to right, and a reader can copy them. */
function Contact({ value, href }: { value: string; href: string }) {
  return (
    <a dir="ltr" href={href} className="text-brand-text hover:underline">
      {value}
    </a>
  );
}

function fieldsOf(message: InboxMessage): Field[] {
  const contact: Field[] = [
    ...(message.mobile
      ? [{ label: m.inbox_field_mobile(), value: <Contact value={message.mobile} href={`tel:${message.mobile}`} /> }]
      : []),
    ...(message.email
      ? [{ label: m.inbox_field_email(), value: <Contact value={message.email} href={`mailto:${message.email}`} /> }]
      : []),
  ];

  if (message.kind === "feedback") {
    return [
      { label: m.inbox_field_name(), value: [message.firstName, message.lastName].filter(Boolean).join(" ") },
      { label: m.inbox_field_unit(), value: named(UNIT_LABELS, message.unit) },
      { label: m.inbox_field_kind(), value: KIND_OPTIONS[message.feedbackKind].label() },
      ...(message.studentId
        ? [{ label: m.inbox_field_student_id(), value: <bdi className="tabular-nums">{message.studentId}</bdi> }]
        : []),
      ...contact,
    ];
  }
  return [
    { label: m.inbox_field_gender(), value: named<Gender>(GENDER_LABELS, message.gender) },
    { label: m.inbox_field_age(), value: formatNumber(message.age) },
    { label: m.inbox_field_marital(), value: named<MaritalStatus>(MARITAL_STATUS_LABELS, message.maritalStatus) },
    { label: m.inbox_field_faculty(), value: named<Faculty>(FACULTY_LABELS, message.faculty) },
    { label: m.inbox_field_field(), value: named<FieldOfStudy>(FIELD_OF_STUDY_LABELS, message.fieldOfStudy) },
    ...contact,
  ];
}

/** Who sent the message and what they chose, then what they wrote, as they wrote it. */
export function MessageFields({ message }: { message: InboxMessage }) {
  const text = message.kind === "feedback" ? message.body : message.question;
  return (
    <div className="grid gap-6">
      <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {fieldsOf(message).map((field) => (
          <div key={field.label} className="grid gap-1">
            <dt className="text-body-sm text-muted-foreground">{field.label}</dt>
            <dd className="font-bold text-heading">{field.value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-2">
        <h2 className="text-body-sm text-muted-foreground">
          {message.kind === "feedback" ? m.inbox_field_body() : m.inbox_field_question()}
        </h2>
        <p dir="auto" className="rounded-lg border bg-card p-5 text-prose whitespace-pre-line">
          {text}
        </p>
      </div>
    </div>
  );
}
