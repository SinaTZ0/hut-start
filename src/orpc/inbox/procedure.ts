import { base } from "#/orpc/implementer.server";
import {
  answerInboxMessage,
  closeInboxMessage,
  getInboxMessage,
  inboxCounts,
  listInbox,
  trackInboxMessage,
} from "#/orpc/inbox/service";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";
import { rateLimitMiddleware } from "#/orpc/middleware/rate-limit/rate-limit.middleware";

/*===== Errors =====*/
const NO_FIELDS = { errors: [], fields: {} };

const admin = () => requireRoleMiddleware("admin");

/*===== Admin: Read =====*/
export const inboxCountsProcedure = base.inbox.counts
  .use(admin())
  .use(provideDbMiddleware)
  .handler(({ context }) => inboxCounts({ db: context.db }));

export const listInboxProcedure = base.inbox.list
  .use(admin())
  .use(provideDbMiddleware)
  .handler(({ context, input }) => listInbox({ db: context.db, ...input }));

export const getInboxMessageProcedure = base.inbox.get
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await getInboxMessage({ db: context.db, code: input.code });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    return result.message;
  });

/*===== Admin: Answer or Close =====*/
export const answerInboxMessageProcedure = base.inbox.answer
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await answerInboxMessage({ db: context.db, code: input.code, answer: input.answer });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "already-handled") throw errors.CONFLICT({ data: NO_FIELDS });
    return result.message;
  });

export const closeInboxMessageProcedure = base.inbox.close
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await closeInboxMessage({ db: context.db, code: input.code });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "already-handled") throw errors.CONFLICT({ data: NO_FIELDS });
    return result.message;
  });

/*===== Public: Track =====*/
// Anyone may ask, so its own limit: enough for a visitor who mistypes a few times, far too few to guess a code's 40
// random bits (docs/future-plan/small-cms-tools.md, rule 2).
const TRACK_RATE_LIMIT = { name: "inbox-track", limit: 20, windowMs: 10 * 60_000 };

export const trackInboxMessageProcedure = base.inbox.track
  .use(rateLimitMiddleware(TRACK_RATE_LIMIT))
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await trackInboxMessage({ db: context.db, code: input.code });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    return result.message;
  });
