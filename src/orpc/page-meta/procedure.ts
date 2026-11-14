import { base } from "#/orpc/implementer.server";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";
import { listPageMeta, setPageMeta } from "#/orpc/page-meta/service";

const NO_DETAILS = { errors: [], fields: {} };

/*===== List =====*/
// Public: every page's head reads it.
export const listPageMetaProcedure = base.pageMeta.list
  .use(provideDbMiddleware)
  .handler(({ context }) => listPageMeta({ db: context.db }));

/*===== Set =====*/
export const setPageMetaProcedure = base.pageMeta.set
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await setPageMeta({ db: context.db, userId: context.user.id, input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_DETAILS });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
  });
