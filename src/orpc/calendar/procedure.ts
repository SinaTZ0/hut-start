import {
  createSemester,
  getCurrentSemester,
  getSemester,
  listSemesters,
  makeCurrent,
  removeSemester,
  saveSemester,
} from "#/orpc/calendar/service";
import { base } from "#/orpc/implementer.server";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";
import { m } from "#/paraglide/messages";

/*===== Errors =====*/
const NO_FIELDS = { errors: [], fields: {} };

const admin = () => requireRoleMiddleware("admin");

/*===== Current Semester =====*/
// Public: the calendar, the home page and the education page show it.
export const getCurrentSemesterProcedure = base.calendar.current
  .use(provideDbMiddleware)
  .handler(({ context }) => getCurrentSemester({ db: context.db }));

/*===== Admin: Read =====*/
export const listSemestersProcedure = base.calendar.semesters
  .use(admin())
  .use(provideDbMiddleware)
  .handler(({ context }) => listSemesters({ db: context.db }));

export const getSemesterProcedure = base.calendar.semester
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await getSemester({ db: context.db, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    return result.semester;
  });

/*===== Admin: Changes =====*/
export const createSemesterProcedure = base.calendar.createSemester
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await createSemester({ db: context.db, userId: context.user.id, ...input });
    if (result.kind === "not-found") {
      throw errors.NOT_FOUND({ data: { errors: [m.calendar_admin_error_no_current()], fields: {} } });
    }
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
    return { id: result.id };
  });

export const saveSemesterProcedure = base.calendar.saveSemester
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await saveSemester({ db: context.db, userId: context.user.id, input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "changed") throw errors.CONFLICT({ data: NO_FIELDS });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
    return result.semester;
  });

export const makeSemesterCurrentProcedure = base.calendar.makeCurrent
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await makeCurrent({ db: context.db, userId: context.user.id, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
  });

export const removeSemesterProcedure = base.calendar.removeSemester
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await removeSemester({ db: context.db, userId: context.user.id, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "current") {
      throw errors.CONFLICT({ data: { errors: [m.calendar_admin_error_remove_current()], fields: {} } });
    }
  });
