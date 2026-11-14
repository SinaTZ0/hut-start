import {
  cancelSchedule,
  createDraft,
  deleteDraft,
  discardChanges,
  findDraftForPage,
  getDraft,
  listDrafts,
  previewDraft,
  publishDraft,
  saveDraft,
  scheduleDraft,
  unpublishDraft,
  uploadDraftFile,
  uploadDraftPhoto,
} from "#/orpc/article-draft/service";
import { FILE_UPLOAD_RATE_LIMIT } from "#/lib/stored-file";
import type { UserRole } from "#/lib/user-constants";
import { base } from "#/orpc/implementer.server";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";
import { rateLimitMiddleware } from "#/orpc/middleware/rate-limit/rate-limit.middleware";
import { m } from "#/paraglide/messages";

/*===== Errors =====*/
const NO_FIELDS = { errors: [], fields: {} };

/** A message for the admin: another tab has moved the article on, so what this page shows is out of date. */
function conflictData() {
  return { errors: [m.article_draft_conflict()], fields: {} };
}

/*===== Read =====*/
export const listArticleDraftsProcedure = base.articleDraft.list
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(({ context }) => listDrafts({ db: context.db }));

export const getArticleDraftProcedure = base.articleDraft.get
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await getDraft({ db: context.db, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    return result.draft;
  });

export const previewArticleDraftProcedure = base.articleDraft.preview
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await previewDraft({ db: context.db, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    return { article: result.article, visitorsSee: result.visitorsSee };
  });

export const findArticleDraftForPageProcedure = base.articleDraft.findForPage
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(({ context, input }) => findDraftForPage({ db: context.db, pageId: input.pageId }));

/*===== Create =====*/
export const createArticleDraftProcedure = base.articleDraft.create
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(({ context }) => createDraft({ db: context.db, userId: context.user.id }));

/*===== Save =====*/
export const saveArticleDraftProcedure = base.articleDraft.save
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await saveDraft({ db: context.db, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "conflict") throw errors.CONFLICT({ data: conflictData() });
    return { version: result.version, state: result.state, updatedAt: result.updatedAt };
  });

/*===== Publish =====*/
export const publishArticleDraftProcedure = base.articleDraft.publish
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await publishDraft({ db: context.db, userId: context.user.id, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "conflict") throw errors.CONFLICT({ data: conflictData() });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
    return { ...result.draft, heroSlideDropped: result.heroSlideDropped };
  });

/*===== Schedule =====*/
export const scheduleArticleDraftProcedure = base.articleDraft.schedule
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await scheduleDraft({ db: context.db, userId: context.user.id, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "conflict") throw errors.CONFLICT({ data: conflictData() });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
    if (result.kind === "past") {
      throw errors.INVALID_INPUT({ data: { errors: [m.article_schedule_past()], fields: {} } });
    }
    return result.draft;
  });

export const cancelArticleDraftScheduleProcedure = base.articleDraft.cancelSchedule
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await cancelSchedule({ db: context.db, userId: context.user.id, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "conflict") throw errors.CONFLICT({ data: conflictData() });
    return result.draft;
  });

/*===== Unpublish =====*/
export const unpublishArticleDraftProcedure = base.articleDraft.unpublish
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await unpublishDraft({ db: context.db, userId: context.user.id, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "conflict") throw errors.CONFLICT({ data: conflictData() });
    return result.draft;
  });

/*===== Discard =====*/
export const discardArticleDraftProcedure = base.articleDraft.discard
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await discardChanges({ db: context.db, userId: context.user.id, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "conflict") throw errors.CONFLICT({ data: conflictData() });
    return result.draft;
  });

/*===== Delete =====*/
export const deleteArticleDraftProcedure = base.articleDraft.delete
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await deleteDraft({ db: context.db, userId: context.user.id, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "conflict") throw errors.CONFLICT({ data: conflictData() });
  });

/*===== Uploads =====*/
// A photo set from an event can be dozens of photos, sent one after another, by an admin. Each is still real work for
// sharp, so this stays well under the API's limit.
export const PHOTO_RATE_LIMIT = { name: "article-photo-upload", limit: 60, windowMs: 60_000 };

export const uploadArticlePhotoProcedure = base.articleDraft.uploadPhoto
  .use(rateLimitMiddleware(PHOTO_RATE_LIMIT))
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await uploadDraftPhoto({
      db: context.db,
      // Better-Auth types additional fields as optional, but the column is NOT NULL with a default.
      user: { id: context.user.id, role: context.user.role as UserRole },
      ...input,
    });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [result.message], fields: {} } });
    return result.photo;
  });

export const uploadArticleFileProcedure = base.articleDraft.uploadFile
  .use(rateLimitMiddleware(FILE_UPLOAD_RATE_LIMIT))
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await uploadDraftFile({ db: context.db, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [result.message], fields: {} } });
    return result.file;
  });
