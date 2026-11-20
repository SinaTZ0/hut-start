import { z } from "zod";

import { env } from "#/env.server";
import { createLogger } from "#/lib/logger.server";
import type { ProcessedImage } from "#/orpc/media/processing.server";

const log = createLogger("studio-supervisor");

/*===== Supervisor Client =====*/
// The app's only way to the studio's boxes: the agent supervisor's API (`tools/agent-supervisor/README.md` → The API).
// The app never talks to Docker, whose socket is root on the host; the supervisor's token stays on the server.

/** A box as the supervisor reports it. Its `bridgeSecret` drives the agent: never send it to a browser. */
const boxSchema = z.object({
  id: z.string(),
  state: z.enum(["starting", "running", "stopped"]),
  createdAt: z.coerce.date(),
  stoppedAt: z.coerce.date().optional(),
  previewUrl: z.string(),
  bridgeUrl: z.string(),
  bridgeSecret: z.string(),
});

export type SupervisorBox = z.infer<typeof boxSchema>;

/**
 * Why a call to the supervisor failed.
 *
 * - `unconfigured`: `SUPERVISOR_URL` or `SUPERVISOR_TOKEN` isn't set, so the studio is off.
 * - `unreachable`: the supervisor didn't answer, or answered with something it shouldn't.
 * - `busy`: as many boxes run as it allows (`MAX_RUNNING`); one must stop first.
 * - `not-found`: no such box; it was deleted (a stopped box is, after `DELETE_AFTER_HOURS`).
 * - `unpushable`: it can't submit code: pushing isn't set up there (no remote), or the box predates submits.
 * - `failed`: it answered with an error of its own, logged there.
 */
export type SupervisorFailure = "unconfigured" | "unreachable" | "busy" | "not-found" | "unpushable" | "failed";

export class SupervisorError extends Error {
  readonly failure: SupervisorFailure;

  constructor(failure: SupervisorFailure, message: string) {
    super(message);
    this.name = "SupervisorError";
    this.failure = failure;
  }
}

/** Whether the studio is set up: both variables are needed for any call. */
export function supervisorConfigured(): boolean {
  return Boolean(env.SUPERVISOR_URL && env.SUPERVISOR_TOKEN);
}

/*------ Calls ------*/

// Making a box copies the database and starts the box: 25–35 s, so its call waits longer than the others.
const CREATE_TIMEOUT_MS = 3 * 60_000;
const CALL_TIMEOUT_MS = 30_000;

/**
 * One call to the supervisor's API, its JSON answer returned (`undefined` for an empty one).
 *
 * @throws {SupervisorError} for every failure, with the kind the caller decides on.
 */
async function call({
  method,
  path,
  body,
  timeoutMs = CALL_TIMEOUT_MS,
}: {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  body?: string;
  timeoutMs?: number;
}): Promise<unknown> {
  if (!env.SUPERVISOR_URL || !env.SUPERVISOR_TOKEN) {
    throw new SupervisorError("unconfigured", "the studio's supervisor isn't set up");
  }

  let response: Response;
  try {
    response = await fetch(new URL(path, env.SUPERVISOR_URL), {
      method,
      headers: { authorization: `Bearer ${env.SUPERVISOR_TOKEN}` },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    log.warn({ err, method, path }, "the supervisor didn't answer");
    throw new SupervisorError("unreachable", "the supervisor didn't answer");
  }

  if (response.status === 404) throw new SupervisorError("not-found", "no such box");
  if (response.status === 409) throw new SupervisorError("busy", "too many boxes are running");
  if (response.status === 422) {
    log.warn({ method, path, answer: await response.text() }, "the supervisor can't submit this request's code");
    throw new SupervisorError("unpushable", "the supervisor can't submit this request's code");
  }
  if (response.status === 401) {
    // The two tokens differ: a setup mistake, not something to try again.
    log.error({ method, path }, "the supervisor refused the app's token");
    throw new SupervisorError("unreachable", "the supervisor refused the app's token");
  }
  if (!response.ok) {
    log.error({ method, path, status: response.status, body: await response.text() }, "the supervisor failed");
    throw new SupervisorError("failed", `the supervisor answered ${response.status}`);
  }
  return response.status === 204 ? undefined : response.json();
}

function readBox(body: unknown): SupervisorBox {
  const parsed = boxSchema.safeParse(body);
  if (!parsed.success) {
    log.error({ issues: parsed.error.issues }, "the supervisor's box didn't parse");
    throw new SupervisorError("unreachable", "the supervisor's answer didn't parse");
  }
  return parsed.data;
}

/** Every box, running or stopped. */
export async function listBoxes(): Promise<SupervisorBox[]> {
  const parsed = z.object({ boxes: z.array(z.unknown()) }).safeParse(await call({ method: "GET", path: "/boxes" }));
  if (!parsed.success) throw new SupervisorError("unreachable", "the supervisor's answer didn't parse");
  return parsed.data.boxes.map(readBox);
}

/** One box, running or stopped. @throws {SupervisorError} `not-found` once it's deleted. */
export async function getBox(id: string): Promise<SupervisorBox> {
  return readBox(await call({ method: "GET", path: `/boxes/${encodeURIComponent(id)}` }));
}

/** Makes a box: a copy of the site's public content, a clone of `main`, the dev server and the agent. */
export async function createBox(): Promise<SupervisorBox> {
  return readBox(await call({ method: "POST", path: "/boxes", timeoutMs: CREATE_TIMEOUT_MS }));
}

/** Starts a stopped box, its files as it left them. */
export async function startBox(id: string): Promise<SupervisorBox> {
  return readBox(await call({ method: "POST", path: `/boxes/${encodeURIComponent(id)}/start` }));
}

export async function stopBox(id: string): Promise<SupervisorBox> {
  return readBox(await call({ method: "POST", path: `/boxes/${encodeURIComponent(id)}/stop` }));
}

/** Removes a box with its database. One already gone counts as removed. */
export async function deleteBox(id: string): Promise<void> {
  try {
    await call({ method: "DELETE", path: `/boxes/${encodeURIComponent(id)}` });
  } catch (error) {
    if (!(error instanceof SupervisorError && error.failure === "not-found")) throw error;
  }
}

/** A page document in a box's database, as the agent left it. */
const boxPageSchema = z.object({ pageId: z.string(), updatedAt: z.coerce.date(), content: z.unknown() });

export type BoxPage = z.infer<typeof boxPageSchema>;

/** Every page document in a box's database, stopped or running. @throws {SupervisorError} `not-found` once it's deleted. */
export async function listBoxPages(id: string): Promise<BoxPage[]> {
  const parsed = z
    .object({ pages: z.array(boxPageSchema) })
    .safeParse(await call({ method: "GET", path: `/boxes/${encodeURIComponent(id)}/pages` }));
  if (!parsed.success) throw new SupervisorError("unreachable", "the supervisor's answer didn't parse");
  return parsed.data.pages;
}

/**
 * The code a box's branch changed against the commit it was made from, and what the gate decided
 * (`tools/agent-supervisor/score.go`): `pr` when it must wait for our review, `sharedCode` when other pages use it.
 */
const boxChangesSchema = z.object({
  base: z.string(),
  head: z.string(),
  files: z.array(z.object({ path: z.string(), added: z.number(), deleted: z.number() })),
  /** The paths the branch's route tree has that its base's doesn't. */
  routes: z.array(z.string()),
  score: z.object({ points: z.number(), pr: z.boolean(), sharedCode: z.boolean() }),
});

export type BoxChanges = z.infer<typeof boxChangesSchema>;

/**
 * Brings the box's branch out and compares it with its base, starting a stopped box first.
 *
 * @throws {SupervisorError} `busy` when the box would have to start and as many run as allowed.
 */
export async function getBoxChanges(id: string): Promise<BoxChanges> {
  const parsed = boxChangesSchema.safeParse(
    await call({ method: "GET", path: `/boxes/${encodeURIComponent(id)}/changes`, timeoutMs: 3 * 60_000 }),
  );
  if (!parsed.success) throw new SupervisorError("unreachable", "the supervisor's answer didn't parse");
  return parsed.data;
}

/** What a code submit did (`tools/agent-supervisor/submit.go`): one commit pushed to `main`, or a PR. */
const submittedSchema = z.object({
  route: z.enum(["commit", "pr"]),
  sha: z.string(),
  branch: z.string(),
  url: z.string(),
  checks: z.array(z.object({ name: z.string(), passed: z.boolean() })),
  reasons: z.array(z.string()),
});

export type SubmittedCode = z.infer<typeof submittedSchema>;

// The checks build the site in the box: a few minutes, and a submit waits for another one to end.
const SUBMIT_TIMEOUT_MS = 30 * 60_000;

/**
 * Checks the box's code, makes one commit of it and pushes it to `main` or opens it as a PR, as the supervisor's gate
 * decides. Starts a stopped box first.
 *
 * @throws {SupervisorError} `unpushable` when pushing isn't set up there.
 */
export async function submitBoxCode({
  id,
  title,
  request,
  otherRoutes,
}: {
  id: string;
  title: string;
  request: string;
  /** New routes the request wasn't for: the supervisor sends the code as a PR that names them. */
  otherRoutes: string[];
}): Promise<SubmittedCode> {
  const parsed = submittedSchema.safeParse(
    await call({
      method: "POST",
      path: `/boxes/${encodeURIComponent(id)}/submit`,
      body: JSON.stringify({ title, request, otherRoutes }),
      timeoutMs: SUBMIT_TIMEOUT_MS,
    }),
  );
  if (!parsed.success) throw new SupervisorError("unreachable", "the supervisor's answer didn't parse");
  return parsed.data;
}

/*------ Photos ------*/

/**
 * Gives a box a photo the admin attached, made into the site's photo variants: the supervisor keeps it for the box's
 * preview and adds its row to the box's database, so a page's photo field can use `mediaId` there
 * (`tools/agent-supervisor/media.go`).
 */
export async function putBoxMedia({
  id,
  mediaId,
  image,
}: {
  id: string;
  mediaId: string;
  image: ProcessedImage;
}): Promise<void> {
  await call({
    method: "PUT",
    path: `/boxes/${encodeURIComponent(id)}/media/${encodeURIComponent(mediaId)}`,
    body: JSON.stringify({
      width: image.width,
      height: image.height,
      placeholder: image.placeholder,
      variants: Object.fromEntries(image.variants.map((variant) => [variant.name, variant.body.toString("base64")])),
    }),
  });
}

/*------ Leak Tripwire ------*/

/**
 * Whether `text` (an event read from a box) holds any part of the model key. The supervisor scans it
 * (`tools/agent-supervisor/tripwire.go`), so the key never reaches the app.
 *
 * @throws {SupervisorError} when it can't say: the event must wait, never pass unscanned.
 */
export async function scanForLeak(text: string): Promise<boolean> {
  const parsed = z
    .object({ leak: z.boolean() })
    .safeParse(await call({ method: "POST", path: "/tripwire", body: text }));
  if (!parsed.success) throw new SupervisorError("unreachable", "the supervisor's answer didn't parse");
  return parsed.data.leak;
}
