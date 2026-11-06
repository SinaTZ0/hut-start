import { exportForm, formAnswers, formResults } from "#/orpc/form/results";
import {
  closeForm,
  createForm,
  deleteForm,
  duplicateForm,
  getForm,
  listForms,
  moveCloseDate,
  publishForm,
  readForm,
  saveForm,
  submitForm,
} from "#/orpc/form/service";
import { base } from "#/orpc/implementer.server";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { captchaMiddleware } from "#/orpc/middleware/captcha/captcha.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";
import { rateLimitMiddleware } from "#/orpc/middleware/rate-limit/rate-limit.middleware";
import { m } from "#/paraglide/messages";

/*===== Errors =====*/
const NO_FIELDS = { errors: [], fields: {} };

/** A message for the admin: another tab has moved the form on, so what this page shows is out of date. */
function conflictData() {
  return { errors: [m.form_builder_conflict()], fields: {} };
}

function notPublishedData() {
  return { errors: [m.form_builder_error_not_published()], fields: {} };
}

const admin = () => requireRoleMiddleware("admin");

/*===== Admin: Read =====*/
export const listFormsProcedure = base.form.list
  .use(admin())
  .use(provideDbMiddleware)
  .handler(({ context }) => listForms({ db: context.db, now: new Date() }));

export const getFormProcedure = base.form.get
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await getForm({ db: context.db, id: input.id, now: new Date() });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    return result.form;
  });

/*===== Admin: Create =====*/
export const createFormProcedure = base.form.create
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await createForm({ db: context.db, slug: input.slug, userId: context.user.id, now: new Date() });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
    return result.form;
  });

export const duplicateFormProcedure = base.form.duplicate
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await duplicateForm({ db: context.db, ...input, userId: context.user.id, now: new Date() });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
    return result.form;
  });

/*===== Admin: Save and Publish =====*/
export const saveFormProcedure = base.form.save
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await saveForm({ db: context.db, ...input, now: new Date() });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "conflict") throw errors.CONFLICT({ data: conflictData() });
    return { version: result.version, hasChanges: result.hasChanges, updatedAt: result.updatedAt };
  });

export const publishFormProcedure = base.form.publish
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await publishForm({ db: context.db, ...input, userId: context.user.id, now: new Date() });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "conflict") throw errors.CONFLICT({ data: conflictData() });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
    return result.form;
  });

/*===== Admin: Dates =====*/
export const moveFormCloseDateProcedure = base.form.moveCloseDate
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await moveCloseDate({ db: context.db, ...input, userId: context.user.id, now: new Date() });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "conflict") throw errors.CONFLICT({ data: notPublishedData() });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
    return result.form;
  });

export const closeFormProcedure = base.form.close
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await closeForm({ db: context.db, id: input.id, userId: context.user.id, now: new Date() });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "conflict") throw errors.CONFLICT({ data: notPublishedData() });
    return result.form;
  });

/*===== Admin: Delete =====*/
export const deleteFormProcedure = base.form.delete
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await deleteForm({ db: context.db, id: input.id, userId: context.user.id, now: new Date() });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
  });

/*===== Admin: Results =====*/
export const formResultsProcedure = base.form.results
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await formResults({ db: context.db, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    return result.results;
  });

export const formAnswersProcedure = base.form.answers
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await formAnswers({ db: context.db, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    return result.answers;
  });

// Reads every answer of a form at once, so it gets a limit of its own.
const EXPORT_RATE_LIMIT = { name: "form-export", limit: 20, windowMs: 10 * 60_000 };

export const exportFormProcedure = base.form.export
  .use(rateLimitMiddleware(EXPORT_RATE_LIMIT))
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await exportForm({ db: context.db, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    return { filename: result.filename, csv: result.csv };
  });

/*===== Public =====*/
export const readFormProcedure = base.form.read.use(provideDbMiddleware).handler(async ({ context, input, errors }) => {
  const result = await readForm({ db: context.db, slug: input.slug, now: new Date() });
  if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
  return result.form;
});

// Public and writing, so it gets its own limit on top of the captcha. Kept loose enough for many students behind one
// mobile carrier's address (docs/backend/architecture.md → Rate limiting): a class may answer a survey at once.
const SUBMIT_RATE_LIMIT = { name: "form-submit", limit: 20, windowMs: 10 * 60_000 };

export const submitFormProcedure = base.form.submit
  .use(rateLimitMiddleware(SUBMIT_RATE_LIMIT))
  .use(captchaMiddleware)
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await submitForm({ db: context.db, slug: input.slug, answers: input.answers, now: new Date() });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "closed") throw errors.FORM_CLOSED({ data: { errors: [result.message], fields: {} } });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
    return result.receipt;
  });
