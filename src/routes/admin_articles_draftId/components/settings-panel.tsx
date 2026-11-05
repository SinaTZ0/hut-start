import type { ReactNode } from "react";

import { Field, FieldLabel } from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/primitive/select/select";
import { CATEGORY_LABELS } from "#/components/shared/article/content";
import { KIND_LABELS } from "#/lib/university/feed";
import { NOTICE_CATEGORIES, type ArticleContent } from "#/orpc/article-draft/content";
import { FEED_KINDS } from "#/orpc/home-feed/constants";
import { m } from "#/paraglide/messages";
import { CoverField } from "./cover-field";

/*===== What Can Be Chosen =====*/
// An occasion poster needs its cover, so it joins the list with the hero's menu.
const WRITABLE_KINDS = FEED_KINDS.filter((kind) => kind !== "occasion");

/*===== Settings Panel =====*/

/** What the article is, beside its text. Only a notice asks for a category, because every other kind has just one. */
export function SettingsPanel({
  content,
  disabled,
  onChange,
  children,
}: {
  content: ArticleContent;
  disabled: boolean;
  onChange: (patch: Partial<ArticleContent>) => void;
  children: ReactNode;
}) {
  const kinds = Object.fromEntries(WRITABLE_KINDS.map((kind) => [kind, KIND_LABELS[kind].one()]));
  const categories = Object.fromEntries(NOTICE_CATEGORIES.map((category) => [category, CATEGORY_LABELS[category]()]));

  return (
    <aside className="sticky top-admin-sticky grid gap-4.5 rounded-lg border bg-card p-4.5 max-lg:static max-lg:-order-1 max-lg:grid-cols-2">
      <Field>
        <FieldLabel htmlFor="article-kind">{m.article_editor_kind()}</FieldLabel>
        <Select items={kinds} value={content.kind} disabled={disabled} onValueChange={(kind) => onChange({ kind })}>
          <SelectTrigger id="article-kind" className="w-full">
            <SelectValue placeholder={m.article_editor_choose()} />
          </SelectTrigger>
          <SelectContent>
            {WRITABLE_KINDS.map((kind) => (
              <SelectItem key={kind} value={kind}>
                {kinds[kind]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      {content.kind === "notice" && (
        <Field>
          <FieldLabel htmlFor="article-category">{m.article_editor_category()}</FieldLabel>
          <Select
            items={categories}
            value={content.category}
            disabled={disabled}
            onValueChange={(category) => onChange({ category })}
          >
            <SelectTrigger id="article-category" className="w-full">
              <SelectValue placeholder={m.article_editor_choose()} />
            </SelectTrigger>
            <SelectContent>
              {NOTICE_CATEGORIES.map((category) => (
                <SelectItem key={category} value={category}>
                  {categories[category]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}

      <CoverField cover={content.cover} onChange={(cover) => onChange({ cover })} />

      <Field>
        <FieldLabel htmlFor="article-source">{m.article_editor_source()}</FieldLabel>
        <Input
          id="article-source"
          dir="auto"
          autoComplete="off"
          disabled={disabled}
          value={content.source}
          onChange={(event) => onChange({ source: event.target.value })}
        />
      </Field>

      {children}
    </aside>
  );
}
