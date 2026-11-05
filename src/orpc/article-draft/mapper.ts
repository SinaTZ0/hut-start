import { isDeepStrictEqual } from "node:util";

import { objectUrl } from "#/lib/storage.server";
import type { ArticleDraftState } from "#/orpc/article-draft/content";
import type { ArticleDraft, ArticleDraftRow } from "#/orpc/article-draft/contract";
import type { ArticleDraftRecord, ArticleDraftWithDate } from "#/orpc/article-draft/repository";

/*===== State =====*/
/** Both copies come from `jsonb`, so comparing them can't be thrown off by how each was built. */
export function draftState(draft: ArticleDraftRecord): ArticleDraftState {
  if (draft.publishAt) return "scheduled";
  if (!draft.feedArticleId) return "draft";
  return isDeepStrictEqual(draft.content, draft.liveContent) ? "published" : "changed";
}

/*===== Public Shapes =====*/
export function toArticleDraft(draft: ArticleDraftWithDate): ArticleDraft {
  return {
    id: draft.id,
    pageId: draft.pageId,
    version: draft.version,
    state: draftState(draft),
    content: draft.content,
    publishAt: draft.publishAt,
    publishMissedAt: draft.publishMissedAt,
    publishedOn: draft.publishedOn,
    updatedAt: draft.updatedAt,
    filesUrl: objectUrl(""),
  };
}

export function toArticleDraftRow(draft: ArticleDraftWithDate): ArticleDraftRow {
  return {
    id: draft.id,
    pageId: draft.pageId,
    title: draft.content.title,
    kind: draft.content.kind,
    state: draftState(draft),
    publishAt: draft.publishAt,
    publishMissedAt: draft.publishMissedAt,
    publishedOn: draft.publishedOn,
    updatedAt: draft.updatedAt,
  };
}
