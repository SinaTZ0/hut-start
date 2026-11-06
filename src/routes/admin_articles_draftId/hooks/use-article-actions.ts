import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { toast } from "#/components/primitive/toast/toast";
import { describeApiFailure } from "#/lib/api-error";
import type { ArticleDraft } from "#/orpc/article-draft/contract";
import { client, orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { localizeHref, type Locale } from "#/paraglide/runtime";
import { isMovedOn } from "#/lib/autosave";
import { articleMovedOnMessage, type useAutosave } from "./use-autosave";

/*===== Hook =====*/

/**
 * What moves an article between its states. Each starts by saving what's on the page, so it acts on what the admin sees,
 * and the page stays locked until it's done, so nothing typed meanwhile is lost to the answer.
 *
 * @param onAnswer Takes the draft the server now holds, for the page to show what it says.
 */
export function useArticleActions({
  draftId,
  autosave,
  onAnswer,
}: {
  draftId: string;
  autosave: ReturnType<typeof useAutosave>;
  onAnswer: (draft: ArticleDraft) => void;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const { saver } = autosave;

  /** Everything a change to what's live can show up in. */
  const reloadSite = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.homeFeed.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.office.key() }),
      // Publishing or unpublishing can take the article's slide out of the hero's carousel.
      queryClient.invalidateQueries({ queryKey: orpc.heroSlide.key() }),
    ]);

  async function act(work: () => Promise<void>) {
    setBusy(true);
    try {
      if (await saver.saveNow()) await work();
      else toast.add({ title: m.article_action_not_saved(), type: "error" });
    } catch (error) {
      if (isMovedOn(error)) {
        saver.stop(articleMovedOnMessage(error));
      } else {
        const fallback = m.article_action_failed();
        const { message, fields } = describeApiFailure({ error, fallback });
        toast.add({ title: message ?? Object.values(fields)[0] ?? fallback, type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  /** Acts, then shows the answer: what's on the site may have changed, and the list's state has. */
  const changeState = ({ send, done }: { send: () => Promise<ArticleDraft>; done: string }) =>
    act(async () => {
      onAnswer(await send());
      toast.add({ title: done, type: "success" });
      await Promise.all([reloadSite(), queryClient.invalidateQueries({ queryKey: orpc.articleDraft.list.key() })]);
    });

  /** A schedule changes neither the text nor the site, so the page's text and its undo history stay as they are. */
  const changeSchedule = ({ send, done }: { send: () => Promise<ArticleDraft>; done: string }) =>
    act(async () => {
      autosave.adopt(await send());
      toast.add({ title: done, type: "success" });
      await queryClient.invalidateQueries({ queryKey: orpc.articleDraft.list.key() });
    });

  return {
    busy,

    publish: () =>
      changeState({
        send: async () => {
          const { heroSlideDropped, ...draft } = await client.articleDraft.publish({
            id: draftId,
            version: saver.version(),
          });
          if (heroSlideDropped) toast.add({ title: m.article_done_hero_slide_dropped(), type: "warning" });
          return draft;
        },
        done: m.article_done_published(),
      }),

    schedule: (publishAt: Date) =>
      changeSchedule({
        send: () => client.articleDraft.schedule({ id: draftId, version: saver.version(), publishAt }),
        done: m.article_done_scheduled(),
      }),

    cancelSchedule: () =>
      changeSchedule({
        send: () => client.articleDraft.cancelSchedule({ id: draftId, version: saver.version() }),
        done: m.article_done_schedule_cancelled(),
      }),

    unpublish: () =>
      changeState({
        send: () => client.articleDraft.unpublish({ id: draftId }),
        done: m.article_done_unpublished(),
      }),

    discard: () =>
      changeState({
        send: () => client.articleDraft.discard({ id: draftId, version: saver.version() }),
        done: m.article_done_discarded(),
      }),

    remove: () =>
      act(async () => {
        await client.articleDraft.delete({ id: draftId });
        saver.stop(null);
        await queryClient.invalidateQueries({ queryKey: orpc.articleDraft.list.key() });
        toast.add({ title: m.article_done_deleted(), type: "success" });
        await navigate({ to: "/admin/articles" });
      }),

    /**
     * Opens the preview after saving, in its own tab, one per article, so pressing it again refreshes that tab. The tab has
     * to be opened by the click itself, because a browser blocks one opened after waiting for a save.
     *
     * @param language The version being written: its visitors' page is what's shown, whatever language the admin's page is in.
     */
    preview: (language: Locale) => {
      const tab = window.open("", `article-preview-${draftId}`);
      if (!tab) {
        toast.add({ title: m.article_preview_blocked(), type: "error" });
        return;
      }
      void saver.saveNow().then((saved) => {
        if (saved) {
          tab.location.href = localizeHref(`/admin/articles/${draftId}/preview`, { locale: language });
          tab.focus();
        } else {
          tab.close();
          toast.add({ title: m.article_action_not_saved(), type: "error" });
        }
      });
    },
  };
}
