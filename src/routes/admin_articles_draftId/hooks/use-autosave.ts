import { useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { createSaver, movedOnMessage, type SaveStatus } from "#/lib/autosave";
import { articleContentSchema, type ArticleContent } from "#/orpc/article-draft/content";
import type { ArticleDraft } from "#/orpc/article-draft/contract";
import { client, orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== Moved On =====*/

/** The answer when another tab has moved the article on, or deleted it, in the API's words. */
export function articleMovedOnMessage(error: unknown): string {
  return movedOnMessage({ error, fallback: m.article_editor_gone() });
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
      version: draft.version,
      content,
      save: ({ version, content: sent }) => client.articleDraft.save({ id: draft.id, version, content: sent }),
      messages: { failed: m.article_editor_save_failed, gone: m.article_editor_gone },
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
