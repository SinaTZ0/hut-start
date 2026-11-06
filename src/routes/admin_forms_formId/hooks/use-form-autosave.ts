import { useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { createSaver, type SaveStatus } from "#/lib/autosave";
import { client, orpc } from "#/orpc/client";
import type { FormContent } from "#/orpc/form/content";
import type { FormDetail } from "#/orpc/form/contract";
import { m } from "#/paraglide/messages";

/*===== Form Autosave =====*/

/**
 * Keeps the working copy saved as the admin types, as the article editor does: nothing reaches visitors until it's
 * published. Leaving for another page saves on the way out; closing the tab with something unsaved asks first.
 *
 * @returns `form`, the form as the server last answered (its dates, state and whether it has changes), and `adopt`, for
 *   the server's answer to a publish or a date change.
 */
export function useFormAutosave({ initial, content }: { initial: FormDetail; content: FormContent }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<SaveStatus>({ kind: "saved" });
  const [form, setForm] = useState(initial);
  const queryKey = orpc.form.get.queryKey({ input: { id: initial.id } });

  const [saver] = useState(() =>
    createSaver({
      version: initial.version,
      content,
      save: ({ version, content: sent }) => client.form.save({ id: initial.id, version, content: sent }),
      messages: { failed: m.form_builder_save_failed, gone: m.form_builder_conflict },
      onStatus: setStatus,
      onSaved: (saved) => {
        setForm((old) => ({ ...old, ...saved }));
        queryClient.setQueryData(queryKey, (old) => (old ? { ...old, ...saved } : old));
        void queryClient.invalidateQueries({ queryKey: orpc.form.list.key() });
      },
    }),
  );

  /** The server's answer to a publish or a date change: the form as it now stands. */
  const adopt = (next: FormDetail) => {
    saver.adopt({ content: next.content, version: next.version });
    setForm(next);
    queryClient.setQueryData(queryKey, next);
    void queryClient.invalidateQueries({ queryKey: orpc.form.list.key() });
    // Visitors' page changes with it.
    void queryClient.invalidateQueries({ queryKey: orpc.form.read.key() });
  };

  useEffect(() => saver.change(content), [saver, content]);

  /*------ Leaving ------*/
  useEffect(() => {
    saver.enter();
    return () => saver.leave();
  }, [saver]);

  useEffect(() => {
    const saveWhenHidden = () => {
      if (document.visibilityState === "hidden") saver.flush();
    };
    document.addEventListener("visibilitychange", saveWhenHidden);
    return () => document.removeEventListener("visibilitychange", saveWhenHidden);
  }, [saver]);

  useBlocker({
    shouldBlockFn: () => saver.hasFailed() && !window.confirm(m.form_builder_leave_unsaved()),
    enableBeforeUnload: () => saver.isDirty(),
  });

  return { status, form, saver, adopt };
}
