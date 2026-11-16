import { useEffect, useRef, useState } from "react";

import { client } from "#/orpc/client";
import type { BoxEvent } from "#/orpc/studio/contract";

import { buildTranscript, type Transcript } from "../transcript-model";

/*===== Chat Stream =====*/
// Ported from the prototype (`../sdk-page-builder/src/routes/home/use-chat-stream.ts`).

export type ChatStream = {
  transcript: Transcript;
  /** The stream is open. While it's closed, what's shown may be behind. */
  connected: boolean;
  /** The request's stored history has arrived (once); until then the transcript is incomplete. */
  loaded: boolean;
};

/**
 * How long the tab may be hidden before the stream is let go. An open stream keeps the app reading the box's events,
 * which keeps the box running: a tab forgotten in the background would keep it up for good.
 */
const HIDDEN_PAUSE_MS = 10 * 60 * 1000;
const HIDDEN_CHECK_MS = 30 * 1000;
const RETRY_MAX_MS = 30_000;

/**
 * Waits before reopening the stream after `failures` failures in a row: 1 s, 2 s, 4 s… up to 30 s. Resolves early if
 * `signal` aborts.
 */
function waitToReconnect({ failures, signal }: { failures: number; signal: AbortSignal }): Promise<void> {
  const ms = Math.min(RETRY_MAX_MS, 1000 * 2 ** failures);
  return new Promise<void>((resolve) => {
    const stop = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal.addEventListener("abort", stop, { once: true });
  });
}

/**
 * Holds `studio.watch` open for the request and maps its events (`buildTranscript`). A dropped stream reopens after the
 * last stored event, so nothing is shown twice or missed; live-only events in between are lost, which is fine (the
 * stored ones that follow say the same).
 *
 * A tab hidden for `HIDDEN_PAUSE_MS` with no turn running closes its stream, so the box can stop as idle; showing the
 * tab again reopens it. While a turn runs it stays open.
 *
 * `sessionId` is the agent's own session (its box's id), which tells its events from its helpers'. A live
 * `look.request` (the agent's `look --person`) goes to `onLookRequest` rather than into the transcript.
 */
export function useChatStream({
  chatId,
  sessionId,
  onLookRequest,
}: {
  chatId: string;
  sessionId: string | null;
  onLookRequest: (data: unknown) => void;
}): ChatStream {
  const [events, setEvents] = useState<BoxEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // The newest handler, read when a request comes: a new one each render mustn't reopen the stream.
  const lookHandler = useRef(onLookRequest);
  useEffect(() => {
    lookHandler.current = onLookRequest;
  }, [onLookRequest]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let after = 0;
    /** Every event shown, kept here too: the pause check reads whether a turn runs. */
    const shown: BoxEvent[] = [];
    const show = (arrived: BoxEvent[]) => {
      // The cursor moves only with what is shown: history held back when the stream drops is asked for again.
      for (const event of arrived) if (!event.live) after = Math.max(after, event.n);
      shown.push(...arrived);
      setEvents((previous) => [...previous, ...arrived]);
    };

    /*------ Pausing While Hidden ------*/
    let hiddenSince = document.hidden ? Date.now() : null;
    let paused = false;
    /** The open stream's own abort, and what ends the wait for the tab to show again. */
    let connection: AbortController | null = null;
    let resume: (() => void) | null = null;
    const onVisibility = () => {
      hiddenSince = document.hidden ? (hiddenSince ?? Date.now()) : null;
      if (document.hidden) return;
      paused = false;
      resume?.();
    };
    document.addEventListener("visibilitychange", onVisibility);
    const check = setInterval(() => {
      if (paused || hiddenSince === null || Date.now() - hiddenSince < HIDDEN_PAUSE_MS) return;
      if (buildTranscript({ sessionId, events: shown }).running) return;
      paused = true;
      connection?.abort();
    }, HIDDEN_CHECK_MS);
    signal.addEventListener("abort", () => resume?.(), { once: true });

    /*------ The Stream ------*/
    const run = async () => {
      let failures = 0;
      while (!signal.aborted) {
        if (paused) {
          await new Promise<void>((resolve) => (resume = resolve));
          resume = null;
          failures = 0;
          continue;
        }
        connection = new AbortController();
        try {
          const stream = await client.studio.watch(
            { id: chatId, after },
            { signal: AbortSignal.any([signal, connection.signal]) },
          );
          setConnected(true);
          failures = 0;
          // The stored history comes as a burst: held back and added at once when it ends, so the chat renders once.
          let backlog: BoxEvent[] | null = [];
          for await (const event of stream) {
            if (event.type === "look.request") {
              lookHandler.current(event.data);
            } else if (event.type === "history.end") {
              const arrived = backlog ?? [];
              backlog = null;
              show(arrived);
              setLoaded(true);
            } else if (backlog) {
              backlog.push(event);
            } else {
              show([event]);
            }
          }
        } catch {
          // Closed by the server or the network, paused, or aborted on unmount: the loop decides.
        }
        setConnected(false);
        if (paused) continue;
        await waitToReconnect({ failures, signal });
        failures += 1;
      }
    };
    void run();

    return () => {
      controller.abort();
      clearInterval(check);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [chatId, sessionId]);

  return { transcript: buildTranscript({ sessionId, events }), connected, loaded };
}
