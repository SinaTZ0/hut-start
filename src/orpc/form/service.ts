import { isDeepStrictEqual } from "node:util";

import type { Database } from "#/db/client.server";
import { isUniqueViolation } from "#/db/errors.server";
import { createLogger } from "#/lib/logger.server";
import { issuesToErrorData } from "#/lib/schema-issues";
import { withTrackingCode } from "#/lib/tracking-code.server";
import type { QuestionType } from "#/orpc/form/catalogue";
import { compileForm } from "#/orpc/form/compile";
import { EMPTY_FORM_CONTENT, type FormContent, publishedContentSchema } from "#/orpc/form/content";
import type { FormDetail, FormReceipt, FormRow, PublicForm } from "#/orpc/form/contract";
import { scheduleOf, toFormDetail, toFormRow } from "#/orpc/form/mapper";
import {
  countAnswersByVersion,
  deleteFormRow,
  findForm,
  findFormBySlug,
  findForms,
  findVersions,
  insertForm,
  insertSubmission,
  insertVersion,
  lockForm,
  replaceVersionContent,
  saveFormContent,
  updateForm,
  type FormRecord,
} from "#/orpc/form/repository";
import { formState } from "#/orpc/form/status";
import { formScheduleSchema, formSlugSchema } from "#/orpc/form/validation";
import { m } from "#/paraglide/messages";

const log = createLogger("form");

/*===== Outcomes =====*/
type NotFound = { kind: "not-found" };
/** The form has moved on since the page loaded it, or isn't in a state the action applies to. */
type Conflict = { kind: "conflict" };
type Invalid = { kind: "invalid"; fields: Record<string, string> };
type Done = { kind: "success"; form: FormDetail };

/** Messages keyed by where they belong in the input (`content.questions.2.title.fa`). */
function fieldsOf({ issues, prefix }: { issues: Parameters<typeof issuesToErrorData>[0]; prefix?: string }) {
  const { fields } = issuesToErrorData(issues);
  if (!prefix) return fields;
  return Object.fromEntries(Object.entries(fields).map(([path, message]) => [`${prefix}.${path}`, message]));
}

/*===== Read =====*/

export async function listForms({ db, now }: { db: Database; now: Date }): Promise<FormRow[]> {
  return (await findForms({ db })).map((form) => toFormRow({ form, now }));
}

export async function getForm({ db, id, now }: { db: Database; id: string; now: Date }): Promise<Done | NotFound> {
  const form = await findForm({ db, id });
  return form ? { kind: "success", form: toFormDetail({ form, now }) } : { kind: "not-found" };
}

/** The form as it now stands, read after its transaction has ended. */
async function freshForm({ db, id, now }: { db: Database; id: string; now: Date }): Promise<Done> {
  const form = await findForm({ db, id });
  if (!form) throw new Error(`Form ${id} is gone right after being changed`);
  return { kind: "success", form: toFormDetail({ form, now }) };
}

/*===== Create =====*/

/**
 * Inserts a form at the address, or says why it can't have it. An address is taken for good, even by a deleted form (the
 * plan's rule 5); the unique index decides, so two admins asking at once can't both get it.
 */
async function insertAt({
  db,
  slug,
  content,
}: {
  db: Database;
  slug: string;
  content: FormContent;
}): Promise<{ kind: "success"; form: FormRecord } | Invalid> {
  const parsed = formSlugSchema.safeParse(slug);
  if (!parsed.success) return { kind: "invalid", fields: { slug: parsed.error.issues[0]?.message ?? "" } };
  try {
    return { kind: "success", form: await insertForm({ db, values: { slug: parsed.data, content } }) };
  } catch (error) {
    if (isUniqueViolation(error)) return { kind: "invalid", fields: { slug: m.form_builder_error_slug_taken() } };
    throw error;
  }
}

export async function createForm({
  db,
  slug,
  userId,
  now,
}: {
  db: Database;
  slug: string;
  userId: string;
  now: Date;
}): Promise<Done | Invalid> {
  const inserted = await insertAt({ db, slug, content: EMPTY_FORM_CONTENT });
  if (inserted.kind !== "success") return inserted;
  log.info({ userId, formId: inserted.form.id, slug: inserted.form.slug }, "form created");
  return freshForm({ db, id: inserted.form.id, now });
}

/** A copy of the working copy at a new address: the same questions, ids included, as a draft with no answers. */
export async function duplicateForm({
  db,
  id,
  slug,
  userId,
  now,
}: {
  db: Database;
  id: string;
  slug: string;
  userId: string;
  now: Date;
}): Promise<Done | NotFound | Invalid> {
  const source = await findForm({ db, id });
  if (!source) return { kind: "not-found" };
  const inserted = await insertAt({ db, slug, content: source.content });
  if (inserted.kind !== "success") return inserted;
  log.info({ userId, formId: inserted.form.id, from: id }, "form duplicated");
  return freshForm({ db, id: inserted.form.id, now });
}

/*===== Save =====*/

/** Saves the working copy. Visitors see none of it until it's published. */
export async function saveForm({
  db,
  id,
  version,
  content,
  now,
}: {
  db: Database;
  id: string;
  version: number;
  content: FormContent;
  now: Date;
}): Promise<{ kind: "success"; version: number; hasChanges: boolean; updatedAt: Date } | NotFound | Conflict> {
  const form = await findForm({ db, id });
  if (!form) return { kind: "not-found" };
  if (form.version !== version) return { kind: "conflict" };

  const saved = await saveFormContent({ db, id, version, content });
  if (!saved) return { kind: "conflict" };

  const { hasChanges } = toFormRow({ form: { ...form, ...saved }, now });
  return { kind: "success", version: saved.version, hasChanges, updatedAt: saved.updatedAt };
}

/*===== Publish =====*/

/**
 * Questions whose id an answered version gave another type: their old answers would be charted and read as the wrong kind
 * (the plan's rule 6). The builder gives a question a new id when its type changes, so only a hand-made request gets here.
 */
function typeChanges({ content, answered }: { content: FormContent; answered: FormContent[] }): Invalid | null {
  const types = new Map<string, QuestionType>();
  for (const { questions } of answered) for (const question of questions) types.set(question.id, question.type);

  const fields: Record<string, string> = {};
  content.questions.forEach((question, index) => {
    const type = types.get(question.id);
    if (type && type !== question.type) fields[`content.questions.${index}.type`] = m.form_builder_error_type_changed();
  });
  return Object.keys(fields).length > 0 ? { kind: "invalid", fields } : null;
}

/**
 * Puts the saved working copy on the site with these dates. A version is frozen once it has an answer (rule 6), so changes
 * to a form with answers become a new version; until then the current one is rewritten, and unchanged content only moves
 * the dates.
 *
 * @returns `invalid` with what the content still needs (`content.…`) or what's wrong with a date (`closesAt`).
 */
export async function publishForm({
  db,
  id,
  version,
  opensAt,
  closesAt,
  userId,
  now,
}: {
  db: Database;
  id: string;
  version: number;
  opensAt: Date;
  closesAt: Date;
  userId: string;
  now: Date;
}): Promise<Done | NotFound | Conflict | Invalid> {
  const schedule = formScheduleSchema(now).safeParse({ opensAt, closesAt });
  if (!schedule.success) return { kind: "invalid", fields: fieldsOf({ issues: schedule.error.issues }) };

  const result = await db.transaction(async (tx): Promise<{ kind: "success" } | NotFound | Conflict | Invalid> => {
    const form = await lockForm({ db: tx, id });
    if (!form) return { kind: "not-found" };
    if (form.version !== version) return { kind: "conflict" };

    const parsed = publishedContentSchema.safeParse(form.content);
    if (!parsed.success)
      return { kind: "invalid", fields: fieldsOf({ issues: parsed.error.issues, prefix: "content" }) };
    const content = parsed.data;

    const versions = await findVersions({ db: tx, formId: id });
    const answers = await countAnswersByVersion({ db: tx, formId: id });
    const answered = versions.filter((each) => answers.has(each.id)).map((each) => each.content);
    const changed = typeChanges({ content, answered });
    if (changed) return changed;

    /*------ The Version ------*/
    const current = versions.find((each) => each.id === form.currentVersionId);
    let currentVersionId = current?.id;
    if (current && isDeepStrictEqual(current.content, content)) {
      // Only the dates move.
    } else if (current && !answers.has(current.id)) {
      await replaceVersionContent({ db: tx, id: current.id, content, publishedAt: now });
    } else {
      const number = (versions[0]?.number ?? 0) + 1;
      currentVersionId = (await insertVersion({ db: tx, values: { formId: id, number, content, publishedAt: now } }))
        .id;
    }

    /*------ The Form ------*/
    // The working copy takes the cleaned content, so it matches what visitors get.
    await updateForm({
      db: tx,
      id,
      values: { content, currentVersionId, opensAt, closesAt, version: form.version + 1 },
    });
    return { kind: "success" };
  });
  if (result.kind !== "success") return result;

  log.info({ userId, formId: id, opensAt, closesAt }, "form published");
  return freshForm({ db, id, now });
}

/*===== Dates =====*/

/**
 * Moves a published form's close date to a future time, which reopens a closed one (the plan's rule 4). The working copy
 * isn't touched, so this works while it's half edited.
 *
 * @returns `conflict` for a form never published, `invalid` for a close date in the past or before it opens.
 */
export async function moveCloseDate({
  db,
  id,
  closesAt,
  userId,
  now,
}: {
  db: Database;
  id: string;
  closesAt: Date;
  userId: string;
  now: Date;
}): Promise<Done | NotFound | Conflict | Invalid> {
  const result = await db.transaction(async (tx): Promise<{ kind: "success" } | NotFound | Conflict | Invalid> => {
    const form = await lockForm({ db: tx, id });
    if (!form) return { kind: "not-found" };
    const schedule = scheduleOf(form);
    if (!schedule) return { kind: "conflict" };

    const parsed = formScheduleSchema(now).safeParse({ opensAt: schedule.opensAt, closesAt });
    if (!parsed.success) return { kind: "invalid", fields: fieldsOf({ issues: parsed.error.issues }) };

    await updateForm({ db: tx, id, values: { closesAt } });
    return { kind: "success" };
  });
  if (result.kind !== "success") return result;

  log.info({ userId, formId: id, closesAt }, "form close date moved");
  return freshForm({ db, id, now });
}

/** Stops a published form taking answers now. One not open yet closes before it ever opens. */
export async function closeForm({
  db,
  id,
  userId,
  now,
}: {
  db: Database;
  id: string;
  userId: string;
  now: Date;
}): Promise<Done | NotFound | Conflict> {
  const result = await db.transaction(async (tx): Promise<{ kind: "success" } | NotFound | Conflict> => {
    const form = await lockForm({ db: tx, id });
    if (!form) return { kind: "not-found" };
    const schedule = scheduleOf(form);
    if (!schedule) return { kind: "conflict" };
    if (formState({ schedule, now }) === "closed") return { kind: "success" };

    await updateForm({
      db: tx,
      id,
      values: { closesAt: now, opensAt: schedule.opensAt > now ? now : schedule.opensAt },
    });
    return { kind: "success" };
  });
  if (result.kind !== "success") return result;

  log.info({ userId, formId: id }, "form closed");
  return freshForm({ db, id, now });
}

/*===== Delete =====*/

/**
 * A form never published goes for good: nothing can link to it, so its address is free again (how a mistyped one is
 * fixed). A published one only leaves the list; its answers and address stay, and its page reads as closed (rule 5).
 */
export async function deleteForm({
  db,
  id,
  userId,
  now,
}: {
  db: Database;
  id: string;
  userId: string;
  now: Date;
}): Promise<{ kind: "success" } | NotFound> {
  const result = await db.transaction(async (tx) => {
    const form = await lockForm({ db: tx, id });
    if (!form) return null;
    if (form.currentVersionId) await updateForm({ db: tx, id, values: { deletedAt: now } });
    else await deleteFormRow({ db: tx, id });
    return { kept: Boolean(form.currentVersionId) };
  });
  if (!result) return { kind: "not-found" };

  log.info({ userId, formId: id, kept: result.kept }, "form deleted");
  return { kind: "success" };
}

/*===== The Form Page =====*/

/** The published form at an address, as visitors find it now: a deleted one reads as closed since it was deleted. */
async function visibleForm({ db, slug, now }: { db: Database; slug: string; now: Date }) {
  const form = await findFormBySlug({ db, slug });
  const schedule = form && scheduleOf(form);
  if (!form?.current || !schedule) return null;

  const { deletedAt } = form;
  const closesAt = deletedAt && deletedAt < schedule.closesAt ? deletedAt : schedule.closesAt;
  const state = deletedAt ? "closed" : formState({ schedule, now });
  if (state === "draft") throw new Error(`Form ${form.id} has a schedule but reads as a draft`);
  return { form, version: form.current, opensAt: schedule.opensAt, closesAt, state };
}

export async function readForm({
  db,
  slug,
  now,
}: {
  db: Database;
  slug: string;
  now: Date;
}): Promise<{ kind: "success"; form: PublicForm } | NotFound> {
  const visible = await visibleForm({ db, slug, now });
  if (!visible) return { kind: "not-found" };

  const { form, version, opensAt, closesAt, state } = visible;
  const { title, intro, questions } = version.content;
  return {
    kind: "success",
    form: { slug: form.slug, state, title, intro, opensAt, closesAt, questions: state === "open" ? questions : null },
  };
}

/**
 * Checks a visitor's answers against the version visitors get now and records them, under a new tracking code (`F`). The
 * dates are checked here, at the moment it's sent: a page left open past the close date can't slip one in (rule 4).
 *
 * @returns `closed` with the reason for the visitor, `invalid` with a message per question id.
 */
export async function submitForm({
  db,
  slug,
  answers,
  now,
}: {
  db: Database;
  slug: string;
  answers: Record<string, unknown>;
  now: Date;
}): Promise<{ kind: "success"; receipt: FormReceipt } | NotFound | { kind: "closed"; message: string } | Invalid> {
  const visible = await visibleForm({ db, slug, now });
  if (!visible) return { kind: "not-found" };

  const { form, version, state } = visible;
  if (state === "waiting") return { kind: "closed", message: m.form_error_not_open() };
  if (state === "closed") return { kind: "closed", message: m.form_error_closed() };

  const parsed = compileForm({ questions: version.content.questions, now: () => now }).safeParse(answers);
  if (!parsed.success) return { kind: "invalid", fields: fieldsOf({ issues: parsed.error.issues }) };

  const row = await withTrackingCode({
    kind: "F",
    insert: (trackingCode) =>
      insertSubmission({ db, values: { formId: form.id, versionId: version.id, trackingCode, answers: parsed.data } }),
  });
  return { kind: "success", receipt: { trackingCode: row.trackingCode, createdAt: row.createdAt } };
}
