import { FILE_UPLOAD_RATE_LIMIT } from "#/lib/stored-file";
import { base } from "#/orpc/implementer.server";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";
import { rateLimitMiddleware } from "#/orpc/middleware/rate-limit/rate-limit.middleware";
import {
  addPageRow,
  getPage,
  listPageDates,
  listPages,
  type PageEditResult,
  putPageFile,
  removePageItem,
  setPageValue,
} from "#/orpc/page/service";
import { getLocale } from "#/paraglide/runtime";

const NO_DETAILS = { errors: [], fields: {} };

/** Turns a refused edit into its error. The locale is the one `localize` reads, so an edit changes what the admin sees. */
function failure(
  result: PageEditResult,
  errors: {
    NOT_FOUND: (options: { data: typeof NO_DETAILS }) => Error;
    INVALID_INPUT: (options: { data: { errors: string[]; fields: Record<string, string> } }) => Error;
  },
): Error | undefined {
  if (result.kind === "not-found") return errors.NOT_FOUND({ data: NO_DETAILS });
  if (result.kind === "invalid") return errors.INVALID_INPUT({ data: { errors: [result.message], fields: {} } });
  return undefined;
}

/*===== Get =====*/
// Public: a page is for every visitor.
export const getPageProcedure = base.page.get.use(provideDbMiddleware).handler(async ({ context, input, errors }) => {
  const page = await getPage({ db: context.db, id: input.id });
  if (!page) throw errors.NOT_FOUND({ data: NO_DETAILS });
  return page;
});

export const listPagesProcedure = base.page.list
  .use(provideDbMiddleware)
  .handler(({ context, input }) => listPages({ db: context.db, group: input.group }));

export const listPageDatesProcedure = base.page.dates
  .use(provideDbMiddleware)
  .handler(({ context }) => listPageDates({ db: context.db }));

/*===== Edit =====*/
export const setPageValueProcedure = base.page.set
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await setPageValue({ db: context.db, userId: context.user.id, locale: getLocale(), ...input });
    const error = failure(result, errors);
    if (error) throw error;
  });

// Limited as uploads are, since a row can come with its file.
export const addPageRowProcedure = base.page.add
  .use(rateLimitMiddleware(FILE_UPLOAD_RATE_LIMIT))
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await addPageRow({ db: context.db, userId: context.user.id, locale: getLocale(), ...input });
    const error = failure(result, errors);
    if (error) throw error;
    return { id: result.id ?? "" };
  });

export const removePageItemProcedure = base.page.remove
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await removePageItem({ db: context.db, userId: context.user.id, ...input });
    const error = failure(result, errors);
    if (error) throw error;
  });

export const putPageFileProcedure = base.page.file
  .use(rateLimitMiddleware(FILE_UPLOAD_RATE_LIMIT))
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await putPageFile({ db: context.db, userId: context.user.id, locale: getLocale(), ...input });
    const error = failure(result, errors);
    if (error) throw error;
  });
