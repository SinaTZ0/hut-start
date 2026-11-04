import {
  createDraft,
  deleteDraft,
  discardChanges,
  getDraft,
  listDrafts,
  publishDraft,
  saveDraft,
  unpublishDraft,
} from "#/orpc/article-draft/service";
import { base } from "#/orpc/implementer.server";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";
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
