import { base } from "#/orpc/implementer.server";
import { ATTACHMENTS } from "#/orpc/studio/attachments";
import { requireRoleMiddleware } from "#/orpc/middleware/auth/auth.middleware";
import { provideDbMiddleware } from "#/orpc/middleware/db/db.middleware";
import {
  type AttachmentProblem,
  type ChatRefusal,
  readAttachment,
  restoreChatVersion,
  sendMessage,
  sendLookResult,
  stopChatTurn,
  streamChatEvents,
} from "#/orpc/studio/chat.server";
import {
  agreePlan,
  chooseRequest,
  createRequest,
  listRequests,
  removeRequest,
  renameRequest,
  startRequest,
  stopRequest,
} from "#/orpc/studio/service.server";
import { reviewSubmit, submitRequest, type SubmitRefusal } from "#/orpc/studio/submit.server";
import { m } from "#/paraglide/messages";

/*===== Errors =====*/
const NO_FIELDS = { errors: [], fields: {} };

const admin = () => requireRoleMiddleware("admin");

type Refusal = ChatRefusal | SubmitRefusal;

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
    case "turn-running":
      return errors.CONFLICT({ data: { errors: [m.studio_error_turn_running()], fields: {} } });
    case "blocked":
      return errors.CONFLICT({ data: { errors: [m.studio_error_blocked()], fields: {} } });
    case "submitted":
      return errors.CONFLICT({ data: { errors: [m.studio_error_submitted()], fields: {} } });
    case "starting":
      return errors.CONFLICT({ data: { errors: [m.studio_error_starting()], fields: {} } });
    case "undated":
      return errors.CONFLICT({ data: { errors: [m.studio_error_undated()], fields: {} } });
    case "sending":
      return errors.CONFLICT({ data: { errors: [m.studio_error_sending()], fields: {} } });
    case "unpushable":
      return errors.SERVICE_UNAVAILABLE({ data: { errors: [m.studio_error_unpushable()], fields: {} } });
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
  .handler(async ({ context, input, errors }) => {
    const result = await createRequest({ db: context.db, userId: context.user.id, pageId: input?.pageId });
    if (result.kind === "refused") throw refusalError({ failure: result.failure, errors });
    return { id: result.id };
  });

export const chooseRequestProcedure = base.studio.choose
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const { id, ...choice } = input;
    const result = await chooseRequest({ db: context.db, id, choice });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [], fields: result.fields } });
    if (result.kind === "refused") throw refusalError({ failure: result.failure, errors });
  });

export const agreePlanProcedure = base.studio.agreePlan
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await agreePlan({ db: context.db, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "invalid") throw errors.INVALID_INPUT({ data: { errors: [result.message], fields: {} } });
    if (result.kind === "refused") throw refusalError({ failure: result.failure, errors });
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

export const renameRequestProcedure = base.studio.rename
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await renameRequest({ db: context.db, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
  });

/*===== The Chat =====*/

const ATTACHMENT_PROBLEMS: Record<AttachmentProblem, (inputs: { name: string }) => string> = {
  type: m.studio_attachment_type,
  "not-image": m.studio_attachment_not_image,
  "too-large": m.studio_attachment_too_large,
  "message-too-large": () => m.studio_attachment_message_too_large({ max: ATTACHMENTS.maxMessageBytes / 1_000_000 }),
};

export const sendMessageProcedure = base.studio.send
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await sendMessage({ db: context.db, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "refused") throw refusalError({ failure: result.failure, errors });
    if (result.kind === "invalid") {
      const message = ATTACHMENT_PROBLEMS[result.problem]({ name: result.name });
      throw errors.INVALID_INPUT({ data: { errors: [message], fields: {} } });
    }
  });

export const stopTurnProcedure = base.studio.stopTurn
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await stopChatTurn({ db: context.db, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "refused") {
      throw errors.SERVICE_UNAVAILABLE({ data: { errors: [m.studio_error_unreachable()], fields: {} } });
    }
  });

export const restoreVersionProcedure = base.studio.restore
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await restoreChatVersion({ db: context.db, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "refused") throw refusalError({ failure: result.failure, errors });
  });

export const lookResultProcedure = base.studio.lookResult
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await sendLookResult({ db: context.db, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "refused") {
      throw errors.SERVICE_UNAVAILABLE({ data: { errors: [m.studio_error_unreachable()], fields: {} } });
    }
  });

export const attachmentProcedure = base.studio.attachment
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const file = await readAttachment({ db: context.db, ...input });
    if (!file) throw errors.NOT_FOUND({ data: NO_FIELDS });
    return file;
  });

export const watchChatProcedure = base.studio.watch
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async function* ({ context, input, signal, errors }) {
    // Aborted when the page closes the stream; a call without a signal (from the server) ends when its own does.
    const controller = new AbortController();
    signal?.addEventListener("abort", () => controller.abort(), { once: true });
    try {
      const events = await streamChatEvents({ db: context.db, ...input, signal: controller.signal });
      if (events === null) throw errors.NOT_FOUND({ data: NO_FIELDS });
      yield* events;
    } finally {
      controller.abort();
    }
  });

/*===== Submit =====*/

export const reviewSubmitProcedure = base.studio.review
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await reviewSubmit({ db: context.db, id: input.id });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "refused") throw refusalError({ failure: result.failure, errors });
    return result;
  });

export const submitRequestProcedure = base.studio.submit
  .use(admin())
  .use(provideDbMiddleware)
  .handler(async ({ context, input, errors }) => {
    const result = await submitRequest({ db: context.db, userId: context.user.id, ...input });
    if (result.kind === "not-found") throw errors.NOT_FOUND({ data: NO_FIELDS });
    if (result.kind === "refused") throw refusalError({ failure: result.failure, errors });
    return result;
  });
