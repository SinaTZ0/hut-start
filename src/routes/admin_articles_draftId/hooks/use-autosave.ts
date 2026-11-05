import { ORPCError } from "@orpc/client";
import { useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { describeApiFailure } from "#/lib/api-error";
import { articleContentSchema, type ArticleContent, type ArticleDraftState } from "#/orpc/article-draft/content";
import type { ArticleDraft } from "#/orpc/article-draft/contract";
import { client, orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== Timing =====*/
// Long enough to wait out a word being typed, short enough that little can be lost.
const SAVE_AFTER_MS = 1500;
const RETRY_AFTER_MS = 10_000;

/*===== Status =====*/
/**
 * - `saved`: the server has everything on the page.
 * - `saving`: it's on its way, or about to be.
 * - `failed`: the last save didn't get through. It's tried again, and any typing is kept.
 * - `stale`: another tab has moved the article on, or deleted it. Nothing more is saved from this page.
 */
export type SaveStatus = { kind: "saved" | "saving" } | { kind: "failed" | "stale"; message: string };

/*===== The Saver =====*/

type SaverOptions = {
  id: string;
  version: number;
  content: ArticleContent;
  onStatus: (status: SaveStatus) => void;
  onSaved: (saved: { state: ArticleDraftState; version: number; updatedAt: Date }) => void;
};

/*===== Moved On =====*/

/** The answer when another tab has moved the article on, or deleted it: this page can't save any more. */
export function isMovedOn(error: unknown): boolean {
  return error instanceof ORPCError && (error.code === "CONFLICT" || error.code === "NOT_FOUND");
}

/** The API's own words for it. */
export function movedOnMessage(error: unknown): string {
  const fallback = m.article_editor_gone();
  return describeApiFailure({ error, fallback }).message ?? fallback;
}

/**
 * Saves the working copy, one request at a time, each naming the version the last one returned. It lives outside React
 * and calls the client directly because it has to outlast the page: what's typed just before leaving is still saved.
 */
function createSaver({ id, version: firstVersion, content, onStatus, onSaved }: SaverOptions) {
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
        const saved = await client.articleDraft.save({ id, version, content: sent });
        version = saved.version;
        savedJson = JSON.stringify(sent);
        onSaved(saved);
      }
      failed = false;
      onStatus({ kind: "saved" });
    } catch (error) {
      if (isMovedOn(error)) {
        stale = true;
        onStatus({ kind: "stale", message: movedOnMessage(error) });
      } else {
        const fallback = m.article_editor_save_failed();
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
    change(next: ArticleContent) {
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
    adopt(next: { content: ArticleContent; version: number }) {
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

/*===== Hook =====*/

/**
 * Keeps the working copy saved as the admin types (the plan's rule 4). A closed tab is warned about while something isn't
 * saved yet, and leaving for another page saves on the way out.
 */
export function useAutosave({
  draft,
  content,
  uploading,
}: {
  draft: ArticleDraft;
  content: ArticleContent;
  /** A file on its way has nowhere to arrive once the page has gone. */
  uploading: boolean;
}) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<SaveStatus>({ kind: "saved" });
  // Where it stands on the site. A save can change the state; the rest only changes by a publish, unpublish or discard.
  const [standing, setStanding] = useState({
    state: draft.state,
    publishAt: draft.publishAt,
    publishMissedAt: draft.publishMissedAt,
    publishedOn: draft.publishedOn,
  });

  const [saver] = useState(() =>
    createSaver({
      id: draft.id,
      version: draft.version,
      content,
      onStatus: setStatus,
      onSaved: (saved) => {
        setStanding((old) => ({ ...old, state: saved.state }));
        queryClient.setQueryData(orpc.articleDraft.get.queryKey({ input: { id: draft.id } }), (old) =>
          old ? { ...old, ...saved } : old,
        );
        void queryClient.invalidateQueries({ queryKey: orpc.articleDraft.list.key() });
      },
    }),
  );

  /** The server's answer to a publish or discard. The content comes through the schema, as the page's first copy did. */
  const adopt = (next: ArticleDraft) => {
    const nextContent = articleContentSchema.parse(next.content);
    saver.adopt({ content: nextContent, version: next.version });
    setStanding({
      state: next.state,
      publishAt: next.publishAt,
      publishMissedAt: next.publishMissedAt,
      publishedOn: next.publishedOn,
    });
    queryClient.setQueryData(orpc.articleDraft.get.queryKey({ input: { id: draft.id } }), next);
    return nextContent;
  };

  useEffect(() => saver.change(content), [saver, content]);

  /*------ Leaving ------*/
  useEffect(() => {
    saver.enter();
    return () => saver.leave();
  }, [saver]);

  // A hidden tab may be the last anyone sees of it: it could be closed without another chance to save.
  useEffect(() => {
    const saveWhenHidden = () => {
      if (document.visibilityState === "hidden") saver.flush();
    };
    document.addEventListener("visibilitychange", saveWhenHidden);
    return () => document.removeEventListener("visibilitychange", saveWhenHidden);
  }, [saver]);

  useBlocker({
    // Saving on the way out only works while saves are getting through. Asked the way the browser asks about a closed tab.
    shouldBlockFn: () => (saver.hasFailed() || uploading) && !window.confirm(m.article_editor_leave_unsaved()),
    enableBeforeUnload: () => saver.isDirty() || uploading,
  });

  return { status, standing, saver, adopt };
}
