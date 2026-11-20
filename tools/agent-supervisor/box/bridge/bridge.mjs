#!/usr/bin/env node
// @ts-check
/*===== The Bridge =====*/
// The box's main process (the prototype's, ../sdk-page-builder/docker/box/bridge/bridge.mjs, with this repository in
// place of its page template). It owns everything that runs in the box:
//
// - the chat's clone in /work/repo, checked out on first boot from the bundle the supervisor copied in, over the
//   image's packages, on the branch `studio/<chat id>`, with a git commit per turn;
// - the site's Vite dev server, restarted if it dies, its state reported as `preview.status`;
// - the agent: dsh's `sdk` profile driven through its SDK client, one prompt at a time;
// - an event log (/work/state/events.jsonl) the app reads over HTTP, so an app restart mid-turn loses nothing.
//
// It exists so the agent outlives the app: were the app to spawn dsh through `docker exec -i`, every app restart would
// close dsh's stdin and end the turn.

import { spawn, execFile, execFileSync } from "node:child_process";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  watchFile,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { promisify } from "node:util";

import { DeepSeekHarness } from "@deepseek-ai/dsh-sdk-client";

/*===== Configuration =====*/

const CHAT_ID = requiredEnv("CHAT_ID");
const BRIDGE_SECRET = Buffer.from(requiredEnv("BRIDGE_SECRET"));
// Never fall back to the box's own login: the agent would write tables it mustn't (agentEnv).
const AGENT_DATABASE_URL = requiredEnv("AGENT_DATABASE_URL");
/** The model a prompt that names none runs on; the app names the chat's own with each prompt. */
const MODEL = process.env.DEEPSEEK_MODEL || "deepseek-flash";
/** dsh's thinking levels (`dsh-llm-deepseek → config.ts`). */
const EFFORTS = new Set(["off", "low", "high", "max"]);
const PORT = 7070;
/**
 * How long the box stays up with the agent idle and nobody reading its events (`BOX_IDLE_MINUTES`, from the app) before
 * it stops itself. The app reads every running box's events while it runs, so this is for when it's gone.
 */
const IDLE_STOP_MS = (Number(process.env.BOX_IDLE_MINUTES) || 15) * 60 * 1000;

const REPO = "/work/repo";
const STATE = "/work/state";
const DSH_HOME = `${STATE}/home`;
const LOG_FILE = `${STATE}/events.jsonl`;
const PATCH = "/opt/box/studio.patch.yml";
/** `main` as a git bundle, copied in by the supervisor before the box's first start; deleted once checked out. */
const BUNDLE = "/work/code.bundle";
/** The sha256 of the lockfile the image's packages were installed from (box/Dockerfile). */
const PACKAGES_SUM = "/work/packages.sha256";
/** The chat's branch: its turns' commits, pushed by the supervisor once it pushes (5.4). */
const BRANCH = `studio/${CHAT_ID}`;

/** Where a copy request's page stands (`makeNewPage`): `{ status: "making" | "made" | "failed", … }`. */
const NEW_PAGE_FILE = `${STATE}/new-page.json`;
/** How long the copy may take: the repository's `pnpm new-page`, formatting included, takes a few seconds. */
const NEW_PAGE_TIMEOUT_MS = 120_000;
/** A copy's new address, as the app checks it (`src/lib/new-page/target.ts` → `NEW_PAGE_PATH_PATTERN`). */
const NEW_PAGE_PATH = /^(\/[a-z0-9]+(-[a-z0-9]+)*)+$/;

/**
 * There while a planning turn runs (Planning), holding the commit it started from: `page-doc set` refuses while it's
 * there, and a box that stopped mid-turn undoes the turn from it on boot.
 */
const PLANNING_FILE = `${STATE}/planning`;

/** The request's versions (Versions): one `<n>.json` each. */
const VERSIONS_DIR = `${STATE}/versions`;
/** Every page document as the box's database held it on first boot: what a page goes back to before its first change. */
const PAGES_START = `${STATE}/pages-start.json`;
/** The last restore, until the agent's next message tells it (`restoredNote`). */
const RESTORED_FILE = `${STATE}/restored.json`;
/** The page text half of a version, the bridge's own script (tools/page-versions.mts). */
const PAGE_VERSIONS = "/opt/box/page-versions.mts";

/** A photo's media id (`PromptFile.mediaId`). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** How long the note about the request (`/prompt`'s `context`) may be. */
const MAX_CONTEXT_CHARS = 2000;

/** Where the person's attached files are saved in the repo: served by the page at `/uploads/<name>`. */
const UPLOADS = "public/uploads";
/** The images the model reads (DeepSeek's), by MIME type. */
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
/** Files one prompt carries at most; the app allows fewer. */
const MAX_FILES = 10;
/** A prompt's body at most: its files come base64-encoded (the app allows 5 × 10 MB, plus scaled copies). */
const MAX_PROMPT_BYTES = 100_000_000;
/** Every other request's body at most. */
const MAX_BODY_BYTES = 200_000;

/** `look --person`'s screenshots as the app sends them back, base64: up to 9 PNGs from the person's browser. */
const MAX_LOOK_BYTES = 60_000_000;
/**
 * How long `look --person` waits for the person's browser: loading the page, scrolling through it, drawing it. The
 * site's pages are long (a phone's six slices of /offices/central-lab took 39 s to draw, warm), and the first look
 * loads a cold page.
 */
const LOOK_TIMEOUT_MS = 160_000;
const LOOK_DEVICES = new Set(["desktop", "tablet", "phone"]);

/**
 * dsh events that aren't stored: the system prompt and request metadata repeat on every step and are large, and the
 * app shows none of them. They still go to live listeners.
 */
const UNLOGGED_SESSION_EVENTS = new Set(["system/message", "request/header", "request/context"]);

/**
 * Reads a required environment variable or exits: the box can't run without it.
 * @param {string} name
 */
function requiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`bridge: ${name} is not set`);
    process.exit(1);
  }
  return value;
}

/** @param {...unknown} parts */
function log(...parts) {
  console.log(new Date().toISOString(), "bridge:", ...parts);
}

/*===== First Boot =====*/

/** Runs git in the repo as the box's own identity. @param {string[]} args */
function git(args) {
  return execFileSync("git", args, { cwd: REPO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

/**
 * Checks the chat's code out on first boot: `main` from the bundle, over the image's packages (which git ignores), on
 * the chat's branch. Later boots find the repo as the last one left it.
 *
 * @throws when the bundle is missing or git fails: the box can't work without its code, so the bridge exits.
 */
function setUpRepo() {
  if (existsSync(`${REPO}/.git`)) return;
  log("first boot: checking out the code");
  git(["init", "-q", "-b", BRANCH]);
  git(["config", "user.name", "HUT Studio"]);
  git(["config", "user.email", "studio@hut.ac.ir"]);
  git(["fetch", "-q", BUNDLE, "main:main"]);
  // `-f`: the image's package.json and lockfile are in the way as untracked files; main's own replace them.
  git(["checkout", "-q", "-f", "-B", BRANCH, "main"]);
  rmSync(BUNDLE, { force: true });
}

/**
 * Whether the clone's lockfile is the one the image's packages came from. When it isn't (main changed its packages
 * since the image was built), the dev server may miss a package: the image needs building again.
 */
function packagesMatch() {
  try {
    const sum = createHash("sha256")
      .update(readFileSync(`${REPO}/pnpm-lock.yaml`))
      .digest("hex");
    return sum === readFileSync(PACKAGES_SUM, "utf8").trim();
  } catch {
    return false;
  }
}

/**
 * Generates what the repository keeps out of git (Paraglide's messages, the route tree), which the dev server's first
 * request needs (the first test's 500: "Cannot find module '#/paraglide/messages'"). A failure is logged, not fatal:
 * the dev server reports what's missing, and the agent can fix it.
 */
function generateFiles() {
  for (const script of ["i18n:compile", "generate-routes"]) {
    try {
      execFileSync("pnpm", ["-s", script], { cwd: REPO, stdio: ["ignore", "inherit", "inherit"] });
    } catch (error) {
      log(`pnpm ${script} failed`, error);
    }
  }
}

/*===== Event Log =====*/

/**
 * An event as logged and sent. `live` marks one that isn't logged (it repeats the last logged `n`): a listener that
 * reconnects won't get it again.
 * @typedef {{ n: number, at: number, source: "dsh" | "bridge", type: string, data: unknown, live?: true }} BridgeEvent
 * @typedef {(event: BridgeEvent) => void} Listener
 */

/** The last sequence number written; live-only events don't take one. */
let lastN = 0;
/** @type {Set<Listener>} */
const listeners = new Set();

/**
 * One line of the log, or `null` when it isn't an event: the box was killed while writing it. Such a line is skipped,
 * not fatal, or the chat could never start again.
 * @param {string} line
 * @returns {BridgeEvent | null}
 */
function parseLogLine(line) {
  try {
    const event = JSON.parse(line);
    return typeof event?.n === "number" ? event : null;
  } catch {
    return null;
  }
}

/**
 * Reads the log's last `n`, so numbering carries on across restarts.
 * @returns {boolean} whether the log ends inside a turn: the box stopped (a crash, out of memory, a kill) while the
 *   agent was answering.
 */
function loadLog() {
  if (!existsSync(LOG_FILE)) return false;
  const text = readFileSync(LOG_FILE, "utf8");
  // A line cut short has no newline: closed, so the next event starts its own line.
  if (text && !text.endsWith("\n")) appendFileSync(LOG_FILE, "\n");
  let turnOpen = false;
  for (const line of text.split("\n")) {
    const event = line ? parseLogLine(line) : null;
    if (!event) continue;
    lastN = event.n;
    if (event.source === "dsh" && event.type === "session.status") {
      const { sessionId, status } = /** @type {{ sessionId?: string, status?: string }} */ (event.data ?? {});
      if (sessionId === CHAT_ID) turnOpen = status === "running";
    } else if (event.source === "bridge" && (event.type === "turn.stopped" || event.type === "bridge.error")) {
      turnOpen = false;
    }
  }
  return turnOpen;
}

/** Ends, in the log, a turn the box's last run was stopped in: the chat would show it as still running forever. */
function reportCutTurn() {
  emit({
    source: "bridge",
    type: "bridge.error",
    data: { message: "The sandbox stopped before the answer finished. Send the message again to continue." },
  });
}

/**
 * Logs an event (unless `persist` is false) and sends it to every listener.
 * @param {{ source: BridgeEvent["source"], type: string, data: unknown, persist?: boolean }} input
 */
function emit({ source, type, data, persist = true }) {
  /** @type {BridgeEvent} */
  const event = { n: persist ? ++lastN : lastN, at: Date.now(), source, type, data };
  if (!persist) event.live = true;
  // Written before it's sent, so a listener that reconnects with `after=n` never misses what it was sent.
  if (persist) appendFileSync(LOG_FILE, `${JSON.stringify(event)}\n`);
  for (const listener of listeners) listener(event);
}

/**
 * Logged events after `after`, oldest first.
 * @param {number} after
 * @returns {BridgeEvent[]}
 */
function eventsAfter(after) {
  if (!existsSync(LOG_FILE) || after >= lastN) return [];
  /** @type {BridgeEvent[]} */
  const events = [];
  for (const line of readFileSync(LOG_FILE, "utf8").split("\n")) {
    if (!line) continue;
    const event = parseLogLine(line);
    if (event && event.n > after) events.push(event);
  }
  return events;
}

/*===== Preview (Vite) =====*/

/** @typedef {{ status: "starting" | "ready" | "error", error?: string }} PreviewState */

/** `null` until this boot reports it: the log's last `preview.status` is from the box's previous run. */
let preview = /** @type {PreviewState | null} */ (null);

/**
 * Records a change of the dev server's state; repeats aren't reported.
 * @param {PreviewState} next
 */
function setPreview(next) {
  if (preview && next.status === preview.status && next.error === preview.error) return;
  preview = next;
  emit({ source: "bridge", type: "preview.status", data: preview });
}

// Vite colours its output and frames it with timestamps; the patterns match the plain text.
// oxlint-disable-next-line no-control-regex -- ANSI colour codes start with the ESC control character.
const ANSI = /\u001b\[[0-9;]*m/g;
const VITE_READY = /ready in \d+/;
const VITE_ERROR =
  /(Internal server error|Pre-transform error|Transform failed|Failed to (?:load|resolve)|error when starting dev server|\[plugin:[^\]]+\])/i;
const VITE_RECOVERED = /(hmr update|page reload|hmr invalidate)/i;
/** How long after an error a reload or update can mean it was fixed (`startVite`). */
const RECOVERY_AFTER_MS = 1000;
/**
 * A message from a page in a browser, which the dev server prints too: Vite's (`server.forwardConsole`,
 * `(client) [console.error] …`) and the TanStack devtools' (`[Client] …`). The page's own problem, not a build error,
 * so it never starts one. The studio's sandboxed preview logs one on every load (the devtools can't read
 * `localStorage` there), which read as "Failed to load" and showed as a build error.
 */
const VITE_BROWSER_LINE = /^\[Client\] |\(client\) \[(?:console\.|unhandled)/i;

/** The running dev server, which `restartVite` stops for the exit handler to start again. */
let vite = /** @type {import("node:child_process").ChildProcess | null} */ (null);
/** Set while the box restarts the dev server on purpose, so its exit isn't reported as a crash. */
let restarting = false;

/** Starts `vite` in the repo and keeps it running: a crash restarts it after a pause. */
function startVite() {
  setPreview({ status: "starting" });
  // The repository's `dev` is plain `vite dev`, which listens on localhost:3000; the gateway reaches the box on 5173.
  const child = spawn("pnpm", ["dev", "--host", "0.0.0.0", "--port", "5173", "--strictPort"], {
    cwd: REPO,
    env: { ...process.env, FORCE_COLOR: "0", BROWSER: "none" },
    stdio: ["ignore", "pipe", "pipe"],
    // Its own process group, so a restart stops Vite under pnpm too, not only pnpm.
    detached: true,
  });
  vite = child;
  /** Lines of the current error, collected until output goes quiet. */
  let errorLines = /** @type {string[]} */ ([]);
  /**
   * When the last error was reported. Vite reloads the page for the same broken change a moment after reporting it
   * ("page reload"), which isn't a fix: a recovery line counts only after `RECOVERY_AFTER_MS`.
   */
  let errorAt = 0;
  /** @type {NodeJS.Timeout | undefined} */
  let errorTimer;

  /** @param {Buffer} chunk */
  const onOutput = (chunk) => {
    for (const rawLine of chunk.toString().split("\n")) {
      const line = rawLine.replace(ANSI, "").trimEnd();
      if (!line) continue;
      if (VITE_READY.test(line)) {
        setPreview({ status: "ready" });
      } else if ((VITE_ERROR.test(line) && !VITE_BROWSER_LINE.test(line)) || errorLines.length > 0) {
        // An error is several lines (message, file, code frame): gathered briefly, then reported as one.
        if (errorLines.length < 40) errorLines.push(line);
        clearTimeout(errorTimer);
        errorTimer = setTimeout(() => {
          setPreview({ status: "error", error: errorLines.join("\n").slice(0, 4000) });
          errorLines = [];
          errorAt = Date.now();
        }, 150);
      } else if (VITE_RECOVERED.test(line) && preview?.status === "error" && Date.now() - errorAt > RECOVERY_AFTER_MS) {
        setPreview({ status: "ready" });
      }
    }
  };
  child.stdout.on("data", onOutput);
  child.stderr.on("data", onOutput);
  child.on("exit", (code, signal) => {
    log(`vite exited (${code ?? signal}); restarting`);
    if (restarting) {
      restarting = false;
      setPreview({ status: "starting" });
      startVite();
      return;
    }
    setPreview({ status: "error", error: `The dev server stopped (${code ?? signal}). Restarting…` });
    setTimeout(startVite, 1000);
  });
}

/**
 * Files the dev server reads once, at start. The route tree's plugin loads `src/routes.ts` once and keeps writing the
 * tree from that first copy, so a new route never showed (round 1: the agent ran `generate-routes`, Vite wrote the
 * tree back without the route, and the agent ended up killing the box's dev server). The box restarts it instead.
 */
const READ_AT_START = ["src/routes.ts", "tsr.config.json", "vite.config.ts"];

/** Restarts the dev server once the files it reads at start stop changing. */
function watchStartFiles() {
  /** @type {NodeJS.Timeout | undefined} */
  let pending;
  for (const file of READ_AT_START) {
    // Polled, not `fs.watch`: an editor that saves by renaming would detach a watch on the file.
    watchFile(`${REPO}/${file}`, { interval: 1000 }, (now, before) => {
      if (now.mtimeMs === before.mtimeMs) return;
      clearTimeout(pending);
      pending = setTimeout(() => {
        log(`${file} changed; restarting vite`);
        emit({ source: "bridge", type: "preview.restart", data: { reason: `${file} changed` } });
        // The exit handler starts it again, now reading the new files; Vite writes the route tree as it starts.
        restarting = true;
        try {
          if (vite?.pid) process.kill(-vite.pid, "SIGTERM");
        } catch (error) {
          log("stopping vite failed", error);
        }
      }, 1500);
    });
  }
}

/*===== Agent (dsh) =====*/

/**
 * The model and thinking level a runtime runs on. dsh fixes both when the runtime starts (`initialize`).
 * @typedef {{ model: string, effort: string | undefined }} AgentConfig
 */

/** @type {DeepSeekHarness | null} */
let harness = null;
/** What the running runtime was started with. @type {AgentConfig | null} */
let running = null;
/** @type {import("@deepseek-ai/dsh-sdk-client").HarnessSession | null} */
let session = null;
/** `restoring` while a restore runs (Versions): a prompt waits for it as for a turn. @type {"idle" | "starting" | "running" | "restoring"} */
let agent = "idle";
/** Set by `/stop`, so the turn's failure is reported as stopped rather than as an error. */
let stopping = false;

/**
 * The running runtime and the chat's session, started on first use. The session id is the chat id, so after a box
 * restart dsh resumes the same conversation from its home on the volume. A runtime on another model or thinking level
 * is closed first and a new one resumes the session, so a change carries the conversation on.
 * @param {AgentConfig} config
 */
async function ensureSession(config) {
  if (harness && session && running?.model === config.model && running.effort === config.effort) return session;
  if (harness) {
    log("switching to", config.model, config.effort ?? "default effort");
    await closeHarness();
  }
  const instance = new DeepSeekHarness({
    profile: "sdk",
    patches: [PATCH],
    dshHome: DSH_HOME,
    cwd: REPO,
    processCwd: REPO,
    provider: "deepseek-official",
    model: config.model,
    reasoningEffort: /** @type {"off" | "low" | "high" | "max" | undefined} */ (config.effort),
    // Docker is the boundary: inside the box every operation is allowed, so the agent never waits on a person.
    approvalRequests: true,
    env: agentEnv(),
    initializeTimeoutMs: 60_000,
  });
  instance.client.start();
  instance.client.onRequest(async (method) => {
    if (method === "approval/request") return { outcome: "allowed-once" };
    throw new Error(`unsupported request ${method}`);
  });
  await instance.start();
  harness = instance;
  running = config;
  void forwardNotifications(instance);

  try {
    session = await instance.resumeSession(CHAT_ID);
    log("resumed session", CHAT_ID);
  } catch {
    // Never saved yet: a new session with the chat's id.
    session = instance.session(CHAT_ID);
    log("new session", CHAT_ID);
  }
  return session;
}

/**
 * The agent's environment: the box's, without the bridge's secret, with dsh's home as `HOME`, and its own database
 * login as `DATABASE_URL`, which writes page documents only (the supervisor's `agentWritableTables`). The dev server
 * keeps the box's own login.
 */
function agentEnv() {
  const env = { ...process.env, HOME: DSH_HOME, DATABASE_URL: AGENT_DATABASE_URL };
  delete env.BRIDGE_SECRET;
  delete env.AGENT_DATABASE_URL;
  return env;
}

/**
 * Sends every notification of the runtime to the log and the listeners, until the runtime closes.
 * @param {DeepSeekHarness} instance
 */
async function forwardNotifications(instance) {
  try {
    for await (const notification of instance.client.subscribe()) {
      const params = /** @type {{ event?: { type?: string, data?: { source?: { kind?: string } } } }} */ (
        notification.params
      );
      const eventType = notification.method === "session.event" ? params.event?.type : undefined;
      // dsh adds its own context (instructions, time, runtime state) as user messages; only the person's are kept.
      const injected = eventType === "user/message" && params.event?.data?.source?.kind !== "user";
      emit({
        source: "dsh",
        type: notification.method,
        data: notification.params,
        persist: !injected && (eventType === undefined || !UNLOGGED_SESSION_EVENTS.has(eventType)),
      });
    }
  } catch {
    // The runtime closed (Stop, or it crashed): the turn's own promise reports it.
  }
}

/*===== Attachments =====*/

/**
 * A file sent with a prompt. `upload`: the person's file, saved to `UPLOADS` (`data`) so the page can use it.
 * `screenshot`: a picture of the preview, for the model only. `image` is the copy the model sees, when it is one.
 * `mediaId`: the id the photo has in the box's database, for a page's photo field (the app gave it to the box).
 * @typedef {{
 *   id: string,
 *   name: string,
 *   kind: "upload" | "screenshot",
 *   mimeType: string,
 *   data?: string,
 *   image?: { data: string, mimeType: string },
 *   mediaId?: string,
 * }} PromptFile
 */

/**
 * The prompt's files, checked; throws with the reason when one isn't a file the bridge takes.
 * @param {unknown} value
 * @returns {PromptFile[]}
 */
function readFiles(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_FILES) throw new Error("files must be a short list");
  return value.map((item) => {
    const { id, name, kind, mimeType, data, image, mediaId } = item ?? {};
    const ok =
      typeof id === "string" &&
      /^[a-z0-9]{1,32}$/.test(id) &&
      typeof name === "string" &&
      name.length > 0 &&
      (kind === "upload" || kind === "screenshot") &&
      typeof mimeType === "string" &&
      (kind === "upload" ? typeof data === "string" : data === undefined) &&
      (image === undefined ||
        (typeof image?.data === "string" && typeof image?.mimeType === "string" && IMAGE_TYPES.has(image.mimeType))) &&
      (mediaId === undefined || (typeof mediaId === "string" && UUID.test(mediaId)));
    if (!ok) throw new Error("a file is malformed");
    return { id, name, kind, mimeType, data, image, mediaId };
  });
}

/**
 * Saves the uploads to `UPLOADS`, under their names made safe for a URL, never over an earlier file.
 * @param {PromptFile[]} files
 * @returns {Map<string, string>} each saved file's id → its path in the repo.
 */
function saveUploads(files) {
  const saved = new Map();
  const uploads = files.filter((file) => file.kind === "upload" && file.data !== undefined);
  if (uploads.length === 0) return saved;
  mkdirSync(`${REPO}/${UPLOADS}`, { recursive: true });
  for (const file of uploads) {
    const path = `${UPLOADS}/${freeName(file.name)}`;
    writeFileSync(`${REPO}/${path}`, Buffer.from(file.data ?? "", "base64"));
    saved.set(file.id, path);
  }
  return saved;
}

/**
 * Part of a file name with only letters, digits, `_` and `-`: the rest become `-`, none at either end.
 * @param {string} part
 */
function tidy(part) {
  return part
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * `name` as a file name in `UPLOADS` that isn't taken: letters, digits, `_` and `-` around one `.`, then `-2`, `-3`, …
 * before the extension when it is.
 * @param {string} name
 */
function freeName(name) {
  const dot = name.lastIndexOf(".");
  const stem = tidy(dot > 0 ? name.slice(0, dot) : name).slice(0, 60) || "file";
  const extension = dot > 0 ? tidy(name.slice(dot + 1)).slice(0, 10) : "";
  const clean = extension ? `${stem}.${extension}` : stem;
  let candidate = clean;
  for (let count = 2; existsSync(`${REPO}/${UPLOADS}/${candidate}`); count++) {
    candidate = extension ? `${stem}-${count}.${extension}` : `${stem}-${count}`;
  }
  return candidate;
}

/**
 * What the model gets: the person's text, a note about the request (`context`, in a `<request>` tag), a note listing
 * the saved files (in an `<attachments>` tag; the app's transcript leaves both out of the bubble), then the images.
 * @param {{ text: string, files: PromptFile[], saved: Map<string, string>, context?: string }} prompt
 * @returns {string | import("@deepseek-ai/dsh-sdk-client").SdkPromptContentBlock[]}
 */
function promptContent({ text, files, saved, context }) {
  if (files.length === 0 && !context) return text;
  /** @type {import("@deepseek-ai/dsh-sdk-client").SdkPromptContentBlock[]} */
  const blocks = [];
  if (text.trim()) blocks.push({ type: "text", text });
  if (context) blocks.push({ type: "text", text: `<request>\n${context}\n</request>` });
  if (files.length === 0) return blocks;
  const lines = files.map((file) => {
    const path = saved.get(file.id);
    const photo = file.mediaId ? `; as a page's content photo: media id ${file.mediaId}` : "";
    if (path)
      return `- ${path} (the page uses it as /${path.slice("public/".length)})${file.image ? ", shown below" : ""}${photo}`;
    // The person selected it in the preview: it points at what the message is about.
    return `- a screenshot of the part of the page the person means, as the preview shows it now, shown below`;
  });
  const note = [
    "<attachments>",
    "Files that came with this message. Saved ones are in the project; use them as they are and don't delete them.",
    ...lines,
    "</attachments>",
  ].join("\n");
  blocks.push({ type: "text", text: note });
  for (const file of files) {
    if (file.image) blocks.push({ type: "image", data: file.image.data, mimeType: file.image.mimeType });
  }
  return blocks;
}

/*===== Turns =====*/

/**
 * Runs one prompt to the end, then commits what changed, or, for a planning turn, undoes it (Planning). Never throws:
 * failures become events. Its files are saved and listed (`turn.attachments`) before the agent starts, so the chat can
 * show them on the message.
 * @param {{ text: string, files: PromptFile[], context?: string, config: AgentConfig, planning?: boolean }} prompt
 */
async function runTurn({ text, files, context, config, planning }) {
  agent = "starting";
  stopping = false;
  noteActivity();
  if (planning) startPlanning();
  try {
    // A copy request's page first: the agent starts from it, told how it went (New Page).
    if (newPageRun) await newPageRun;
    if (stopping) throw new Error("stopped before the turn started");
    const note = [context, newPageNote(), restoredNote()].filter(Boolean).join("\n\n") || undefined;
    const saved = saveUploads(files);
    if (files.length > 0) {
      emit({
        source: "bridge",
        type: "turn.attachments",
        data: {
          items: files.map((file) => ({
            id: file.id,
            name: file.name,
            kind: file.kind,
            mimeType: file.mimeType,
            path: saved.get(file.id),
          })),
        },
      });
    }
    const current = await ensureSession(config);
    // Stop pressed while the runtime was starting: there was nothing to close yet, so the turn ends here. The runtime
    // stays for the next prompt.
    if (stopping) throw new Error("stopped before the turn started");
    agent = "running";
    const result = await current.run(promptContent({ text, files, saved, context: note }));
    log("turn finished", result.finishReason);
  } catch (error) {
    if (stopping) {
      emit({ source: "bridge", type: "turn.stopped", data: {} });
    } else {
      log("turn failed", error);
      emit({ source: "bridge", type: "bridge.error", data: { message: errorMessage(error) } });
      // A runtime that failed may be unusable; the next prompt starts a fresh one on the same session.
      await closeHarness();
    }
  } finally {
    if (planning) endPlanning();
    else {
      const subject = text.trim() ? text : `attached ${files.map((file) => file.name).join(", ")}`;
      commitTurn(subject);
      await saveVersion({ kind: "turn", subject: subjectOf(subject) });
    }
    agent = "idle";
    stopping = false;
    noteActivity();
  }
}

/*===== Planning =====*/
// A request for something else plans before it builds (docs/studio.md → A Request): until the admin
// agrees, the app marks each message `planning`, and nothing the turn does is kept. The code is put back to where the
// turn started, uncommitted, and `page-doc set` refuses while the turn runs (`PLANNING_FILE`). The admin's attachments
// (`public/uploads/`, untracked until a turn commits them) stay for the turn that builds.

/** Marks a planning turn, with the commit it starts from. */
function startPlanning() {
  try {
    writeFileSync(PLANNING_FILE, git(["rev-parse", "HEAD"]));
  } catch (error) {
    log("marking a planning turn failed", error);
  }
}

/** Puts the code back to where the planning turn started, and ends the mark. */
function endPlanning() {
  const start = existsSync(PLANNING_FILE) ? readFileSync(PLANNING_FILE, "utf8").trim() : "";
  try {
    if (/^[0-9a-f]{40}$/.test(start)) git(["reset", "-q", "--hard", start]);
    git(["clean", "-q", "-f", "-d", "-e", "public/uploads/"]);
  } catch (error) {
    log("undoing a planning turn failed", error);
    emit({
      source: "bridge",
      type: "bridge.error",
      data: { message: `Couldn't undo the plan's turn: ${errorMessage(error)}` },
    });
  }
  rmSync(PLANNING_FILE, { force: true });
}

/** Closes the runtime, ending any turn in progress. dsh has no cancel request, so this is how Stop works. */
async function closeHarness() {
  const instance = harness;
  harness = null;
  session = null;
  running = null;
  await instance?.close().catch((error) => log("close failed", error));
}

/**
 * Commits what the turn changed, if anything, and reports the files. The commit is named after the prompt, or `subject`.
 * @param {string} prompt
 * @param {{ subject?: string }} [options]
 */
function commitTurn(prompt, { subject: given } = {}) {
  try {
    git(["add", "-A"]);
    const files = git(["diff", "--cached", "--name-status"]);
    if (!files) return;
    const turn = Number(git(["rev-list", "--count", "HEAD"]));
    const subject = given ?? subjectOf(prompt);
    git(["commit", "-q", "-m", `turn ${turn}: ${subject}`]);
    emit({
      source: "bridge",
      type: "turn.committed",
      data: {
        sha: git(["rev-parse", "HEAD"]),
        files: files.split("\n").map((line) => {
          const [status = "", ...path] = line.split("\t");
          return { status: status[0], path: path.at(-1) ?? "" };
        }),
      },
    });
  } catch (error) {
    log("commit failed", error);
    emit({
      source: "bridge",
      type: "bridge.error",
      data: { message: `Couldn't save the turn: ${errorMessage(error)}` },
    });
  }
}

/** A message's first line, short: a commit's subject and a version's name. @param {string} text */
function subjectOf(text) {
  return text.split("\n")[0]?.trim().slice(0, 72) || "(no text)";
}

/** @param {unknown} error */
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

/*===== Versions =====*/
// A request can go back to an earlier turn (docs/studio.md → Versions). A version is the code's commit and the page
// text together, saved after each turn that kept its work (and after the copy, turn 0): restoring code alone could
// leave a document its page's schema no longer accepts. The page text is every document that differs from the box's
// first boot (`PAGES_START`), so a page changed only later goes back to its start. Versions live in the box's state,
// not in the repository: a turn that changed only page text has no code to commit, and the PR carries none of it.
// A restore is itself a new version, so restoring the later turn undoes it.

/**
 * One version. `pages` holds each page document that differs from its start, `null` for one no longer stored.
 * @typedef {{
 *   n: number,
 *   sha: string,
 *   kind: "start" | "turn" | "copy" | "restore",
 *   subject: string,
 *   pages: Record<string, unknown>,
 * }} Version
 */

/** @param {number} n @returns {Version | null} */
function readVersion(n) {
  try {
    return JSON.parse(readFileSync(`${VERSIONS_DIR}/${n}.json`, "utf8"));
  } catch {
    return null;
  }
}

/** @returns {Version | null} */
function latestVersion() {
  const numbers = existsSync(VERSIONS_DIR)
    ? readdirSync(VERSIONS_DIR).flatMap((name) => {
        const match = /^(\d+)\.json$/.exec(name);
        return match ? [Number(match[1])] : [];
      })
    : [];
  return numbers.length > 0 ? readVersion(Math.max(...numbers)) : null;
}

/**
 * Runs the page text script with the agent's login, which writes page documents only (`agentEnv`).
 * @param {string[]} args
 */
function pageVersions(args) {
  return promisify(execFile)(`${REPO}/node_modules/.bin/tsx`, [PAGE_VERSIONS, ...args], {
    cwd: REPO,
    env: agentEnv(),
    timeout: 60_000,
  });
}

/** Saves run one at a time: the first boot's and a turn's would otherwise number the same version. */
let versionQueue = Promise.resolve();

/**
 * Saves the code's commit and the page text as a new version, and reports it (`version.saved`), unless both are as
 * the latest version has them. Never throws: a version that couldn't be saved is only one the chat can't go back to.
 * @param {{ kind: Version["kind"], subject: string }} options
 * @returns {Promise<Version | null>} the new version, or the latest when nothing changed
 */
function saveVersion(options) {
  const run = versionQueue.then(() => saveVersionNow(options));
  versionQueue = run.then(() => undefined);
  return run;
}

/** @param {{ kind: Version["kind"], subject: string }} options */
async function saveVersionNow({ kind, subject }) {
  try {
    mkdirSync(VERSIONS_DIR, { recursive: true });
    // On first boot, before the agent writes anything; a no-op once it's there.
    await pageVersions(["start", PAGES_START]);
    const out = `${VERSIONS_DIR}/pages.tmp.json`;
    await pageVersions(["save", PAGES_START, out]);
    const pages = JSON.parse(readFileSync(out, "utf8"));
    rmSync(out, { force: true });
    const sha = git(["rev-parse", "HEAD"]);
    const latest = latestVersion();
    if (latest && latest.sha === sha && JSON.stringify(latest.pages) === JSON.stringify(pages)) return latest;
    /** @type {Version} */
    const version = { n: (latest?.n ?? -1) + 1, sha, kind, subject, pages };
    writeFileSync(`${VERSIONS_DIR}/${version.n}.json`, `${JSON.stringify(version)}\n`);
    emit({ source: "bridge", type: "version.saved", data: { version: version.n, sha, kind } });
    return version;
  } catch (error) {
    log("saving a version failed", error);
    emit({
      source: "bridge",
      type: "bridge.notice",
      data: { message: `Couldn't save this version: ${errorMessage(error)}` },
    });
    return null;
  }
}

/**
 * Puts the request back as version `n` left it: the tracked files to its commit, every page document to its text (or
 * its start's), then commits that as a new version. The documents are checked against the restored code first; when
 * one fails, the files go back too and nothing changed.
 * @param {Version} version
 * @returns {Promise<Version | null>} the restore's own version
 * @throws when the restore failed; the request is then as it was
 */
async function restoreVersion(version) {
  agent = "restoring";
  noteActivity();
  const before = git(["rev-parse", "HEAD"]);
  try {
    // Changed files go back, files added since are removed, untracked ones (the admin's new uploads) stay.
    git(["read-tree", "-u", "--reset", version.sha]);
    try {
      await pageVersions(["restore", PAGES_START, `${VERSIONS_DIR}/${version.n}.json`]);
    } catch (error) {
      git(["read-tree", "-u", "--reset", before]);
      const output = /** @type {{ stderr?: string }} */ (error);
      throw new Error(output.stderr?.trim() || errorMessage(error), { cause: error });
    }
    git(["add", "-A"]);
    if (git(["diff", "--cached", "--name-only"])) git(["commit", "-q", "-m", `restore: back to "${version.subject}"`]);
    const saved = await saveVersion({ kind: "restore", subject: version.subject });
    writeFileSync(RESTORED_FILE, `${JSON.stringify({ subject: version.subject, told: false })}\n`);
    emit({ source: "bridge", type: "version.restored", data: { to: version.n, version: saved?.n ?? null } });
    log(`restored version ${version.n}`);
    return saved;
  } finally {
    agent = "idle";
    noteActivity();
  }
}

/**
 * What the agent is told with its next message after a restore, once: its session still remembers the undone work,
 * and an agent editing from memory would bring it back piecemeal (AGENTS.md → The Box).
 */
function restoredNote() {
  /** @type {{ subject: string, told: boolean } | null} */
  let state = null;
  try {
    state = JSON.parse(readFileSync(RESTORED_FILE, "utf8"));
  } catch {
    return undefined;
  }
  if (!state || state.told) return undefined;
  writeFileSync(RESTORED_FILE, `${JSON.stringify({ ...state, told: true })}\n`);
  return [
    `Since your last turn, the admin went back to an earlier version of this request: the code and the page documents`,
    `are now as they were after the message "${state.subject}", and everything done after it is undone. Don't trust`,
    `what you remember of the files or the documents: read them again (\`page-doc get\`) before you change them.`,
  ].join(" ");
}

/*===== New Page =====*/
// A copy request's page, made before the agent's first turn (docs/studio.md → A Request): the
// repository's own `pnpm new-page` (src/lib/new-page/), run in the clone, so it always matches the files it edits. It
// is the chat's turn 0, committed like a turn. The app asks for it as soon as the admin chooses the copy, and again
// until the box answers; the copy is made once.

/**
 * Where the copy stands, kept in `NEW_PAGE_FILE` so a box started again knows.
 * `pages` and `leftovers` are what `new-page` reported, `listed` what `page-doc links` says of the page copied (where
 * it's listed by hand, the texts that count its group); `told` is set once the agent has had them.
 * @typedef {{
 *   status: "making" | "made" | "failed",
 *   like: string,
 *   path: string,
 *   message?: string,
 *   pages?: { id: string, path: string }[],
 *   leftovers?: string[],
 *   listed?: string,
 *   told?: boolean,
 * }} NewPageState
 */

/** @returns {NewPageState | null} */
function readNewPageState() {
  try {
    return JSON.parse(readFileSync(NEW_PAGE_FILE, "utf8"));
  } catch {
    return null;
  }
}

/** @param {NewPageState} state */
function writeNewPageState(state) {
  writeFileSync(NEW_PAGE_FILE, `${JSON.stringify(state)}\n`);
  return state;
}

/** The copy while it runs: the first prompt waits for it. @type {Promise<void> | null} */
let newPageRun = null;

/** Puts the clone back as its last commit left it: a half-made page would break the dev server for the whole chat. */
function undoUncommitted() {
  try {
    git(["reset", "-q", "--hard", "HEAD"]);
    git(["clean", "-q", "-f", "-d"]);
  } catch (error) {
    log("undoing a failed copy failed", error);
  }
}

/**
 * Makes the page: runs `pnpm new-page`, commits it as turn 0 and reports it (`page.made`), or undoes it and says why
 * (`page.failed`). The dev server restarts on its own: the copy adds a route (`watchStartFiles`).
 * @param {{ like: string, path: string, name: { fa: string, en: string } }} target
 */
async function makeNewPage({ like, path, name }) {
  writeNewPageState({ status: "making", like, path });
  emit({ source: "bridge", type: "page.making", data: { like, path } });
  // The repository's script, without the bridge's secrets.
  const env = { ...process.env, FORCE_COLOR: "0" };
  delete env.BRIDGE_SECRET;
  delete env.AGENT_DATABASE_URL;
  const args = ["-s", "new-page", "--like", like, "--path", path, "--name", name.fa, "--name-en", name.en];
  /** @type {{ pages?: { id: string, path: string }[], leftovers?: string[], error?: string } | null} */
  let result = null;
  let failure = "";
  try {
    const { stdout } = await promisify(execFile)("pnpm", args, { cwd: REPO, env, timeout: NEW_PAGE_TIMEOUT_MS });
    result = lastJsonLine(stdout);
  } catch (error) {
    const output = /** @type {{ stdout?: string, stderr?: string }} */ (error);
    result = lastJsonLine(output.stdout ?? "");
    failure = result?.error ?? (output.stderr || errorMessage(error)).slice(-500);
  }
  if (failure || !result?.pages) {
    log("the copy failed", failure);
    undoUncommitted();
    const message = failure || "new-page printed no result";
    writeNewPageState({ status: "failed", like, path, message });
    emit({ source: "bridge", type: "page.failed", data: { like, path, message } });
    return;
  }
  // The map of where pages are listed counts each page's files, so a copy makes it stale; rebuilt with the copy, its
  // own check (page-links.test.ts) stays green. A failure leaves the map to the agent (AGENTS.md → Code).
  try {
    await promisify(execFile)("pnpm", ["-s", "page-links"], { cwd: REPO, env, timeout: NEW_PAGE_TIMEOUT_MS });
  } catch (error) {
    log("pnpm page-links failed", error);
  }
  const subject = `new page ${path} (copied from ${like})`;
  commitTurn("", { subject });
  await saveVersion({ kind: "copy", subject });
  const listed = await pageLinks(like);
  writeNewPageState({ status: "made", like, path, pages: result.pages, leftovers: result.leftovers ?? [], listed });
  emit({
    source: "bridge",
    type: "page.made",
    data: { like, path, pages: result.pages, leftovers: result.leftovers ?? [] },
  });
}

/**
 * Where a page is listed by hand and which texts count its group, from `page-doc links` (src/lib/page-links/) with the
 * live documents, so a copy's note can say where its siblings are listed: round 10's agent couldn't know which pages
 * list an office by hand, and said it was listed where it wasn't. Empty when it can't be read; the note goes without.
 * @param {string} id
 */
async function pageLinks(id) {
  try {
    const { stdout } = await promisify(execFile)("page-doc", ["links", id], {
      cwd: REPO,
      env: agentEnv(),
      timeout: NEW_PAGE_TIMEOUT_MS,
    });
    return stdout.trim();
  } catch (error) {
    log("page-doc links failed", error);
    return "";
  }
}

/**
 * What the agent is told of the copy with a message, after the request's own note: what the studio made and what's
 * left (in full with the first message after it; `told` then), or that it failed and the page is the agent's to make.
 * Nothing for a chat that isn't a copy. In English, like the agent's rules (`box/agents/AGENTS.md` → A Copied Page).
 */
function newPageNote() {
  const state = readNewPageState();
  if (!state || state.status === "making") return undefined;
  if (state.status === "failed") {
    return [
      `The studio couldn't make this page itself (${state.message ?? "no reason given"}). Make it from ${state.like}`,
      `as a new page in its group is made (docs/frontend/pages.md → Groups), at ${state.path} with those names.`,
    ].join(" ");
  }
  const ids = (state.pages ?? []).map((made) => `\`${made.id}\` (${made.path})`).join(", ");
  if (state.told) return `The studio made the page as a copy of ${state.like} before your first turn: ${ids}.`;
  writeNewPageState({ ...state, told: true });
  const leftovers = state.leftovers ?? [];
  return [
    `The studio has already made the page, before your first turn (commit "new page ${state.path}"): ${ids}, each a`,
    `copy of ${state.like}'s route slice and document file, with its route line, registry entry, content store entry`,
    `and name messages in both languages. It works and passes the checks as it is: don't make it again or move it.`,
    `What's left is in AGENTS.md → A Copied Page: its text (its document file's \`initial\`) is still ${state.like}'s,`,
    `as are its registry \`purpose\` and description messages, and these lines still name ${state.like}:`,
    ...(leftovers.length ? leftovers.map((line) => `- ${line}`) : ["- (none)"]),
    ...(state.listed
      ? [
          "",
          `Where ${state.like} is listed (\`page-doc links ${state.like}\`). The new page is in none of the places it's`,
          `listed by hand: add it where the admin asks (AGENTS.md → A Copied Page → 4).`,
          // describeLinks (src/lib/page-links/page-links.ts) says so when none does.
          state.listed.includes("No text counts")
            ? `No text counts its group, so there's no number to correct.`
            : `Each text below that counts its group still says the old number: correct it.`,
          `Check each change with \`look\`, and name each in your answer.`,
          "",
          state.listed,
        ]
      : []),
  ].join("\n");
}

/**
 * Starts the copy unless it ran or runs already.
 * @param {{ like: string, path: string, name: { fa: string, en: string } }} target
 */
function startNewPage(target) {
  if (newPageRun || readNewPageState()) return;
  newPageRun = makeNewPage(target)
    .catch((error) => log("the copy failed", error))
    .finally(() => {
      newPageRun = null;
    });
}

/**
 * The last line of `text` that is a JSON object, or `null`.
 * @param {string} text
 */
function lastJsonLine(text) {
  const line = text
    .trim()
    .split("\n")
    .findLast((one) => one.startsWith("{"));
  try {
    return line ? JSON.parse(line) : null;
  } catch {
    return null;
  }
}

/** @param {unknown} value */
function isName(value) {
  return typeof value === "string" && value.trim() !== "" && value.length <= 100;
}

/**
 * The copy's target from a request body, checked; throws with the reason when it isn't one.
 * @param {Record<string, unknown>} body
 */
function readNewPageTarget(body) {
  const { like, path, name } = body;
  const names = /** @type {{ fa?: unknown, en?: unknown }} */ (name ?? {});
  if (typeof like !== "string" || !/^[a-z0-9-]{1,80}$/.test(like)) throw new Error("like is a page id");
  if (typeof path !== "string" || path.length > 100 || !NEW_PAGE_PATH.test(path))
    throw new Error("path is a plain path");
  if (!isName(names.fa) || !isName(names.en)) throw new Error("name is { fa, en }");
  return { like, path, name: { fa: String(names.fa), en: String(names.en) } };
}

/*===== look --person =====*/
// The `look` skill's `--person` (look.mjs) asks for the page as the person's browser shows it: the request goes out as
// a live `look.request` event, the app has the person's open chat tab draw the page, and posts the result back to
// `/look/<id>`. One at a time.

/**
 * What `look --person` gets: the screenshots (base64 PNGs) and what the person's browser saw, or why there are none.
 * @typedef {{ shots?: { label: string, data: string }[], report?: Record<string, unknown>, error?: string }} LookResult
 */

/** The request waiting for the person's browser. @type {{ id: string, resolve: (result: LookResult) => void } | null} */
let pendingLook = null;

/**
 * Asks the person's browser for the page, and waits for its answer (or `LOOK_TIMEOUT_MS`).
 * @param {{ device: string, path: string, at?: string }} request
 * @returns {Promise<LookResult>}
 */
function lookInPersonBrowser(request) {
  // Nobody reads the events, so nobody would hear the request: the app isn't running.
  if (listeners.size === 0) return Promise.resolve({ error: "The app isn't connected to this sandbox right now." });
  const id = randomBytes(6).toString("hex");
  return new Promise((resolve) => {
    const timer = setTimeout(
      () => finishLook({ id, result: { error: "The person's browser didn't answer in time." } }),
      LOOK_TIMEOUT_MS,
    );
    pendingLook = {
      id,
      resolve: (result) => {
        clearTimeout(timer);
        resolve(result);
      },
    };
    emit({ source: "bridge", type: "look.request", data: { id, ...request }, persist: false });
  });
}

/**
 * Hands the answer to the waiting request. @returns {boolean} whether one with this id was waiting: a second open tab
 * answers too, after the first.
 * @param {{ id: string, result: LookResult }} input
 */
function finishLook({ id, result }) {
  if (pendingLook?.id !== id) return false;
  const { resolve } = pendingLook;
  pendingLook = null;
  resolve(result);
  return true;
}

/**
 * The app's answer, loosely checked: it comes from the person's browser through the app.
 * @param {Record<string, unknown>} body
 * @returns {LookResult}
 */
function readLookResult(body) {
  if (typeof body.error === "string") return { error: body.error.slice(0, 500) };
  const shots = Array.isArray(body.shots)
    ? body.shots
        .filter((shot) => typeof shot?.label === "string" && typeof shot?.data === "string")
        .map((shot) => ({ label: String(shot.label).slice(0, 200), data: String(shot.data) }))
    : [];
  const report =
    body.report && typeof body.report === "object" ? /** @type {Record<string, unknown>} */ (body.report) : {};
  return { shots, report };
}

/**
 * Whether a request comes from inside the box: `look --person`, run by the agent, which doesn't have the chat's secret.
 * The gateway reaches the bridge over the box's network, never over loopback.
 * @param {import("node:http").IncomingMessage} request
 */
function fromInsideBox(request) {
  const address = request.socket.remoteAddress ?? "";
  return address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
}

/*===== HTTP API =====*/

/**
 * Whether the request carries the chat's secret. Every route needs it: the gateway lets any box reach any bridge.
 * @param {import("node:http").IncomingMessage} request
 */
function authorized(request) {
  const given = Buffer.from(String(request.headers["x-bridge-secret"] ?? ""));
  return given.length === BRIDGE_SECRET.length && timingSafeEqual(given, BRIDGE_SECRET);
}

/**
 * @param {import("node:http").ServerResponse} response
 * @param {number} status
 * @param {unknown} body
 */
function sendJson(response, status, body) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

/**
 * Reads a JSON body of at most `limit` bytes.
 * @param {import("node:http").IncomingMessage} request
 * @param {number} [limit]
 * @returns {Promise<Record<string, unknown>>}
 */
async function readJson(request, limit = MAX_BODY_BYTES) {
  /** @type {Buffer[]} */
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new Error("body too large");
    chunks.push(chunk);
  }
  return size > 0 ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://bridge");

  /*------ look --person, from inside the box ------*/
  // The one route without the secret, and only over loopback: all it can do is ask the person's browser for the page.
  if (request.method === "POST" && url.pathname === "/look" && fromInsideBox(request)) {
    try {
      const { device = "desktop", path = "/", at } = await readJson(request);
      if (typeof device !== "string" || !LOOK_DEVICES.has(device)) {
        return sendJson(response, 400, { error: "device is desktop, tablet or phone" });
      }
      if (typeof path !== "string" || !path.startsWith("/") || path.length > 500) {
        return sendJson(response, 400, { error: "path is a route like /about" });
      }
      if (at !== undefined && (typeof at !== "string" || at.length > 300)) {
        return sendJson(response, 400, { error: "at is a selector" });
      }
      if (pendingLook) return sendJson(response, 409, { error: "another look --person is still running" });
      return sendJson(response, 200, await lookInPersonBrowser({ device, path, at }));
    } catch (error) {
      return sendJson(response, 400, { error: errorMessage(error) });
    }
  }

  if (!authorized(request)) return sendJson(response, 401, { error: "unauthorized" });

  try {
    /*------ Health ------*/
    if (request.method === "GET" && url.pathname === "/health") {
      return sendJson(response, 200, {
        agent,
        // What the runtime runs on, once one has started.
        model: running?.model,
        effort: running?.effort,
        preview: preview?.status ?? "starting",
        previewError: preview?.error,
        lastN,
      });
    }

    /*------ Prompt ------*/
    if (request.method === "POST" && url.pathname === "/prompt") {
      const {
        text,
        model,
        effort,
        files: rawFiles,
        context,
        newPage,
        planning,
      } = await readJson(request, MAX_PROMPT_BYTES);
      const files = readFiles(rawFiles);
      if (typeof text !== "string" || (!text.trim() && files.length === 0)) {
        return sendJson(response, 400, { error: "text or files are required" });
      }
      if (model !== undefined && (typeof model !== "string" || !/^[a-z0-9.-]{1,64}$/.test(model))) {
        return sendJson(response, 400, { error: "model is not a model id" });
      }
      if (effort !== undefined && (typeof effort !== "string" || !EFFORTS.has(effort))) {
        return sendJson(response, 400, { error: "effort is not a thinking level" });
      }
      if (context !== undefined && (typeof context !== "string" || context.length > MAX_CONTEXT_CHARS)) {
        return sendJson(response, 400, { error: "context is not a short text" });
      }
      // A copy request's message carries its page too, in case it reached the box before the app's own ask (New Page).
      const target = newPage === undefined ? null : readNewPageTarget(/** @type {Record<string, unknown>} */ (newPage));
      if (agent !== "idle") return sendJson(response, 409, { error: "a turn is running" });
      if (target) startNewPage(target);
      void runTurn({
        text,
        files,
        context: context || undefined,
        config: { model: model ?? MODEL, effort },
        planning: planning === true,
      });
      return sendJson(response, 202, { accepted: true });
    }

    /*------ New Page ------*/
    // Answers at once; the copy reports itself in events. Asked again, it answers with how far it got.
    if (request.method === "POST" && url.pathname === "/new-page") {
      const target = readNewPageTarget(await readJson(request));
      const known = readNewPageState();
      if (known) return sendJson(response, 200, known);
      if (agent !== "idle") return sendJson(response, 409, { error: "a turn is running" });
      startNewPage(target);
      return sendJson(response, 202, { status: "making" });
    }

    /*------ Restore ------*/
    // Answers once the restore is done: it takes a few seconds (two short scripts and a commit).
    if (request.method === "POST" && url.pathname === "/restore") {
      const { version: n } = await readJson(request);
      if (typeof n !== "number" || !Number.isInteger(n) || n < 0) {
        return sendJson(response, 400, { error: "version is a version number" });
      }
      const version = readVersion(n);
      if (!version) return sendJson(response, 404, { error: "no such version" });
      if (agent !== "idle") return sendJson(response, 409, { error: "a turn is running" });
      try {
        const saved = await restoreVersion(version);
        return sendJson(response, 200, { version: saved?.n ?? null });
      } catch (error) {
        log("restoring failed", error);
        return sendJson(response, 500, { error: errorMessage(error) });
      }
    }

    /*------ Stop ------*/
    if (request.method === "POST" && url.pathname === "/stop") {
      if (agent === "idle") return sendJson(response, 200, { stopped: false });
      stopping = true;
      await closeHarness();
      return sendJson(response, 200, { stopped: true });
    }

    /*------ Events ------*/
    if (request.method === "GET" && url.pathname === "/events") {
      const after = Number(url.searchParams.get("after") ?? 0) || 0;
      response.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
        connection: "keep-alive",
      });
      /** @param {BridgeEvent} event */
      const send = (event) => response.write(`data: ${JSON.stringify(event)}\n\n`);
      // Read and subscribe in the same tick: an event emitted in between can't be lost or sent twice.
      for (const event of eventsAfter(after)) send(event);
      listeners.add(send);
      noteActivity();
      // A comment now and then keeps proxies from closing a quiet stream.
      const heartbeat = setInterval(() => response.write(": keep-alive\n\n"), 15_000);
      request.on("close", () => {
        listeners.delete(send);
        clearInterval(heartbeat);
        noteActivity();
      });
      return;
    }

    /*------ look --person: the Answer ------*/
    const look = /^\/look\/([a-f0-9]{12})$/.exec(url.pathname);
    if (request.method === "POST" && look) {
      const result = readLookResult(await readJson(request, MAX_LOOK_BYTES));
      const taken = finishLook({ id: look[1], result });
      return sendJson(response, taken ? 200 : 404, taken ? { taken: true } : { error: "no such look waiting" });
    }

    sendJson(response, 404, { error: "not found" });
  } catch (error) {
    sendJson(response, 400, { error: errorMessage(error) });
  }
});

/*===== Idle Stop =====*/
// A box stops itself once the agent is idle and nobody has read its events for `BOX_IDLE_MINUTES`; the supervisor
// deletes it a day later (tools/agent-supervisor/README.md). The prototype's app also stopped idle boxes itself.

/** When the agent last worked or a reader came or went. */
let quietSince = Date.now();

function noteActivity() {
  quietSince = Date.now();
}

setInterval(() => {
  if (agent !== "idle" || listeners.size > 0 || Date.now() - quietSince < IDLE_STOP_MS) return;
  log("idle with nobody connected; stopping");
  void shutdown();
}, 30_000).unref();

/*===== Start =====*/

mkdirSync(DSH_HOME, { recursive: true });
if (loadLog()) reportCutTurn();
// First thing, before the code is checked out: until now the chat's last word on the preview is the previous run's
// "ready", and a page loaded on it would get the gateway's error while Vite isn't up.
setPreview({ status: "starting" });
setUpRepo();
// A copy cut off by the box stopping is undone, not finished: the chat carries on as if it had failed.
if (readNewPageState()?.status === "making") {
  undoUncommitted();
  const { like = "", path = "" } = readNewPageState() ?? {};
  const message = "The sandbox stopped while the page was being made.";
  writeNewPageState({ status: "failed", like, path, message });
  emit({ source: "bridge", type: "page.failed", data: { like, path, message } });
}
// A planning turn cut off by the box stopping is undone as it would have been at its end.
if (existsSync(PLANNING_FILE)) endPlanning();
if (!packagesMatch()) {
  emit({
    source: "bridge",
    type: "bridge.notice",
    data: { message: "This box's packages are from another lockfile than main's: build the box image again." },
  });
}
// The first version, before the agent's first turn: it keeps the page text as the box started (Versions).
if (!latestVersion()) void saveVersion({ kind: "start", subject: "" });
generateFiles();
startVite();
watchStartFiles();
server.listen(PORT, "0.0.0.0", () => log(`listening on ${PORT} for chat ${CHAT_ID}`));

/** Closes dsh cleanly on `docker stop`, so its session log is flushed. */
async function shutdown() {
  log("shutting down");
  server.close();
  await closeHarness();
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown());
process.on("SIGINT", () => void shutdown());
