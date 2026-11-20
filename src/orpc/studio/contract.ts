import { asyncIteratorObject, oc } from "@orpc/contract";
import { z } from "zod";

import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";
import { ATTACHMENT_ID_PATTERN, ATTACHMENTS } from "#/orpc/studio/attachments";
import { BOX_FAILURES, BOX_STATES, REQUEST_KINDS, TITLE_MAX_LENGTH } from "#/orpc/studio/constants";
import { NEW_PAGE_LIMITS, NEW_PAGE_PATH_PATTERN } from "#/lib/new-page/target";
import { m } from "#/paraglide/messages";

/*===== Schemas =====*/
// The studio: the admin's requests to the page builder's agent, each working in a box of its own
// (docs/future-plan/cms/cms-plan.md → Rules). Nothing here carries a box's bridge secret or the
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
  /**
   * The box's dev server as the admin's browser reaches it, framed sandboxed by the studio page; null while the box
   * isn't there or the supervisor didn't answer.
   */
  previewUrl: z.string().nullable(),
  /** When the admin submitted it; from then on it's read only. */
  submittedAt: z.date().nullable(),
  /** Its code is being checked and pushed (minutes). */
  sending: z.boolean(),
  /** Where its code went: one commit on `main`, or a PR waiting for our review; `url` empty off GitHub. */
  code: z.object({ route: z.enum(["commit", "pr"]), url: z.string() }).nullable(),
  /** The pages it changed wait for its code to go live, to be written then. */
  pagesWaiting: z.boolean(),
  /** What it's for, chosen before the chat; null until chosen, while the studio shows the choice. */
  kind: z.enum(REQUEST_KINDS).nullable(),
  /** The path of the page it changes or copies, where its preview starts; null for something else. */
  pagePath: z.string().nullable(),
  /** A copy's new page: its address and its names. */
  newPage: z.object({ path: z.string(), name: z.object({ fa: z.string(), en: z.string() }) }).nullable(),
  /**
   * The admin agreed to the agent's plan (docs/future-plan/cms/studio-rework.md → 6). Until then a request for
   * something else only plans; a plan with a new page made it a copy.
   */
  planAgreed: z.boolean(),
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
 *   `bridge.notice`, `version.saved` (`{ version, sha, kind }`), `version.restored` (`{ to, version }`).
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
  /**
   * A part of the preview the admin selected: shown to the model with the message, not saved in the request's code
   * the way an attached file is (the page can't use it).
   */
  screenshot: z.boolean().optional(),
});

export type AttachmentInput = z.infer<typeof attachmentInputSchema>;

/*------ look --person ------*/
// The agent's `look --person` asks for the page as the admin's browser draws it (the box's `skills/look`); the studio
// page draws it and sends it back through `lookResult`.

/** A `look.request` event's id: the bridge's, matched when the answer comes back. */
export const LOOK_ID_PATTERN = /^[a-f0-9]{12}$/;

/**
 * Limits on one answer: six slices of the page or three of one element, with room to spare; all of them under the
 * site's body limit (22 MB in `deploy/Caddyfile`). The page leaves out the slices past it, and says so.
 */
export const LOOK_LIMITS = { maxShots: 9, maxShotBytes: 8_000_000, maxBytes: 20_000_000 };

const textList = z.array(z.string().max(600)).max(50);

/** What the admin's browser saw while drawing the page (the box's `skills/look/page-client.mjs`). */
const lookReportSchema = z.strictObject({
  title: z.string().max(300),
  width: z.number().nonnegative(),
  height: z.number().nonnegative(),
  userAgent: z.string().max(500),
  brokenImages: textList,
  failedLoads: textList,
  consoleErrors: textList,
  notes: textList,
});

export type LookReport = z.infer<typeof lookReportSchema>;

/** The page as the admin's browser drew it, or why it couldn't. */
const lookResultSchema = z.union([
  z.strictObject({
    shots: z
      .array(
        z.strictObject({
          label: z.string().max(200),
          file: z.file().max(LOOK_LIMITS.maxShotBytes).mime("image/png"),
        }),
      )
      .max(LOOK_LIMITS.maxShots),
    report: lookReportSchema,
  }),
  z.strictObject({ error: z.string().max(500) }),
]);

export type LookResult = z.infer<typeof lookResultSchema>;

/*===== Procedures =====*/
// Admin only, like every CMS tool.

/** Every request with its box's state. Read again while a box is being made, since nothing tells the page. */
export const listRequestsContract = oc.errors(accessErrors).output(studioOverviewSchema);

/** A new request, or the newest one with no message yet; its box is made in the background (25–35 s). */
export const createRequestContract = oc
  .errors({ ...accessErrors, ...conflictErrors, ...unavailableErrors })
  /**
   * `pageId`: a registry page the request changes (the button beside Edit), a stored page's content only; with none, or
   * any other id, the request has no choice yet and the studio asks what it's for.
   */
  .input(z.object({ pageId: z.string().max(100).optional() }).optional())
  .output(z.object({ id: z.string() }));

/** A copy's new page's name in one language: typed, never suggested. */
const newPageNameSchema = z
  .string()
  .trim()
  .min(1, { error: () => m.studio_new_error_required() })
  .max(NEW_PAGE_LIMITS.name);

/**
 * What a new request is for, chosen before its first message (docs/future-plan/cms/studio-rework.md → 4): change a
 * registry page, copy one to a new address with the names typed, or something else. Refused (`CONFLICT`) once it's
 * chosen or written in; a copy's address that a page or another request has is refused as `INVALID_INPUT` on `path`.
 */
export const chooseRequestContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors, ...unavailableErrors })
  .input(
    z.discriminatedUnion("kind", [
      z.strictObject({ id: z.uuid(), kind: z.literal("change"), pageId: z.string().max(100) }),
      z.strictObject({
        id: z.uuid(),
        kind: z.literal("copy"),
        pageId: z.string().max(100),
        path: z
          .string()
          .trim()
          .max(NEW_PAGE_LIMITS.path)
          .regex(NEW_PAGE_PATH_PATTERN, { error: () => m.studio_new_error_path() }),
        name: z.strictObject({ fa: newPageNameSchema, en: newPageNameSchema }),
      }),
      z.strictObject({ id: z.uuid(), kind: z.literal("free") }),
    ]),
  );

/**
 * The admin agrees to the agent's plan for something else: the newest one in the request's stored events. A plan with
 * a new page makes the request a copy of that page there, checked as Copy is (`INVALID_INPUT` with why); then the
 * agreement is sent to the agent as the admin's message.
 */
export const agreePlanContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors, ...unavailableErrors })
  .input(idInput);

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

/**
 * Puts the request back as one of its versions left it, code and page text together (`bridge.mjs` → Versions). The
 * restore is itself a new version. Refused while a turn runs.
 */
export const restoreVersionContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors, ...unavailableErrors })
  .input(z.strictObject({ id: z.uuid(), version: z.number().int().nonnegative() }));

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

/**
 * The answer to a live `look.request` event: the page drawn in this browser for the agent's `look --person`, passed on
 * to the box. One the box no longer waits for (another tab answered first, or it gave up) is dropped.
 */
export const lookResultContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...unavailableErrors })
  .input(z.strictObject({ id: z.uuid(), lookId: z.string().regex(LOOK_ID_PATTERN), result: lookResultSchema }));

/*------ Submit ------*/
// cms-plan.md → How a Submitted Change Goes Live: a request that changed only page documents writes them at once; one
// that changed code sends the code (one commit or a PR), and its documents wait for that code to go live.

/** For a page changed on the site since the request started: whose version the site keeps. */
export const SUBMIT_CHOICES = ["request", "site"] as const;
export type SubmitChoice = (typeof SUBMIT_CHOICES)[number];

const submitPageSchema = z.object({
  pageId: z.string(),
  /** What the site calls it, in the request's language. */
  name: z.string(),
  path: z.string(),
  /** Changed on the site after the request started: the admin chooses whose version stays. */
  changedOnSite: z.boolean(),
  siteUpdatedAt: z.date().nullable(),
});

const codeChangeSchema = z.object({
  kind: z.literal("code"),
  /** The files the agent changed, the admin's attachments left out. */
  files: z.array(z.string()),
  /** The gate's outcome: it would wait for our review as a PR, rather than go live as one commit after its checks. */
  pr: z.boolean(),
  /** It changes code other pages use too (components, styles, the registry, the menu). */
  sharedCode: z.boolean(),
  /**
   * New pages' addresses the request wasn't for: a request is held to its page (docs/future-plan/cms/studio-rework.md
   * → 6), so any of these makes it a PR.
   */
  otherRoutes: z.array(z.string()),
  /** The pages whose documents it changed: they wait for the code and are written once it's live. */
  pages: z.array(submitPageSchema),
});

export const submitReviewSchema = z.discriminatedUnion("kind", [
  /** `pages` empty: nothing on the site's pages changed. */
  z.object({ kind: z.literal("ready"), pages: z.array(submitPageSchema) }),
  codeChangeSchema,
]);

export type SubmitReview = z.infer<typeof submitReviewSchema>;

/**
 * What a submit would do: write the pages the request changed (`ready`), or send its code (`code`). For a request whose
 * code was sent, `ready` lists the pages waiting for it.
 */
export const reviewSubmitContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors, ...unavailableErrors })
  .input(idInput)
  .output(submitReviewSchema);

/**
 * Writes the request's changed pages to the site, all or none, and makes it read only; or, for a request that changed
 * code, sends the code (minutes: the checks build the site) and keeps its pages waiting; or writes the pages waiting
 * for code that went live. `choices` answers each page changed on the site meanwhile; a page that changed after the
 * review comes back as `conflict`, to review again.
 */
export const submitRequestContract = oc
  .errors({ ...accessErrors, ...notFoundErrors, ...conflictErrors, ...unavailableErrors })
  .input(
    z.strictObject({
      id: z.uuid(),
      choices: z.record(z.string().max(100), z.enum(SUBMIT_CHOICES)).default({}),
    }),
  )
  .output(
    z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("success"), written: z.array(z.string()) }),
      /** The code went one of the gate's two ways; `waiting` pages wait for it. */
      z.object({ kind: z.literal("sent"), route: z.enum(["commit", "pr"]), url: z.string(), waiting: z.number() }),
      z.object({ kind: z.literal("conflict") }),
      /** A waiting page's document needs code the site doesn't run yet; nothing was written. */
      z.object({ kind: z.literal("not-live"), name: z.string() }),
      /** The page's schema refused the request's document for `name`; nothing was written. */
      z.object({ kind: z.literal("invalid"), name: z.string(), message: z.string() }),
    ]),
  );

export const studioContract = {
  requests: listRequestsContract,
  create: createRequestContract,
  choose: chooseRequestContract,
  agreePlan: agreePlanContract,
  start: startRequestContract,
  stop: stopRequestContract,
  remove: removeRequestContract,
  rename: renameRequestContract,
  send: sendMessageContract,
  stopTurn: stopTurnContract,
  restore: restoreVersionContract,
  attachment: attachmentContract,
  watch: watchChatContract,
  lookResult: lookResultContract,
  review: reviewSubmitContract,
  submit: submitRequestContract,
};
