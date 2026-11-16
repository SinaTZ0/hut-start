import { asyncIteratorObject, oc } from "@orpc/contract";
import { z } from "zod";

import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";
import { ATTACHMENT_ID_PATTERN, ATTACHMENTS } from "#/orpc/studio/attachments";
import { BOX_FAILURES, BOX_STATES, TITLE_MAX_LENGTH } from "#/orpc/studio/constants";

/*===== Schemas =====*/
// The studio: the admin's requests to the page builder's agent, each working in a box of its own
// (docs/future-plan/cms/cms-plan.md → Building the Studio Page). Nothing here carries a box's bridge secret or the
// supervisor's token: both stay on the server.

export const studioRequestSchema = z.object({
  id: z.string(),
  /** Empty until the first message. */
  title: z.string(),
  createdAt: z.date(),
  state: z.enum(BOX_STATES),
  /** Why making the box failed, with `state: "failed"`. */
  failure: z.enum(BOX_FAILURES).optional(),
  /**
   * The supervisor's id for its box, null until it's made. Not a secret (the bridge's secret is): it names the
   * agent's own session in the events, which the transcript tells from its helpers' by it.
   */
  boxId: z.string().nullable(),
  /** The leak tripwire stopped it: it takes no more messages. */
  blocked: z.boolean(),
});

export type StudioRequest = z.infer<typeof studioRequestSchema>;

export const studioOverviewSchema = z.object({
  /** Whether the supervisor's address and token are set; without them the studio is off. */
  configured: z.boolean(),
  /** Whether the supervisor answered, so the boxes' states are known. */
  reachable: z.boolean(),
  /** The newest first. */
  requests: z.array(studioRequestSchema),
});

export type StudioOverview = z.infer<typeof studioOverviewSchema>;

/**
 * One event of a request's chat, as its box's bridge logged it, or one the app added (`chat.blocked`, `box.stopped`,
 * `history.end`).
 *
 * - `source: "dsh"`: the agent runtime's notification; `type` is its method (`session.event`, `session.status`, …),
 *   `data` its params.
 * - `source: "bridge"`: `preview.status`, `turn.attachments`, `turn.committed`, `turn.stopped`, `bridge.error`,
 *   `bridge.notice`.
 * - `live`: not stored; it repeats the last stored `n`.
 *
 * `data` is passed through as it is; the transcript reads it loosely (`admin_studio_chatId/transcript-model.ts`).
 */
export const boxEventSchema = z.object({
  n: z.number().int().nonnegative(),
  at: z.number(),
  source: z.enum(["dsh", "bridge"]),
  type: z.string(),
  data: z.unknown(),
  live: z.literal(true).optional(),
});

export type BoxEvent = z.infer<typeof boxEventSchema>;

/*===== Errors =====*/
const accessErrors = { ...commonErrors, ...authErrors, ...roleErrors };

const notFoundErrors = {
  NOT_FOUND: { message: "No request has this id.", data: errorDataSchema },
};

// As many boxes run as the supervisor allows, or the box's state doesn't allow the action.
const conflictErrors = {
  CONFLICT: { message: "The box can't do that now.", data: errorDataSchema },
};

// The supervisor isn't set up, didn't answer or failed.
const unavailableErrors = {
  SERVICE_UNAVAILABLE: { message: "The studio's boxes can't be reached.", data: errorDataSchema },
};

const idInput = z.strictObject({ id: z.uuid() });

/**
 * A file sent with a message (`#/orpc/studio/attachments`), as a multipart body. Checked again on the server, an image
 * by its bytes.
 */
const attachmentInputSchema = z.strictObject({
  file: z.file().max(ATTACHMENTS.maxBytes),
  /** The copy of an image the model sees, scaled down by the browser when `file` is larger than the model takes. */
  scaled: z.file().max(ATTACHMENTS.modelImageMaxBytes).optional(),
});

export type AttachmentInput = z.infer<typeof attachmentInputSchema>;

/*===== Procedures =====*/
// Admin only, like every CMS tool.

/** Every request with its box's state. Read again while a box is being made, since nothing tells the page. */
export const listRequestsContract = oc.errors(accessErrors).output(studioOverviewSchema);

/** A new request; its box is made in the background (25–35 s). */
export const createRequestContract = oc
  .errors({ ...accessErrors, ...conflictErrors, ...unavailableErrors })
  .output(z.object({ id: z.string() }));

/** Starts a stopped box, or makes a new one when making it failed. */
export const startRequestContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors, ...unavailableErrors })
  .input(idInput);

export const stopRequestContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors, ...unavailableErrors })
  .input(idInput);

/** Deletes a request with its box and the box's database. */
export const removeRequestContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors, ...unavailableErrors })
  .input(idInput);

/** Names a request; an empty title is refused. */
export const renameRequestContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(z.strictObject({ id: z.uuid(), title: z.string().trim().min(1).max(TITLE_MAX_LENGTH) }));

/*------ The Chat ------*/

/**
 * Sends a message to the request's agent, starting its stopped box first. One turn at a time: a message while one
 * runs is refused (`CONFLICT`), as is one to a blocked request or one whose box is gone. A file that can't be sent is
 * refused as `INVALID_INPUT`, naming it.
 */
export const sendMessageContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors, ...unavailableErrors })
  .input(
    z
      .strictObject({
        id: z.uuid(),
        text: z.string().trim().max(20_000),
        files: z.array(attachmentInputSchema).max(ATTACHMENTS.maxFiles).default([]),
      })
      .refine((input) => input.text !== "" || input.files.length > 0, { path: ["text"] }),
  );

/** Stops the turn in progress. The next message carries on the same conversation. */
export const stopTurnContract = oc.errors({ ...accessErrors, ...notFoundErrors, ...unavailableErrors }).input(idInput);

/** The app's copy of a file sent with one of the request's messages. */
export const attachmentContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(z.strictObject({ id: z.uuid(), attachmentId: z.string().regex(ATTACHMENT_ID_PATTERN) }))
  .output(z.file());

/**
 * Server-sent events: the request's stored events after `after`, a `history.end`, then the live ones. While one is
 * open the app reads the box's events, which keeps the box from stopping as idle.
 */
export const watchChatContract = oc
  .errors({ ...accessErrors, ...notFoundErrors })
  .input(z.strictObject({ id: z.uuid(), after: z.number().int().nonnegative().default(0) }))
  .output(asyncIteratorObject(boxEventSchema));

export const studioContract = {
  requests: listRequestsContract,
  create: createRequestContract,
  start: startRequestContract,
  stop: stopRequestContract,
  remove: removeRequestContract,
  rename: renameRequestContract,
  send: sendMessageContract,
  stopTurn: stopTurnContract,
  attachment: attachmentContract,
  watch: watchChatContract,
};
