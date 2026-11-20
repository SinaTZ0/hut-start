import type { MessageAttachment } from "#/orpc/studio/attachments";
import type { BoxEvent } from "#/orpc/studio/contract";
import { splitPlan, type StudioPlan } from "#/orpc/studio/plan";
import { m } from "#/paraglide/messages";

/*===== Transcript =====*/
// Ported from the prototype (`../sdk-page-builder/src/chat/mapper.ts`). Turns a request's events (as `studio.watch`
// sends them) into what the chat shows. The page keeps the raw events and maps them again on each new one; the server
// sends events only. Runs in render, so its step summaries are messages in the page's language.
//
// dsh's events are read loosely: dsh is pre-release, so a field that's missing or shaped differently is skipped
// rather than trusted.

export type StepStatus = "running" | "done" | "failed";

/** One thing the agent did: a tool call, or a subagent it started. */
export type Step = {
  kind: "step";
  id: string;
  /** The tool's name, e.g. `bash`, `edit`, `subagent`. */
  tool: string;
  /** What it did, in a few words: a file, a command, the bash call's own description. */
  summary: string;
  status: StepStatus;
  /** The tool's output, cut short; shown when the step is opened. */
  output?: string;
  /** A `page-doc set`: it saves a page's content in the box's database, which the preview shows once reloaded. */
  savesContent?: true;
};

/** The agent's text; `plan` when it ended with a plan for something else (`studio-plan`), taken out of `text`. */
export type AnswerText = { kind: "text"; id: string; text: string; plan?: StudioPlan };

/** The admin went back to the version a turn left (`bridge.mjs` → Versions); `prompt` is that turn's message. */
export type Restored = { id: string; prompt: string };

export type AnswerItem = AnswerText | { kind: "reasoning"; id: string; text: string } | Step;

export type Todo = { content: string; status: "pending" | "in_progress" | "completed" };

export type ChangedFile = { status: string; path: string };

/**
 * How a turn ended. `reason` is dsh's (`completed`, `aborted`, `error`, `max-tokens`, …), the bridge's `stopped`, or
 * `box-stopped` when the box stopped mid-turn.
 */
export type TurnEnd = { reason: string; message?: string };

/** The model request failed and dsh is waiting to try again: `attempt` of `max`, after `message`. */
export type TurnRetry = { attempt: number; max: number; message?: string };

/** A message and everything the agent did to answer it. */
export type Turn = {
  id: string;
  /** The person's text; empty when they sent only files. */
  prompt: string;
  /** The files sent with it. */
  attachments: MessageAttachment[];
  items: AnswerItem[];
  /** The agent's todo list as it last wrote it, `null` when it made none. */
  todos: Todo[] | null;
  /** What the turn's commit changed, `null` until it's committed (or when nothing changed). */
  files: ChangedFile[] | null;
  /**
   * The version the turn left, code and page text (`bridge.mjs` → Versions): what "Restore to here" goes back to.
   * `null` until it's saved, and for a turn that changed nothing.
   */
  version: number | null;
  /** Restores the admin made after this turn, before the next message: shown below its answer. */
  restores: Restored[];
  end: TurnEnd | null;
  /** Set while dsh retries a failed model request; cleared once the model answers or the turn ends. */
  retry: TurnRetry | null;
};

export type PreviewState = { status: "starting" | "ready" | "error"; error?: string };

export type Transcript = {
  turns: Turn[];
  /** A turn is running in the box. */
  running: boolean;
  /** The page's dev server, `null` before the box has said. */
  preview: PreviewState | null;
  /** Something the admin should know about the chat as a whole: the tripwire blocked it. */
  blocked: boolean;
  /** The last stored event's `n`: where a reconnect resumes. */
  lastN: number;
  /**
   * How many content saves have succeeded (`Step.savesContent`). A file the agent changes reaches the preview by
   * itself (HMR); a page's content doesn't, so the preview reloads when this goes up.
   */
  contentSaves: number;
  /**
   * The page the agent last looked at (`look.mjs --path`), as a path without its query or `/en`: where the preview
   * goes, so a new page the agent builds is shown instead of the home page. Null until it looks at one.
   */
  agentPath: string | null;
  /**
   * A copy request's page as the box makes it before the agent's first turn (`bridge.mjs` → New Page): being made, made
   * (a copy so far), failed (the agent makes it), or built on (the agent has changed it since). Null for any other
   * request, and until the box starts on it.
   */
  newPage: "making" | "made" | "failed" | "built" | null;
  /** The text item holding the newest plan (`AnswerText.plan`): the one the admin can agree to. Null with none. */
  lastPlanId: string | null;
  /**
   * The version the request is at now: the latest saved, or the one restored. A turn whose version this is has
   * nothing to restore. Null before the box has saved one.
   */
  at: number | null;
};

/*===== Building =====*/

/** Output shown per step at most; the agent's own copy is complete. */
const OUTPUT_LIMIT = 4000;

/**
 * The transcript from a request's events, oldest first. `sessionId` is the agent's own session, named after its box;
 * events of other sessions (the helpers it starts) are skipped.
 */
export function buildTranscript({
  sessionId,
  events,
}: {
  sessionId: string | null;
  events: readonly BoxEvent[];
}): Transcript {
  const transcript: Transcript = {
    turns: [],
    running: false,
    preview: null,
    blocked: false,
    lastN: 0,
    contentSaves: 0,
    agentPath: null,
    newPage: null,
    lastPlanId: null,
    at: null,
  };
  const steps = new Map<string, Step>();
  const current = () => transcript.turns.at(-1);
  // Listed by the bridge just before the message they came with reaches dsh.
  let attachments: MessageAttachment[] = [];

  for (const event of events) {
    if (!event.live) transcript.lastN = Math.max(transcript.lastN, event.n);
    const data = asRecord(event.data);

    /*------ The Bridge ------*/
    if (event.source === "bridge") {
      switch (event.type) {
        case "preview.status":
          transcript.preview = { status: previewStatus(data.status), error: asString(data.error) };
          break;
        case "page.making":
          transcript.newPage = "making";
          break;
        case "page.made":
          transcript.newPage = "made";
          // The preview goes to it, as it goes to a page the agent looks at.
          transcript.agentPath = asString(data.path) ?? transcript.agentPath;
          break;
        case "page.failed":
          transcript.newPage = "failed";
          break;
        case "turn.committed": {
          const turn = current();
          // The copy itself is committed outside any turn; one of the agent's after it builds on it.
          if (turn && transcript.newPage === "made") transcript.newPage = "built";
          if (turn)
            turn.files = asArray(data.files).map((file) => ({
              status: asString(asRecord(file).status) ?? "M",
              path: asString(asRecord(file).path) ?? "",
            }));
          break;
        }
        case "version.saved": {
          const version = asNumber(data.version);
          if (version === undefined) break;
          transcript.at = version;
          // A copy's or a restore's version belongs to no turn: the copy can come after a plan was agreed to.
          const turn = current();
          if (turn && data.kind === "turn") turn.version = version;
          break;
        }
        case "version.restored": {
          const to = asNumber(data.to);
          const turn = current();
          if (to === undefined || !turn) break;
          transcript.at = to;
          // Its first line, cut short: the line names the turn, it doesn't repeat it.
          const message = transcript.turns.find((one) => one.version === to)?.prompt.trim() ?? "";
          const line = message.split("\n")[0] ?? "";
          const prompt = line.length > 60 ? `${line.slice(0, 60)}…` : line;
          turn.restores.push({ id: `${event.n}`, prompt });
          // The page text changed in the database: the preview reloads, as after a content save.
          transcript.contentSaves++;
          break;
        }
        case "turn.attachments":
          attachments = asArray(data.items).flatMap((item) => {
            const attachment = readAttachment(item);
            return attachment ? [attachment] : [];
          });
          break;
        case "turn.stopped":
          endTurn({ transcript, steps, end: { reason: "stopped" } });
          attachments = [];
          break;
        case "bridge.error":
          endTurn({ transcript, steps, end: { reason: "error", message: asString(data.message) } });
          // The message never reached dsh when its runtime failed to start.
          attachments = [];
          break;
        case "chat.blocked":
          endTurn({ transcript, steps, end: { reason: "stopped" } });
          transcript.blocked = true;
          break;
        case "box.stopped":
          endTurn({ transcript, steps, end: { reason: "box-stopped" } });
          attachments = [];
          break;
      }
      continue;
    }

    /*------ dsh: Status ------*/
    if (event.type === "session.status") {
      if (data.sessionId === sessionId) transcript.running = data.status === "running";
      continue;
    }
    if (event.type !== "session.event" || data.sessionId !== sessionId) continue;

    /*------ dsh: Session Events ------*/
    const inner = asRecord(data.event);
    const payload = asRecord(inner.data);
    const id = `${event.n}`;
    switch (inner.type) {
      case "user/message": {
        if (asRecord(payload.source).kind !== "user") break;
        transcript.turns.push({
          id,
          prompt: promptOf(payload.content),
          attachments,
          items: [],
          todos: null,
          files: null,
          version: null,
          restores: [],
          end: null,
          retry: null,
        });
        attachments = [];
        break;
      }
      case "assistant/message": {
        const turn = current();
        if (!turn) break;
        turn.retry = null;
        for (const [index, part] of asArray(asRecord(payload.message).content).entries()) {
          const block = asRecord(part);
          const text = asString(block.text)?.trim();
          if (!text) continue;
          if (block.type === "reasoning") turn.items.push({ kind: "reasoning", id: `${id}-${index}`, text });
          if (block.type === "text") {
            const split = splitPlan(text);
            if (split) transcript.lastPlanId = `${id}-${index}`;
            turn.items.push({ kind: "text", id: `${id}-${index}`, text: split?.text ?? text, plan: split?.plan });
          }
        }
        break;
      }
      case "tool/call": {
        const turn = current();
        const callId = asString(payload.callId);
        const tool = asString(payload.name) ?? "tool";
        // The todo list shows as its own checklist.
        if (!turn || !callId || tool === "todo_write") break;
        const args = parseJson(payload.arguments);
        const step: Step = {
          kind: "step",
          id: callId,
          tool,
          summary: summarize({ tool, args }),
          status: "running",
        };
        if (tool === "bash" && /\bpage-doc\s+set\b/.test(asString(args.command) ?? "")) step.savesContent = true;
        if (tool === "bash") transcript.agentPath = lookedAtPath(asString(args.command)) ?? transcript.agentPath;
        steps.set(callId, step);
        turn.items.push(step);
        break;
      }
      case "tool/result": {
        const message = asRecord(payload.message);
        const step = steps.get(asString(message.toolCallId) ?? "");
        if (!step) break;
        const output = textOf(message.content);
        // A shell command that exits non-zero is reported as a result, not an error: it counts as failed here.
        const exitCode = /\[exit code: (\d+)\]\s*$/.exec(output)?.[1];
        step.status = message.isError === true || (exitCode !== undefined && exitCode !== "0") ? "failed" : "done";
        step.output = output.length > OUTPUT_LIMIT ? `${output.slice(0, OUTPUT_LIMIT)}\n…` : output;
        break;
      }
      case "todo/write": {
        const turn = current();
        if (!turn) break;
        turn.todos = asArray(payload.todos).map((todo) => {
          const item = asRecord(todo);
          const status = item.status === "completed" || item.status === "in_progress" ? item.status : "pending";
          return { content: asString(item.content) ?? "", status };
        });
        break;
      }
      case "llm/retry": {
        const turn = current();
        const attempt = asNumber(payload.retry);
        const max = asNumber(payload.maxRetries);
        if (!turn || attempt === undefined || max === undefined) break;
        turn.retry = { attempt, max, message: asString(asRecord(payload.failure).message) };
        break;
      }
      case "turn/end": {
        const reason = asRecord(payload.reason);
        // A failed model request (e.g. DeepSeek's 502s once retries run out) nests its text under `error`.
        const message = asString(reason.message) ?? asString(asRecord(reason.error).message);
        endTurn({ transcript, steps, end: { reason: asString(reason.kind) ?? "completed", message } });
        break;
      }
    }
  }
  for (const step of steps.values()) if (step.savesContent && step.status === "done") transcript.contentSaves += 1;
  return transcript;
}

/**
 * Ends the current turn, unless it has ended already (dsh's `turn/end` and the bridge's `turn.stopped` can both come):
 * steps still running are marked failed, as they won't finish.
 */
function endTurn({ transcript, steps, end }: { transcript: Transcript; steps: Map<string, Step>; end: TurnEnd }) {
  transcript.running = false;
  const turn = transcript.turns.at(-1);
  if (!turn) return;
  turn.retry = null;
  for (const step of steps.values()) if (step.status === "running") step.status = "failed";
  if (turn.end === null || (turn.end.reason === "aborted" && end.reason === "stopped")) turn.end = end;
}

/**
 * The route a `look` command opens (`--path`, quoted or not; `/` without one), in the admin's language: the query
 * (`?edit=true`) and an `/en` prefix are dropped. Undefined when the command isn't a `look`.
 */
function lookedAtPath(command: string | undefined): string | undefined {
  // Run with node: a command that only reads the script isn't a look.
  if (!command || !/\bnode\s+\S*skills\/look\/look\.mjs/.test(command)) return undefined;
  const match = /--path\s+(?:'([^']*)'|"([^"]*)"|(\S+))/.exec(command);
  const route = (match?.[1] ?? match?.[2] ?? match?.[3] ?? "/").split(/[?#]/)[0];
  const path = route.startsWith("/") ? route : `/${route}`;
  return path.replace(/^\/en(?=\/|$)/, "") || "/";
}

/*===== Step Summaries =====*/

/** A few words on what a tool call does, from its arguments, in the page's language. */
function summarize({ tool, args }: { tool: string; args: Record<string, unknown> }): string {
  const file = asString(args.file_path) ?? asString(args.path);
  const command = asString(args.command);
  switch (tool) {
    case "read":
      return file ? m.studio_step_read({ file }) : m.studio_step_read_any();
    case "write":
      return file ? m.studio_step_write({ file }) : m.studio_step_write_any();
    case "edit":
    case "str_replace_editor":
      return file ? m.studio_step_edit({ file }) : m.studio_step_edit_any();
    case "bash": {
      // The `look` skill's screenshot script (tools/agent-supervisor/box/skills/look).
      if (command && /skills\/look\/look\.mjs/.test(command)) {
        const device = /--device\s+(phone|mobile|tablet)/.exec(command)?.[1];
        if (device === "tablet") return m.studio_step_look_tablet();
        return device ? m.studio_step_look_phone() : m.studio_step_look();
      }
      // The agent's own words for the command, in whatever language it wrote them.
      return (
        asString(args.description) ??
        (command ? m.studio_step_run({ command: oneLine(command) }) : m.studio_step_run_any())
      );
    }
    case "read_image":
      return m.studio_step_view_image();
    case "skill":
      return m.studio_step_skill({ name: asString(args.name) ?? "" });
    case "web_search": {
      const queries = asArray(args.queries).map(asString).filter(Boolean);
      return queries.length > 0
        ? m.studio_step_search_web({ queries: oneLine(queries.join("، ")) })
        : m.studio_step_search_web_any();
    }
    case "web_fetch": {
      const url = asString(args.url);
      return url ? m.studio_step_fetch({ url: oneLine(url) }) : m.studio_step_fetch_any();
    }
    case "glob":
      return m.studio_step_find({ pattern: asString(args.pattern) ?? "" });
    case "grep":
      return m.studio_step_search({ pattern: asString(args.pattern) ?? "" });
    case "subagent":
    case "subagent_fork":
      return asString(args.description) ?? m.studio_step_helper();
    default:
      return tool;
  }
}

function oneLine(text: string): string {
  const line = text.trim().split("\n")[0] ?? "";
  return line.length > 60 ? `${line.slice(0, 59)}…` : line;
}

/*===== Loose Reading =====*/

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function previewStatus(value: unknown): PreviewState["status"] {
  return value === "ready" || value === "error" ? value : "starting";
}

/**
 * A user message's text as the person wrote it: without the bridge's notes for the model, `<attachments>` (where the
 * files were saved) and `<request>` (the page a request was opened on).
 */
function promptOf(content: unknown): string {
  return textOf(
    asArray(content).filter((part) => !/^<(attachments|request)>/.test(asString(asRecord(part).text) ?? "")),
  );
}

/** One entry of a `turn.attachments` event, or `undefined` when it isn't one. */
function readAttachment(value: unknown): MessageAttachment | undefined {
  const item = asRecord(value);
  const id = asString(item.id);
  const name = asString(item.name);
  const mimeType = asString(item.mimeType);
  if (!id || !name || !mimeType) return undefined;
  return { id, name, mimeType, path: asString(item.path) };
}

function textOf(content: unknown): string {
  return asArray(content)
    .map((part) => asString(asRecord(part).text) ?? "")
    .filter(Boolean)
    .join("\n");
}

function parseJson(value: unknown): Record<string, unknown> {
  if (typeof value !== "string") return asRecord(value);
  try {
    return asRecord(JSON.parse(value));
  } catch {
    return {};
  }
}
