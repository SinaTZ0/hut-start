import { base } from "#/orpc/implementer.server";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";
import { createRequest, listRequests, removeRequest, startRequest, stopRequest } from "#/orpc/studio/service.server";
import { m } from "#/paraglide/messages";

/*===== Errors =====*/
const NO_FIELDS = { errors: [], fields: {} };

const admin = () => requireRoleMiddleware("admin");

type Refusal = "unconfigured" | "unreachable" | "busy" | "failed" | "wrong-state";

/** The contract error for what the supervisor or the box's state refused, with a line for the admin. */
function refusalError({
  failure,
  errors,
}: {
  failure: Refusal;
  errors: {
    CONFLICT: (options: { data: { errors: string[]; fields: Record<string, string> } }) => Error;
    SERVICE_UNAVAILABLE: (options: { data: { errors: string[]; fields: Record<string, string> } }) => Error;
  };
}): Error {
  switch (failure) {
    case "busy":
      return errors.CONFLICT({ data: { errors: [m.studio_error_busy()], fields: {} } });
    case "wrong-state":
      return errors.CONFLICT({ data: { errors: [m.studio_error_wrong_state()], fields: {} } });
    case "unconfigured":
      return errors.SERVICE_UNAVAILABLE({ data: { errors: [m.studio_error_unconfigured()], fields: {} } });
    case "unreachable":
      return errors.SERVICE_UNAVAILABLE({ data: { errors: [m.studio_error_unreachable()], fields: {} } });
    case "failed":
      return errors.SERVICE_UNAVAILABLE({ data: { errors: [m.studio_error_failed()], fields: {} } });
  }
}

/*===== Reads =====*/
export const listRequestsProcedure = base.studio.requests
  .use(admin())
  .use(provideDbMiddleware)
  .handler(({ context }) => listRequests({ db: context.db }));

/*===== Changes =====*/
export const createRequestProcedure = base.studio.create
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, errors }) => {
    const result = await createRequest({ db: context.db, userId: context.user.id });
    if (result.kind === "refused") throw refusalError({ failure: result.failure, errors });
    return { id: result.id };
  });

export const startRequestProcedure = base.studio.start
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await startRequest({ db: context.db, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "refused") throw refusalError({ failure: result.failure, errors });
  });

export const stopRequestProcedure = base.studio.stop
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await stopRequest({ db: context.db, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "refused") throw refusalError({ failure: result.failure, errors });
  });

export const removeRequestProcedure = base.studio.remove
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await removeRequest({ db: context.db, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "refused") throw refusalError({ failure: result.failure, errors });
  });
