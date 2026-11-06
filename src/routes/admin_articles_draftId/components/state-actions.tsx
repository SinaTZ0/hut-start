import { Link } from "@tanstack/react-router";
import { EyeIcon, SquareArrowOutUpRightIcon } from "lucide-react";

import { Button } from "#/components/primitive/button/button";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { Separator } from "#/components/primitive/separator/separator";
import { toast } from "#/components/primitive/toast/toast";
import { formatDate, isoToDate } from "#/lib/locale";
import { KIND_CATEGORY, type ArticleContent, type ArticleDraftState } from "#/orpc/article-draft/content";
import { m } from "#/paraglide/messages";
import type { Locale } from "#/paraglide/runtime";
import type { useArticleActions } from "../hooks/use-article-actions";
import { ConfirmAction } from "#/components/shared/confirm-action/confirm-action";
import { PublishButton } from "./publish-button";
import { ScheduleButton } from "./schedule-button";

/*===== Shared =====*/
type Actions = ReturnType<typeof useArticleActions>;

/*===== Top Bar =====*/

/** The buttons for going forward from this state, at the end of the top bar. */
export function TopActions({
  state,
  pageId,
  content,
  publishAt,
  publishedOn,
  language,
  disabled,
  actions,
  onShowLanguage,
}: {
  state: ArticleDraftState;
  pageId: string;
  content: ArticleContent;
  publishAt: Date | null;
  publishedOn: string | null;
  /** The version being written. */
  language: Locale;
  disabled: boolean;
  actions: Actions;
  onShowLanguage: (language: Locale) => void;
}) {
  // By its date, since an article already on the site can be scheduled too, with changes waiting to go out.
  const live = publishedOn !== null;

  const preview = () => {
    // The page can't be drawn without what it's filed under. A preview tab would have nothing else to say.
    if (content.kind && (KIND_CATEGORY[content.kind] ?? content.category)) actions.preview(language);
    else {
      toast.add({ title: m.article_preview_needs_kind(), type: "warning" });
      document.querySelector<HTMLElement>(content.kind ? "#article-category" : "#article-kind")?.focus();
    }
  };

  return (
    <div className="ms-auto flex items-center gap-3">
      {live && (
        <Link
          to="/articles/$articleId"
          params={{ articleId: pageId }}
          target="_blank"
          className={buttonVariants({ variant: "ghost", size: "sm", className: "text-edit" })}
        >
          <SquareArrowOutUpRightIcon data-icon="inline-start" />
          {m.article_action_view_live()}
        </Link>
      )}
      <Button variant="edit-quiet" disabled={disabled} onClick={preview}>
        <EyeIcon data-icon="inline-start" />
        {m.article_action_preview()}
      </Button>
      {state !== "published" && (
        <ScheduleButton
          publishAt={publishAt}
          content={content}
          disabled={disabled}
          onSchedule={(at) => void actions.schedule(at)}
          onShowLanguage={onShowLanguage}
        />
      )}
      <PublishButton
        state={state}
        content={content}
        disabled={disabled}
        onPublish={() => void actions.publish()}
        onShowLanguage={onShowLanguage}
      />
    </div>
  );
}

/*===== Panel =====*/

/** The buttons for going back from this state, and how long it's been live, at the foot of the settings. */
export function PanelActions({
  state,
  publishedOn,
  disabled,
  actions,
}: {
  state: ArticleDraftState;
  publishedOn: string | null;
  disabled: boolean;
  actions: Actions;
}) {
  const unpublish = (
    <ConfirmAction
      label={m.article_action_unpublish()}
      question={m.article_unpublish_question()}
      detail={m.article_unpublish_detail()}
      variant="destructive"
      disabled={disabled}
      onConfirm={() => void actions.unpublish()}
    />
  );

  return (
    <div className="col-span-full grid gap-4">
      {publishedOn && (
        <p className="text-caption text-muted-foreground">
          {m.article_admin_date_live({
            date: formatDate(isoToDate(publishedOn), { day: "numeric", month: "long", year: "numeric" }),
          })}
        </p>
      )}
      <Separator />
      {/* No confirmation: nothing is lost, and scheduling it again is two clicks. */}
      {state === "scheduled" && (
        <Button variant="secondary" size="xs" disabled={disabled} onClick={() => void actions.cancelSchedule()}>
          {m.article_action_cancel_schedule()}
        </Button>
      )}
      {state === "draft" && (
        <ConfirmAction
          label={m.article_action_delete()}
          question={m.article_delete_question()}
          detail={m.article_delete_detail()}
          variant="destructive"
          disabled={disabled}
          onConfirm={() => void actions.remove()}
        />
      )}
      {state === "published" && unpublish}
      {state === "changed" && (
        <div className="grid grid-cols-2 gap-2">
          <ConfirmAction
            label={m.article_action_discard()}
            question={m.article_discard_question()}
            detail={m.article_discard_detail()}
            variant="secondary"
            disabled={disabled}
            onConfirm={() => void actions.discard()}
          />
          {unpublish}
        </div>
      )}
    </div>
  );
}
