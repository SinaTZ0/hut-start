import { editField } from "#/orpc/edit/service";
import { base } from "#/orpc/implementer.server";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";
import { getLocale } from "#/paraglide/runtime";

/*===== Edit Field =====*/
// The locale is the one `localize` reads for this request, so an edit changes the language the admin is looking at.
export const editFieldProcedure = base.edit.field
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await editField({ db: context.db, userId: context.user.id, locale: getLocale(), ...input });

    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: { errors: [], fields: {} } });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [result.message], fields: {} } });
  });
