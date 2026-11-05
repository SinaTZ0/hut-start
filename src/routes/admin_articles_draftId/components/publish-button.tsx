import { CircleAlertIcon, CheckIcon, SendIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "#/components/primitive/button/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "#/components/primitive/popover/popover";
import type { ArticleContent, ArticleDraftState } from "#/orpc/article-draft/content";
import { parsePublishable } from "#/orpc/article-draft/validation";
import { m } from "#/paraglide/messages";

/*===== What Publishing Asks For =====*/

/** The field each check takes the admin to: `field` is its key in `parsePublishable`'s answer, `target` what gets focus. */
function publishChecks(content: ArticleContent) {
  return [
    { field: "title", label: m.article_check_title(), target: "#article-title" },
    { field: "summary", label: m.article_check_summary(), target: "#article-summary" },
    { field: "kind", label: m.article_check_kind(), target: "#article-kind" },
    ...(content.kind === "notice"
      ? [{ field: "category", label: m.article_check_category(), target: "#article-category" }]
      : []),
    ...(content.kind === "occasion"
      ? [{ field: "cover", label: m.article_check_cover(), target: "#article-cover button" }]
      : []),
  ];
}

/** What publishing asks for, ticked off, with what's missing as a way to its field. */
export function PublishChecks({
  content,
  missing,
  onClose,
}: {
  content: ArticleContent;
  missing: Record<string, string>;
  onClose: () => void;
}) {
  return (
    <ul className="grid gap-1 text-body-sm">
      {publishChecks(content).map(({ field, label, target }) => (
        <li key={field}>
          {field in missing ? (
            <Button
              variant="warning"
              size="xs"
              onClick={() => {
                onClose();
                // After the popup has closed, since it puts the focus back on its button as it goes.
                requestAnimationFrame(() => document.querySelector<HTMLElement>(target)?.focus());
              }}
            >
              <CircleAlertIcon data-icon="inline-start" />
              {label}
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2 py-1 text-muted-foreground">
              <CheckIcon aria-hidden className="size-4" />
              {label}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

const LABELS: Partial<Record<ArticleDraftState, () => string>> = {
  draft: m.article_action_publish,
  scheduled: m.article_action_publish_now,
  changed: m.article_action_publish_changes,
};

/*===== Publish Button =====*/

/**
 * Publish, which first shows what it does and what's still missing, with the server's own check. A missing item takes the
 * admin to its field.
 */
export function PublishButton({
  state,
  content,
  disabled,
  onPublish,
}: {
  state: ArticleDraftState;
  content: ArticleContent;
  disabled: boolean;
  onPublish: () => void;
}) {
  const [open, setOpen] = useState(false);
  const label = LABELS[state];
  if (!label) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="edit" disabled={disabled} />}>
        <SendIcon data-icon="inline-start" />
        {label()}
      </PopoverTrigger>
      <PopoverContent align="end">
        <PublishCheck
          label={label()}
          changes={state === "changed"}
          content={content}
          disabled={disabled}
          onClose={() => setOpen(false)}
          onPublish={onPublish}
        />
      </PopoverContent>
    </Popover>
  );
}

/** The popup's inside, its own component so the whole article is only checked while it's open, not with every letter. */
function PublishCheck({
  label,
  changes,
  content,
  disabled,
  onClose,
  onPublish,
}: {
  label: string;
  changes: boolean;
  content: ArticleContent;
  disabled: boolean;
  onClose: () => void;
  onPublish: () => void;
}) {
  const parsed = parsePublishable(content);
  const missing = parsed.ok ? {} : parsed.fields;

  return (
    <>
      <PopoverHeader>
        <PopoverTitle>{changes ? m.article_action_publish_changes() : m.article_publish_title()}</PopoverTitle>
        <PopoverDescription>{changes ? m.article_publish_changes_body() : m.article_publish_body()}</PopoverDescription>
      </PopoverHeader>

      <PublishChecks content={content} missing={missing} onClose={onClose} />

      <Button
        variant="edit"
        disabled={!parsed.ok || disabled}
        onClick={() => {
          onClose();
          onPublish();
        }}
      >
        {label}
      </Button>
    </>
  );
}
