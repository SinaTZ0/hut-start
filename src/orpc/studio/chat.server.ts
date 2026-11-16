import { randomBytes } from "node:crypto";

import type { Database } from "#/db/client.server";
import { createLogger } from "#/lib/logger.server";
import { ATTACHMENTS, attachmentKind } from "#/orpc/studio/attachments";
import { TITLE_MAX_LENGTH } from "#/orpc/studio/constants";
import type { AttachmentInput, BoxEvent, LookResult } from "#/orpc/studio/contract";
import {
  type AttachmentCopy,
  deleteAttachments,
  findAttachment,
  findChat,
  findEvents,
  insertAttachments,
  nameUntitledChat,
  touchChat,
} from "#/orpc/studio/repository";
import {
  answerLook,
  BridgeError,
  ensureEventStream,
  type PromptFile,
  sendPrompt,
  stopTurn,
  watchEvents,
} from "#/orpc/studio/bridge.server";
import { getBox, startBox, SupervisorError, type SupervisorFailure } from "#/orpc/studio/supervisor.server";

const log = createLogger("studio-chat");

/*===== Outcomes =====*/
type NotFound = { kind: "not-found" };
type Done = { kind: "success" };
/**
 * Why a message wasn't sent: what the supervisor couldn't do; `wrong-state`, the box is being made, failed or gone;
 * `turn-running`, the agent is still answering; `blocked`, the tripwire stopped the request; `submitted`, it's read
 * only.
 */
export type ChatRefusal =
  Exclude<SupervisorFailure, "not-found"> | "wrong-state" | "turn-running" | "blocked" | "submitted";
type Refused = { kind: "refused"; failure: ChatRefusal };
/** A file that can't be sent: `name` and why (`ATTACHMENT_PROBLEMS`). */
type Invalid = { kind: "invalid"; name: string; problem: AttachmentProblem };

/*===== Attachments =====*/

/** Why a file can't be sent; the procedure turns each into a line for the admin. */
export type AttachmentProblem = "type" | "not-image" | "too-large" | "message-too-large";

/** An image's type from its first bytes, or `undefined` for anything but the types the model reads. */
function imageTypeOf(bytes: Uint8Array): string | undefined {
  const starts = (...values: number[]) => values.every((value, index) => bytes[index] === value);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x47, 0x49, 0x46, 0x38)) return "image/gif";
  // RIFF....WEBP
  if (starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return undefined;
}

/** 12 lowercase letters and digits (`ATTACHMENT_ID_PATTERN`). */
function newAttachmentId(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(randomBytes(12), (byte) => alphabet[byte % alphabet.length]).join("");
}

/**
 * Checks a message's files and turns them into what the bridge takes, and the app's copies. The browser checked the
 * same limits, but its checks aren't trusted: an image is known by its bytes.
 */
async function prepareFiles(
  inputs: AttachmentInput[],
): Promise<{ files: PromptFile[]; copies: AttachmentCopy[] } | Invalid> {
  const files: PromptFile[] = [];
  const copies: AttachmentCopy[] = [];
  let total = 0;

  for (const { file, scaled, screenshot } of inputs) {
    const name = file.name.slice(0, 200) || "file";
    const invalid = (problem: AttachmentProblem): Invalid => ({ kind: "invalid", name, problem });
    total += file.size + (scaled?.size ?? 0);
    if (total > ATTACHMENTS.maxMessageBytes) return invalid("message-too-large");
    const kind = attachmentKind(file);
    if (kind === undefined) return invalid("type");
    if (screenshot && kind !== "image") return invalid("not-image");
    const bytes = Buffer.from(await file.arrayBuffer());
    const id = newAttachmentId();

    /*------ Images ------*/
    if (kind === "image") {
      // By its bytes: the browser's type comes from the file's name.
      const mimeType = imageTypeOf(bytes);
      if (!mimeType) return invalid("not-image");
      const modelBytes = scaled ? Buffer.from(await scaled.arrayBuffer()) : bytes;
      const modelType = scaled ? imageTypeOf(modelBytes) : mimeType;
      if (!modelType) return invalid("not-image");
      if (modelBytes.length > ATTACHMENTS.modelImageMaxBytes) return invalid("too-large");
      const image = { data: modelBytes.toString("base64"), mimeType: modelType };
      // A part of the preview is for the model only: the bridge doesn't save it in the clone.
      files.push(
        screenshot
          ? { id, name, kind: "screenshot", mimeType, image }
          : { id, name, kind: "upload", mimeType, data: bytes.toString("base64"), image },
      );
      copies.push({ id, name, mimeType, bytes });
      continue;
    }

    /*------ Other Files ------*/
    const mimeType = file.type || "application/octet-stream";
    files.push({ id, name, kind: "upload", mimeType, data: bytes.toString("base64") });
    copies.push({ id, name, mimeType, bytes });
  }
  return { files, copies };
}

/** The app's copy of a file sent with one of the request's messages. */
export async function readAttachment({
  db,
  id,
  attachmentId,
}: {
  db: Database;
  id: string;
  attachmentId: string;
}): Promise<File | undefined> {
  const copy = await findAttachment({ db, chatId: id, id: attachmentId });
  if (!copy) return undefined;
  // Only images are shown as themselves; anything else downloads as bytes, so an HTML file can't run as a page.
  const type = attachmentKind({ name: copy.name, type: copy.mimeType }) === "image" ? copy.mimeType : undefined;
  return new File([new Uint8Array(copy.bytes)], copy.name, { type: type ?? "application/octet-stream" });
}

/*===== Send =====*/

/** The request's title from its first message: its start, on one line. */
function titleFrom({ text, files }: { text: string; files: PromptFile[] }): string {
  const title = (text || files.map((file) => file.name).join("، ")).replace(/\s+/g, " ").trim();
  return title.length > TITLE_MAX_LENGTH ? `${title.slice(0, TITLE_MAX_LENGTH - 1)}…` : title;
}

/**
 * Starts the request's box when it's stopped, and reads its events. Making one isn't done here: a box still being made,
 * one that failed, and one that's gone take no message.
 */
async function readyBox(boxId: string): Promise<Done | Refused> {
  try {
    const box = await getBox(boxId);
    if (box.state === "stopped") await startBox(boxId);
    return { kind: "success" };
  } catch (error) {
    if (!(error instanceof SupervisorError)) throw error;
    if (error.failure === "not-found") return { kind: "refused", failure: "wrong-state" };
    return { kind: "refused", failure: error.failure };
  }
}

/**
 * Sends one message: starts the request's box if it's stopped, keeps the app's copy of its files, hands the text and
 * files to the agent, and names an untitled request after it. One turn at a time: a message while one runs is refused.
 */
export async function sendMessage({
  db,
  id,
  text,
  files: inputs,
}: {
  db: Database;
  id: string;
  text: string;
  files: AttachmentInput[];
}): Promise<Done | NotFound | Refused | Invalid> {
  const chat = await findChat({ db, id });
  if (!chat) return { kind: "not-found" };
  if (chat.blockedAt) return { kind: "refused", failure: "blocked" };
  if (chat.submittedAt) return { kind: "refused", failure: "submitted" };
  if (!chat.boxId) return { kind: "refused", failure: "wrong-state" };
  const prepared = await prepareFiles(inputs);
  if ("kind" in prepared) return prepared;

  const ready = await readyBox(chat.boxId);
  if (ready.kind === "refused") return ready;
  ensureEventStream({ chatId: id, boxId: chat.boxId });

  // Before the bridge has them: the chat shows them as soon as the box lists the files.
  await insertAttachments({ db, chatId: id, copies: prepared.copies });
  try {
    await sendPrompt({ boxId: chat.boxId, text, files: prepared.files });
  } catch (error) {
    await deleteAttachments({ db, chatId: id, ids: prepared.copies.map((copy) => copy.id) });
    if (!(error instanceof BridgeError)) throw error;
    if (error.status === 409) return { kind: "refused", failure: "turn-running" };
    log.warn({ err: error, chatId: id }, "message not sent");
    return { kind: "refused", failure: "unreachable" };
  }

  if (chat.title === "") await nameUntitledChat({ db, id, title: titleFrom({ text, files: prepared.files }) });
  await touchChat({ db, id });
  return { kind: "success" };
}

/** Stops the request's running turn. Nothing happens when no turn runs. */
export async function stopChatTurn({ db, id }: { db: Database; id: string }): Promise<Done | NotFound | Refused> {
  const chat = await findChat({ db, id });
  if (!chat) return { kind: "not-found" };
  if (!chat.boxId) return { kind: "success" };
  try {
    await stopTurn(chat.boxId);
    return { kind: "success" };
  } catch (error) {
    if (!(error instanceof BridgeError)) throw error;
    // A box that's gone has no turn to stop.
    if (error.status === 404) return { kind: "success" };
    log.warn({ err: error, chatId: id }, "stopping the turn failed");
    return { kind: "refused", failure: "unreachable" };
  }
}

/*===== Watch =====*/

/**
 * The request's events: the stored ones after `after`, a `history.end`, then the live ones as they come, until
 * `signal` aborts. `null` when there is no such request. Opening it reads the box's events, when it has a box.
 */
export async function streamChatEvents({
  db,
  id,
  after,
  signal,
}: {
  db: Database;
  id: string;
  after: number;
  signal: AbortSignal;
}): Promise<AsyncGenerator<BoxEvent> | null> {
  const chat = await findChat({ db, id });
  if (!chat) return null;

  return (async function* () {
    /*------ Live Events, Queued First ------*/
    // Subscribed before the stored events are read, so an event stored in between is in one or the other; the cursor
    // drops the copy.
    const queue: BoxEvent[] = [];
    let wake: (() => void) | null = null;
    const unwatch = watchEvents({
      chatId: id,
      watcher: (event) => {
        queue.push(event);
        wake?.();
      },
    });
    const onAbort = () => wake?.();
    signal.addEventListener("abort", onAbort, { once: true });
    if (chat.boxId && !chat.blockedAt) ensureEventStream({ chatId: id, boxId: chat.boxId });

    try {
      /*------ Stored ------*/
      let cursor = after;
      for (const event of await findEvents({ db, chatId: id, after })) {
        cursor = event.n;
        yield event;
      }
      // Says the stored history is all there, so the page can show the chat whole (and open it at its end).
      yield { n: cursor, at: Date.now(), source: "bridge", type: "history.end", data: {}, live: true };

      /*------ Live ------*/
      while (!signal.aborted) {
        const event = queue.shift();
        if (event === undefined) {
          await new Promise<void>((resolve) => (wake = resolve));
          wake = null;
          continue;
        }
        if (event.live) {
          yield event;
        } else if (event.n > cursor) {
          cursor = event.n;
          yield event;
        }
      }
    } finally {
      unwatch();
      signal.removeEventListener("abort", onAbort);
    }
  })();
}

/*===== look --person =====*/

/**
 * Passes the page as the admin's browser drew it to the box's waiting `look --person`, as the bridge takes it (base64
 * PNGs). `refused` when the box can't be reached.
 */
export async function sendLookResult({
  db,
  id,
  lookId,
  result,
}: {
  db: Database;
  id: string;
  lookId: string;
  result: LookResult;
}): Promise<Done | NotFound | Refused> {
  const chat = await findChat({ db, id });
  if (!chat?.boxId) return { kind: "not-found" };
  const answer =
    "error" in result
      ? result
      : {
          report: result.report,
          shots: await Promise.all(
            result.shots.map(async ({ label, file }) => ({
              label,
              data: Buffer.from(await file.arrayBuffer()).toString("base64"),
            })),
          ),
        };
  try {
    await answerLook({ boxId: chat.boxId, id: lookId, result: answer });
    return { kind: "success" };
  } catch (error) {
    if (!(error instanceof BridgeError)) throw error;
    log.warn({ err: error, chatId: id }, "couldn't pass a look result to the box");
    return { kind: "refused", failure: "unreachable" };
  }
}
