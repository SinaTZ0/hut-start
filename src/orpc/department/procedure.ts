import { FILE_UPLOAD_RATE_LIMIT } from "#/lib/stored-file";
import {
  addDepartmentDocument,
  addDepartmentLab,
  addDepartmentLabFile,
  getDepartment,
  listDepartments,
  removeDepartmentDocument,
  removeDepartmentLab,
  removeDepartmentLabFile,
  removeDepartmentTrack,
} from "#/orpc/department/service";
import { rateLimitMiddleware } from "#/orpc/middleware/rate-limit/rate-limit.middleware";
import { base } from "#/orpc/implementer.server";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";
import { getLocale } from "#/paraglide/runtime";

/*===== Get =====*/
// Public: a department's page is for every visitor.
export const getDepartmentProcedure = base.department.get
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await getDepartment({ db: context.db, slug: input.slug });

    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: { errors: [], fields: {} } });

    return result.department;
  });

/*===== List =====*/
export const listDepartmentsProcedure = base.department.list
  .use(provideDbMiddleware)
  .handler(({ context }) => listDepartments({ db: context.db }));

/*===== Add Lab =====*/
export const addDepartmentLabProcedure = base.department.addLab
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await addDepartmentLab({ db: context.db, userId: context.user.id, locale: getLocale(), ...input });

    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: { errors: [], fields: {} } });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [result.message], fields: {} } });
  });

/*===== Remove Lab =====*/
export const removeDepartmentLabProcedure = base.department.removeLab
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await removeDepartmentLab({ db: context.db, userId: context.user.id, id: input.id });

    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: { errors: [], fields: {} } });
  });

/*===== Files =====*/
export const addDepartmentDocumentProcedure = base.department.addDocument
  .use(rateLimitMiddleware(FILE_UPLOAD_RATE_LIMIT))
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await addDepartmentDocument({
      db: context.db,
      userId: context.user.id,
      locale: getLocale(),
      ...input,
    });

    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: { errors: [], fields: {} } });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [result.message], fields: {} } });
  });

export const addDepartmentLabFileProcedure = base.department.addLabFile
  .use(rateLimitMiddleware(FILE_UPLOAD_RATE_LIMIT))
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await addDepartmentLabFile({
      db: context.db,
      userId: context.user.id,
      locale: getLocale(),
      ...input,
    });

    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: { errors: [], fields: {} } });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [result.message], fields: {} } });
  });

export const removeDepartmentDocumentProcedure = base.department.removeDocument
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await removeDepartmentDocument({ db: context.db, userId: context.user.id, id: input.id });

    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: { errors: [], fields: {} } });
  });

export const removeDepartmentLabFileProcedure = base.department.removeLabFile
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await removeDepartmentLabFile({ db: context.db, userId: context.user.id, id: input.id });

    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: { errors: [], fields: {} } });
  });

/*===== Remove Track =====*/
export const removeDepartmentTrackProcedure = base.department.removeTrack
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await removeDepartmentTrack({ db: context.db, userId: context.user.id, id: input.id });

    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: { errors: [], fields: {} } });
  });
