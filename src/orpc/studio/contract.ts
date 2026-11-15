import { oc } from "@orpc/contract";
import { z } from "zod";

import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";
import { BOX_FAILURES, BOX_STATES } from "#/orpc/studio/constants";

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

export const studioContract = {
  requests: listRequestsContract,
  create: createRequestContract,
  start: startRequestContract,
  stop: stopRequestContract,
  remove: removeRequestContract,
};
