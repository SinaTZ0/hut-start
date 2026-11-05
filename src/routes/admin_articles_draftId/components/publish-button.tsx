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
import type { Locale } from "#/paraglide/runtime";

/*===== What Publishing Asks For =====*/

type PublishCheck = {
  /** Its key in `parsePublishable`'s answer. */
  field: string;
  label: string;
  /** What gets focus. */
  target: string;
  /** The version it's in, for what has one each. */
  language?: Locale;
};

/** The field each check takes the admin to. An English version that's been started has to be whole (the plan's rule 6). */
function publishChecks(content: ArticleContent): PublishCheck[] {
  return [
    { field: "title", label: m.article_check_title(), target: "#article-title", language: "fa" },
    { field: "summary", label: m.article_check_summary(), target: "#article-summary", language: "fa" },
    { field: "kind", label: m.article_check_kind(), target: "#article-kind" },
    ...(content.kind === "notice"
      ? [{ field: "category", label: m.article_check_category(), target: "#article-category" }]
      : []),
    ...(content.kind === "occasion"
      ? [{ field: "cover", label: m.article_check_cover(), target: "#article-cover button" }]
      : []),
    ...(content.en
      ? ([
          { field: "en.title", label: m.article_check_en_title(), target: "#article-title", language: "en" },
          { field: "en.summary", label: m.article_check_en_summary(), target: "#article-summary", language: "en" },
          {
            field: "en.body",
            label: m.article_check_en_body(),
            target: "#article-body-en .ProseMirror",
            language: "en",
          },
        ] satisfies PublishCheck[])
      : []),
  ];
}

/** What publishing asks for, ticked off, with what's missing as a way to its field. */
export function PublishChecks({
  content,
  missing,
  onClose,
  onShowLanguage,
}: {
  content: ArticleContent;
  missing: Record<string, string>;
  onClose: () => void;
  onShowLanguage: (language: Locale) => void;
}) {
  return (
    <ul className="grid gap-1 text-body-sm">
      {publishChecks(content).map(({ field, label, target, language }) => (
        <li key={field}>
          {field in missing ? (
            <Button
              variant="warning"
              size="xs"
              onClick={() => {
                onClose();
                if (language) onShowLanguage(language);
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
  onShowLanguage,
}: {
  state: ArticleDraftState;
  content: ArticleContent;
  disabled: boolean;
  onPublish: () => void;
  onShowLanguage: (language: Locale) => void;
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
        <PublishPopup
          label={label()}
          changes={state === "changed"}
          content={content}
          disabled={disabled}
          onClose={() => setOpen(false)}
          onPublish={onPublish}
          onShowLanguage={onShowLanguage}
        />
      </PopoverContent>
    </Popover>
  );
}

/** The popup's inside, its own component so the whole article is only checked while it's open, not with every letter. */
function PublishPopup({
  label,
  changes,
  content,
  disabled,
  onClose,
  onPublish,
  onShowLanguage,
}: {
  label: string;
  changes: boolean;
  content: ArticleContent;
  disabled: boolean;
  onClose: () => void;
  onPublish: () => void;
  onShowLanguage: (language: Locale) => void;
}) {
  const parsed = parsePublishable(content);
  const missing = parsed.ok ? {} : parsed.fields;

  return (
    <>
      <PopoverHeader>
        <PopoverTitle>{changes ? m.article_action_publish_changes() : m.article_publish_title()}</PopoverTitle>
        <PopoverDescription>{changes ? m.article_publish_changes_body() : m.article_publish_body()}</PopoverDescription>
      </PopoverHeader>

      <PublishChecks content={content} missing={missing} onClose={onClose} onShowLanguage={onShowLanguage} />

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
