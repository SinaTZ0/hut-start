import { ORPCError } from "@orpc/client";

import { describeApiFailure } from "#/lib/api-error";

/*===== Autosave =====*/
// A working copy that saves itself as it's typed: the article editor's drafts and the form builder's forms. The page
// keeps its content in state and hands each change to the saver, which sends it once the typing stops.

/*------ Timing ------*/
// Long enough to wait out a word being typed, short enough that little can be lost.
const SAVE_AFTER_MS = 1500;
const RETRY_AFTER_MS = 10_000;

/*===== Status =====*/
/**
 * - `saved`: the server has everything on the page.
 * - `saving`: it's on its way, or about to be.
 * - `failed`: the last save didn't get through. It's tried again, and any typing is kept.
 * - `stale`: another tab has moved it on, or deleted it. Nothing more is saved from this page.
 */
export type SaveStatus = { kind: "saved" | "saving" } | { kind: "failed" | "stale"; message: string };

/*===== The Saver =====*/

type SaverOptions<Content, Saved extends { version: number }> = {
  version: number;
  content: Content;
  /** Sends one save, naming the version the last one returned. */
  save: (request: { version: number; content: Content }) => Promise<Saved>;
  onStatus: (status: SaveStatus) => void;
  onSaved: (saved: Saved) => void;
  /** What to say when a save fails, and when another tab has moved it on and the API gave no words of its own. */
  messages: { failed: () => string; gone: () => string };
};

/*===== Moved On =====*/

/** The answer when another tab has moved it on, or deleted it: this page can't save any more. */
export function isMovedOn(error: unknown): boolean {
  return error instanceof ORPCError && (error.code === "CONFLICT" || error.code === "NOT_FOUND");
}

/** The API's own words for it. */
export function movedOnMessage({ error, fallback }: { error: unknown; fallback: string }): string {
  return describeApiFailure({ error, fallback }).message ?? fallback;
}

/**
 * Saves a working copy, one request at a time, each naming the version the last one returned. It lives outside React
 * and is handed the client call, not a mutation, because it has to outlast the page: what's typed just before leaving is
 * still saved.
 */
export function createSaver<Content, Saved extends { version: number }>({
  version: firstVersion,
  content,
  save: send,
  onStatus,
  onSaved,
  messages,
}: SaverOptions<Content, Saved>) {
  let version = firstVersion;
  let latest = content;
  let savedJson = JSON.stringify(content);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let current: Promise<void> | undefined;
  let stale = false;
  let failed = false;
  let left = false;

  const isDirty = () => !stale && JSON.stringify(latest) !== savedJson;

  async function save(): Promise<void> {
    try {
      while (isDirty()) {
        onStatus({ kind: "saving" });
        const sent = latest;
        const saved = await send({ version, content: sent });
        version = saved.version;
        savedJson = JSON.stringify(sent);
        onSaved(saved);
      }
      failed = false;
      onStatus({ kind: "saved" });
    } catch (error) {
      if (isMovedOn(error)) {
        stale = true;
        onStatus({ kind: "stale", message: movedOnMessage({ error, fallback: messages.gone() }) });
      } else {
        const fallback = messages.failed();
        failed = true;
        onStatus({ kind: "failed", message: describeApiFailure({ error, fallback }).message ?? fallback });
        if (!left) timer = setTimeout(() => void run(), RETRY_AFTER_MS);
      }
    }
  }

  /** Whatever is unsaved goes now. Called during a save, it answers when that's done, the newest text included. */
  function run(): Promise<void> {
    clearTimeout(timer);
    if (stale) return Promise.resolve();
    current ??= save().finally(() => {
      current = undefined;
    });
    return current;
  }

  return {
    isDirty,
    hasFailed: () => failed,
    /** The version the next save, publish or discard has to name. */
    version: () => version,
    /** The page's content has changed. Typing something and taking it back is no change. */
    change(next: Content) {
      if (stale || next === latest) return;
      latest = next;
      clearTimeout(timer);
      if (isDirty()) {
        onStatus({ kind: "saving" });
        timer = setTimeout(() => void run(), SAVE_AFTER_MS);
      } else if (!current) onStatus({ kind: "saved" });
    },
    /** Saves now, without waiting for the typing to stop. */
    flush: () => void run(),
    /** Saves now, and says whether the server has everything on the page. */
    async saveNow(): Promise<boolean> {
      await run();
      return !stale && !failed && !isDirty();
    },
    /** A publish or discard has set what's on the server: that's now what the page holds, and has saved. */
    adopt(next: { content: Content; version: number }) {
      clearTimeout(timer);
      latest = next.content;
      savedJson = JSON.stringify(next.content);
      version = next.version;
    },
    /** Another tab has moved it on, or it has gone: nothing more is saved from this page. */
    stop(message: string | null) {
      clearTimeout(timer);
      stale = true;
      if (message) onStatus({ kind: "stale", message });
    },
    enter() {
      left = false;
    },
    /** The page is going: one last save, and no retries after it. */
    leave() {
      left = true;
      void run();
    },
  };
}
