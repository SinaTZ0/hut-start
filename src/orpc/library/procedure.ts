import { base } from "#/orpc/implementer.server";
import { getLibraryForms, getLibrarySections } from "#/orpc/library/service";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";

/*===== Forms =====*/
// Public: the university's forms and regulations are for everyone.
export const getLibraryFormsProcedure = base.library.forms
  .use(provideDbMiddleware)
  .handler(({ context }) => getLibraryForms({ db: context.db }));

/*===== Sections =====*/
// Public, like the forms page: an office's files are for everyone.
export const getLibrarySectionsProcedure = base.library.sections
  .use(provideDbMiddleware)
  .handler(({ context, input }) => getLibrarySections({ db: context.db, keys: input.keys }));
