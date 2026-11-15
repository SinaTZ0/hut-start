import { createUnit, getPhonebook, getUnit, listUnits, moveUnit, removeUnit, saveUnit } from "#/orpc/directory/service";
import { base } from "#/orpc/implementer.server";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";

/*===== Errors =====*/
const NO_FIELDS = { errors: [], fields: {} };

const admin = () => requireRoleMiddleware("admin");

/*===== Phone Book =====*/
// Public: the old site published it on its front page.
export const getPhonebookProcedure = base.directory.phonebook
  .use(provideDbMiddleware)
  .handler(({ context }) => getPhonebook({ db: context.db }));

/*===== Admin: Read =====*/
export const listDirectoryUnitsProcedure = base.directory.units
  .use(admin())
  .use(provideDbMiddleware)
  .handler(({ context }) => listUnits({ db: context.db }));

export const getDirectoryUnitProcedure = base.directory.unit
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await getUnit({ db: context.db, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    return result.unit;
  });

/*===== Admin: Changes =====*/
export const createDirectoryUnitProcedure = base.directory.createUnit
  .use(admin())
  .use(provideDbMiddleware)
  .handler(({ context, input }) => createUnit({ db: context.db, userId: context.user.id, ...input }));

export const saveDirectoryUnitProcedure = base.directory.saveUnit
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await saveUnit({ db: context.db, userId: context.user.id, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "changed") throw errors.CONFLICT({ data: NO_FIELDS });
    return result.unit;
  });

export const moveDirectoryUnitProcedure = base.directory.moveUnit
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await moveUnit({ db: context.db, userId: context.user.id, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
  });

export const removeDirectoryUnitProcedure = base.directory.removeUnit
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await removeUnit({ db: context.db, userId: context.user.id, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
  });
