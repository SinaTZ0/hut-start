import { db } from "#/db/client.server";
import { createLogger } from "#/lib/logger.server";
import type { BoxEvent, LookReport } from "#/orpc/studio/contract";
import { blockChat, findChat, storeEvent } from "#/orpc/studio/repository";
import { getBox, scanForLeak, stopBox, SupervisorError } from "#/orpc/studio/supervisor.server";

const log = createLogger("studio-bridge");

/*===== Bridge Client =====*/
// The app's side of each box's bridge (`tools/agent-supervisor/box/bridge/bridge.mjs`), through the supervisor's
// gateway, ported from the prototype (`../sdk-page-builder/src/sandbox/bridge-client.server.ts`). One event stream per
// request being read: each event is scanned for the model key (the supervisor's tripwire), stored (the chat's history
// outlives its box), and passed to whoever watches the chat. Reading resumes after the last stored event
// (`studio_chat.last_n`), so an app restart mid-turn catches up on everything the box logged meanwhile.
//
// A stream runs in the background, not for one request, so it uses the shared database client itself.

/** A bridge request that failed; `status` is the HTTP status, 0 when the bridge couldn't be reached. */
export class BridgeError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "BridgeError";
    this.status = status;
  }
}

/*------ Access ------*/

type BridgeAccess = { url: string; secret: string };

// A box's bridge address and secret never change: read from the supervisor once. On `globalThis`, as are the streams
// below, so Vite reloading this module in development doesn't forget them.
const globalStudio = globalThis as unknown as {
  studioBridgeAccess?: Map<string, BridgeAccess>;
  studioConsumers?: Map<string, Consumer>;
  studioWatchers?: Map<string, Set<Watcher>>;
};
const accessByBox = (globalStudio.studioBridgeAccess ??= new Map());

/** The box's bridge address and the secret that drives it. The secret stays on the server. */
async function bridgeAccess(boxId: string): Promise<BridgeAccess> {
  const known = accessByBox.get(boxId);
  if (known) return known;
  const box = await getBox(boxId);
  const access = { url: box.bridgeUrl, secret: box.bridgeSecret };
  accessByBox.set(boxId, access);
  return access;
}

/** Forgets a deleted box's bridge. */
export function forgetBridge(boxId: string) {
  accessByBox.delete(boxId);
}

/*------ Calls ------*/

/**
 * Calls the box's bridge. A box still starting (the gateway answers 502, the bridge isn't listening yet) is retried for
 * up to `waitMs`.
 *
 * @throws {BridgeError} with the bridge's status and message, or status 0 when it never answered.
 */
async function callBridge({
  boxId,
  method,
  path,
  body,
  waitMs = 20_000,
  timeoutMs = 10_000,
}: {
  boxId: string;
  method: "GET" | "POST";
  path: string;
  body?: unknown;
  waitMs?: number;
  /** One attempt at most; a message's files can take a while to send. */
  timeoutMs?: number;
}): Promise<unknown> {
  let access: BridgeAccess;
  try {
    access = await bridgeAccess(boxId);
  } catch (error) {
    if (error instanceof SupervisorError) throw new BridgeError(error.message, error.failure === "not-found" ? 404 : 0);
    throw error;
  }
  const deadline = Date.now() + waitMs;
  for (;;) {
    let response: Response | undefined;
    try {
      response = await fetch(`${access.url}${path}`, {
        method,
        headers: { "x-bridge-secret": access.secret, "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      // The gateway isn't answering, or the attempt timed out: tried again until the deadline.
    }
    if (response && response.status !== 502 && response.status !== 503) {
      const payload: unknown = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = (payload as { error?: string }).error ?? `the bridge answered ${response.status}`;
        throw new BridgeError(message, response.status);
      }
      return payload;
    }
    if (Date.now() > deadline) throw new BridgeError("the box's bridge isn't answering", 0);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

/**
 * A file sent with a message, as the bridge takes it (`bridge.mjs → PromptFile`). `data`: the file's bytes, saved in
 * the clone; `image`: what the model sees, when it is one. Both base64.
 */
export type PromptFile = {
  id: string;
  name: string;
  /** `upload`: the admin's file, saved in the clone. `screenshot`: a part of the preview, for the model only. */
  kind: "upload" | "screenshot";
  mimeType: string;
  data?: string;
  image?: { data: string; mimeType: string };
  /** The id a photo has in the box's database, for a page's photo field (`putBoxMedia`). */
  mediaId?: string;
};

/**
 * Sends one message to the agent. The box may have just been started: its bridge is waited for up to 90 s.
 *
 * @throws {BridgeError} 409 while a turn runs.
 */
export async function sendPrompt({
  boxId,
  text,
  files,
  context,
  newPage,
  planning,
}: {
  boxId: string;
  text: string;
  files: PromptFile[];
  /** What the agent is told about the request beside the admin's text, which the chat doesn't show. */
  context?: string;
  /** A copy request's page, which the box makes first if the app's own ask hasn't reached it (`makeNewPage`). */
  newPage?: NewPageTarget;
  /** Something else before the admin agreed to its plan: the bridge undoes whatever the turn changes. */
  planning?: boolean;
}) {
  // No model or thinking level: the bridge's own, DeepSeek Flash on high (the user, 2026-11-15: Flash only for now).
  await callBridge({
    boxId,
    method: "POST",
    path: "/prompt",
    body: { text, files, context, newPage, planning },
    waitMs: 90_000,
    timeoutMs: 120_000,
  });
}

/** A copy request's page: the page copied (`like`), the new address and names. */
export type NewPageTarget = { like: string; path: string; name: { fa: string; en: string } };

/**
 * Has the box copy `like` to `path` under `name` before the agent's first turn (`bridge.mjs` → New Page). The bridge
 * answers at once and reports the copy as events (`page.making`, `page.made`, `page.failed`); asked again, it answers
 * with how far it got. The box may be on its first boot, which checks the code out before the bridge listens: it's
 * waited for up to two minutes.
 */
export async function makeNewPage({ boxId, target }: { boxId: string; target: NewPageTarget }) {
  await callBridge({ boxId, method: "POST", path: "/new-page", body: target, waitMs: 120_000 });
}

/**
 * Puts the request back as version `version` left it (`bridge.mjs` → Versions). The bridge answers once it's done: a
 * few seconds, as it runs two scripts and commits.
 *
 * @throws {BridgeError} 404 for no such version, 409 while a turn runs, 500 when the restore failed (nothing changed).
 */
export async function restoreVersion({ boxId, version }: { boxId: string; version: number }) {
  await callBridge({ boxId, method: "POST", path: "/restore", body: { version }, waitMs: 90_000, timeoutMs: 120_000 });
}

/** Stops the running turn, if any. */
export async function stopTurn(boxId: string) {
  await callBridge({ boxId, method: "POST", path: "/stop" });
}

/** The agent's state (`idle`, `starting`, `running`) and the last event the bridge logged. */
export async function bridgeHealth(boxId: string): Promise<{ agent: string; lastN: number }> {
  const health = (await callBridge({ boxId, method: "GET", path: "/health", waitMs: 0 })) as {
    agent?: unknown;
    lastN?: unknown;
  };
  return {
    agent: typeof health.agent === "string" ? health.agent : "unknown",
    lastN: typeof health.lastN === "number" ? health.lastN : Number.POSITIVE_INFINITY,
  };
}

/** The page as the admin's browser drew it for `look --person` (base64 PNGs), or why there's none. */
export type LookAnswer = { shots: { label: string; data: string }[]; report: LookReport } | { error: string };

/**
 * Answers the box's waiting `look --person`. One it no longer waits for (another tab answered first, or it gave up) is
 * dropped.
 *
 * @throws {BridgeError} when the box can't be reached.
 */
export async function answerLook({ boxId, id, result }: { boxId: string; id: string; result: LookAnswer }) {
  try {
    await callBridge({ boxId, method: "POST", path: `/look/${id}`, body: result, waitMs: 2000, timeoutMs: 30_000 });
  } catch (error) {
    if (!(error instanceof BridgeError) || error.status !== 404) throw error;
  }
}

/*===== Event Streams =====*/

type Watcher = (event: BoxEvent) => void;

type Consumer = { boxId: string; controller: AbortController };

const consumers = (globalStudio.studioConsumers ??= new Map());
// Per request, not per stream: a stream ends when its box stops while the page's watch stays open, and the stream read
// after the box starts again must reach the same watchers.
const watchers = (globalStudio.studioWatchers ??= new Map());

/** How often a stream nobody watches checks whether it can let go: the agent idle, and every event stored. */
const LINGER_CHECK_MS = 20_000;

/**
 * Starts reading the request's events from its box, unless they're read already. It runs while someone watches the chat
 * or the agent works, then lets go, so the box can stop itself as idle (the bridge stops a box nobody reads). It also
 * ends when the box stops or is removed, or the request is blocked or deleted.
 */
export function ensureEventStream({ chatId, boxId }: { chatId: string; boxId: string }) {
  if (consumers.has(chatId)) return;
  const consumer: Consumer = { boxId, controller: new AbortController() };
  consumers.set(chatId, consumer);
  void consume({ chatId, consumer }).finally(() => {
    if (consumers.get(chatId) === consumer) consumers.delete(chatId);
  });
}

/** Stops reading the request's events (its box stopped, or it was blocked or deleted). Its watchers stay. */
export function closeEventStream(chatId: string) {
  const consumer = consumers.get(chatId);
  if (!consumer) return;
  consumer.controller.abort();
  consumers.delete(chatId);
}

/** Adds a watcher of the request's live events; the returned function removes it. */
export function watchEvents({ chatId, watcher }: { chatId: string; watcher: Watcher }): () => void {
  let set = watchers.get(chatId);
  if (!set) {
    set = new Set();
    watchers.set(chatId, set);
  }
  set.add(watcher);
  return () => {
    set.delete(watcher);
    if (set.size === 0 && watchers.get(chatId) === set) watchers.delete(chatId);
  };
}

/** Passes an event to everyone watching the request: one from its box, or one the app made. */
export function broadcast({ chatId, event }: { chatId: string; event: BoxEvent }) {
  for (const watcher of watchers.get(chatId) ?? []) watcher(event);
}

/*------ Reading ------*/

async function consume({ chatId, consumer }: { chatId: string; consumer: Consumer }) {
  const { boxId, controller } = consumer;
  const { signal } = controller;
  /** Whether a turn runs, as this stream last read it: a box that stops mid-turn says so to the chat. */
  const turn = { running: false };
  const linger = setInterval(() => void letGoIfIdle({ chatId, consumer }), LINGER_CHECK_MS);
  let failures = 0;
  try {
    while (!signal.aborted) {
      const chat = await findChat({ db, id: chatId });
      if (!chat || chat.blockedAt || chat.boxId !== boxId) break;
      try {
        const access = await bridgeAccess(boxId);
        const response = await fetch(`${access.url}/events?after=${chat.lastN}`, {
          headers: { "x-bridge-secret": access.secret, accept: "text/event-stream" },
          signal,
        });
        if (!response.ok || !response.body) throw new Error(`the events answered ${response.status}`);
        failures = 0;
        for await (const event of readServerSentEvents(response.body)) {
          if (!(await handleEvent({ chatId, consumer, event, turn }))) {
            controller.abort();
            break;
          }
        }
      } catch (error) {
        if (signal.aborted) break;
        failures += 1;
        if (failures === 1 || failures % 20 === 0) log.debug({ err: error, chatId }, "event stream dropped");
      }
      if (signal.aborted) break;
      // A box that isn't running anymore isn't waited for: starting it, or the next message, reads it again.
      if (failures > 3 && !(await boxRuns(boxId))) {
        boxEnded({ chatId, turn });
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, Math.min(5000, 250 * 2 ** failures)));
    }
  } finally {
    clearInterval(linger);
  }
}

/** Whether the box runs or is starting; `true` when the supervisor can't say, so the stream keeps trying. */
async function boxRuns(boxId: string): Promise<boolean> {
  try {
    return (await getBox(boxId)).state !== "stopped";
  } catch (error) {
    if (error instanceof SupervisorError && error.failure === "not-found") return false;
    return true;
  }
}

/** Lets go of a stream nobody watches once the agent is idle and every event it logged is stored. */
async function letGoIfIdle({ chatId, consumer }: { chatId: string; consumer: Consumer }) {
  if (watchers.get(chatId)?.size || consumer.controller.signal.aborted) return;
  try {
    const [health, chat] = await Promise.all([bridgeHealth(consumer.boxId), findChat({ db, id: chatId })]);
    if (health.agent !== "idle" || (chat && chat.lastN < health.lastN)) return;
  } catch {
    // The bridge isn't answering: the stream's own retries find out whether the box still runs.
    return;
  }
  if (watchers.get(chatId)?.size) return;
  log.debug({ chatId }, "nobody watches and the agent is idle: letting go of the box's events");
  if (consumers.get(chatId) === consumer) closeEventStream(chatId);
}

/**
 * The box stopped while its stream was read (stopped by hand, crashed, ran out of memory). A turn cut short is told to
 * the chat's watchers; the bridge logs the same when the box starts again.
 */
function boxEnded({ chatId, turn }: { chatId: string; turn: { running: boolean } }) {
  if (!turn.running) return;
  log.warn({ chatId }, "the box stopped mid-turn");
  broadcast({ chatId, event: { n: 0, at: Date.now(), source: "bridge", type: "box.stopped", data: {}, live: true } });
}

/** Parses a `text/event-stream` body into the JSON of its `data:` lines. */
async function* readServerSentEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<BoxEvent> {
  const decoder = new TextDecoder();
  let buffer = "";
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    let end: number;
    while ((end = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const data = block
        .split("\n")
        .filter((line) => line.startsWith("data: "))
        .map((line) => line.slice(6))
        .join("\n");
      if (data) yield JSON.parse(data) as BoxEvent;
    }
  }
}

/*------ Handling ------*/

/**
 * One event from the box: scanned by the tripwire, stored unless it's live-only, then passed on.
 *
 * @returns `false` when the stream must end: the key leaked, or the request is gone or blocked.
 * @throws {SupervisorError} when the tripwire can't scan it: the stream drops and reads the event again later, so
 *   nothing unscanned is stored or shown.
 */
async function handleEvent({
  chatId,
  consumer,
  event,
  turn,
}: {
  chatId: string;
  consumer: Consumer;
  event: BoxEvent;
  turn: { running: boolean };
}): Promise<boolean> {
  /*------ Tripwire ------*/
  if (await scanForLeak(JSON.stringify(event.data ?? null))) {
    log.error({ chatId, n: event.n, type: event.type }, "the model key came out of a box: request blocked");
    // Not one more event of this box is stored or shown. No penalty for the admin: injected instructions come from
    // content the agent read, not from what the admin typed.
    const notice = await blockChat({ db, chatId, notice: { source: "bridge", type: "chat.blocked", data: {} } });
    if (notice) broadcast({ chatId, event: notice });
    void stopBox(consumer.boxId).catch((err: unknown) => log.error({ err, chatId }, "couldn't stop a blocked box"));
    return false;
  }

  /*------ look --person ------*/
  // Live only: every open tab of the request gets it, and the first to draw the page answers (`lookResult`). Only an
  // open tab can draw it: with none, the agent hears so now rather than when the box gives up.
  if (event.type === "look.request") {
    if (watchers.get(chatId)?.size) {
      broadcast({ chatId, event: { ...event, live: true } });
      return true;
    }
    const { id } = (event.data ?? {}) as { id?: unknown };
    if (typeof id === "string") {
      const result = { error: "The person doesn't have this request open in the studio." };
      void answerLook({ boxId: consumer.boxId, id, result }).catch((err: unknown) =>
        log.warn({ err, chatId }, "couldn't answer a look request"),
      );
    }
    return true;
  }

  if (!event.live && !(await storeEvent({ db, chatId, event }))) return false;

  /*------ Turn ------*/
  // The agent's own session (the bridge names it after the box) runs from the message to the end of the turn.
  if (event.type === "session.status") {
    const { sessionId, status } = (event.data ?? {}) as { sessionId?: unknown; status?: unknown };
    if (sessionId === consumer.boxId) turn.running = status === "running";
  } else if (event.type === "turn.stopped" || event.type === "bridge.error" || event.type === "turn.committed") {
    turn.running = false;
  }

  broadcast({ chatId, event });
  return true;
}
