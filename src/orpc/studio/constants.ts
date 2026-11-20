/*===== Box States =====*/
// What the studio shows about a request's box. Browser-safe.

/**
 * - `making`: the supervisor is making it (25–35 s).
 * - `failed`: making it failed (`BOX_FAILURES` says why); trying again makes a new one.
 * - `starting`, `running`, `stopped`: the box's own state, read from the supervisor. A box stops itself once the
 *   agent is idle and nobody watches it.
 * - `gone`: the box was deleted, as a stopped box is a day later. The request keeps its history and is read only.
 * - `unknown`: the supervisor didn't answer, so its state can't be told.
 */
export const BOX_STATES = ["making", "failed", "starting", "running", "stopped", "gone", "unknown"] as const;

export type BoxState = (typeof BOX_STATES)[number];

/**
 * Why making a box failed: `busy`, as many boxes run as the supervisor allows; `unreachable`, it didn't answer;
 * `failed`, anything else (in the supervisor's log).
 */
export const BOX_FAILURES = ["busy", "unreachable", "failed"] as const;

export type BoxFailure = (typeof BOX_FAILURES)[number];

/**
 * How long a box may take to make before the request counts it as failed: the job's run was lost (the app stopped
 * mid-way) and nothing will record its end. Making one takes 25–35 s; the supervisor's call gives up after 3 minutes.
 */
export const MAKE_GIVE_UP_MS = 5 * 60_000;

/*===== Request Kinds =====*/

/**
 * What a request is for, chosen before the chat (docs/future-plan/cms/studio-rework.md → 4): `change` a page, make a
 * `copy` of one at a new address, or something else (`free`).
 */
export const REQUEST_KINDS = ["change", "copy", "free"] as const;

export type RequestKind = (typeof REQUEST_KINDS)[number];

/*===== Titles =====*/

/** A request's title at most: the first message's start names it, and the admin can rename it. */
export const TITLE_MAX_LENGTH = 60;
