import type { ComponentProps } from "react";

import { Badge } from "#/components/primitive/badge/badge";
import type { ArticleDraftState } from "#/orpc/article-draft/content";
import { m } from "#/paraglide/messages";

/*===== Article State =====*/

const STATES: Record<ArticleDraftState, { label: () => string; variant: ComponentProps<typeof Badge>["variant"] }> = {
  draft: { label: m.article_state_draft, variant: "default" },
  scheduled: { label: m.article_state_scheduled, variant: "info" },
  published: { label: m.article_state_published, variant: "success" },
  changed: { label: m.article_state_changed, variant: "warning" },
};

/** Where a written article stands, in words and a tone. */
export function ArticleStateBadge({ state }: { state: ArticleDraftState }) {
  const { label, variant } = STATES[state];
  return <Badge variant={variant}>{label()}</Badge>;
}
