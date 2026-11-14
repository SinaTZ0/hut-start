import { addGeneralImage, listGeneralImages, removeGeneralImage } from "#/orpc/general-image/service";
import { base } from "#/orpc/implementer.server";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";

const NO_DETAILS = { errors: [], fields: {} };

/*===== List =====*/
export const listGeneralImagesProcedure = base.generalImage.list
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(({ context }) => listGeneralImages({ db: context.db }));

/*===== Add =====*/
export const addGeneralImageProcedure = base.generalImage.add
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await addGeneralImage({ db: context.db, userId: context.user.id, mediaId: input.mediaId });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [result.message], fields: {} } });
  });

/*===== Remove =====*/
export const removeGeneralImageProcedure = base.generalImage.remove
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await removeGeneralImage({ db: context.db, userId: context.user.id, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_DETAILS });
  });
