import {
  addDepartmentLab,
  editDepartmentField,
  getDepartment,
  listDepartments,
  removeDepartmentLab,
} from "#/orpc/department/service";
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

/*===== Edit Field =====*/
// The locale is the one `localize` reads for this request, so an edit changes the language the admin is looking at.
export const editDepartmentFieldProcedure = base.department.editField
  .use(requireRoleMiddleware("admin"))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await editDepartmentField({
      db: context.db,
      userId: context.user.id,
      locale: getLocale(),
      ...input,
    });

    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: { errors: [], fields: {} } });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [result.message], fields: {} } });
  });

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
