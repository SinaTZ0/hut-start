import { CopyIcon, PlusIcon, Trash2Icon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "#/components/primitive/button/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/primitive/tabs/tabs";
import { LOCALE_NAMES } from "#/lib/locale";
import type { ArticleContent } from "#/orpc/article-draft/content";
import { isEnglishWhole } from "#/orpc/article-draft/validation";
import { m } from "#/paraglide/messages";
import { getLocale, type Locale } from "#/paraglide/runtime";
import { ConfirmAction } from "#/components/shared/confirm-action/confirm-action";

/*===== Language Tabs =====*/

/** How far along the English version is, since half of one holds up publishing (the plan's rule 6). */
function englishStatus(en: ArticleContent["en"]): string {
  if (!en) return m.article_english_none();
  return isEnglishWhole(en) ? m.article_english_complete() : m.article_english_incomplete();
}

/** The article's two versions, and everything below them as the panel of the one being written. */
export function LanguageTabs({
  language,
  en,
  disabled,
  onChange,
  onRemoveEnglish,
  children,
}: {
  language: Locale;
  en: ArticleContent["en"];
  disabled: boolean;
  onChange: (language: Locale) => void;
  onRemoveEnglish: () => void;
  children: ReactNode;
}) {
  return (
    <Tabs value={language} onValueChange={(next: Locale) => onChange(next)}>
      <div className="mb-3 flex items-center justify-between gap-4">
        <TabsList aria-label={m.article_language_label()}>
          <TabsTrigger value="fa" lang="fa">
            {LOCALE_NAMES.fa}
          </TabsTrigger>
          <TabsTrigger value="en" lang="en">
            {LOCALE_NAMES.en}
            <span aria-hidden className="text-caption font-normal">
              ·
            </span>
            <span lang={getLocale()} className="text-caption font-normal">
              {englishStatus(en)}
            </span>
          </TabsTrigger>
        </TabsList>
        {language === "en" && en && (
          <ConfirmAction
            label={m.article_english_remove()}
            question={m.article_english_remove_question()}
            detail={m.article_english_remove_detail()}
            variant="ghost"
            icon={<Trash2Icon aria-hidden data-icon="inline-start" />}
            disabled={disabled}
            onConfirm={onRemoveEnglish}
          />
        )}
      </div>
      {/* One panel that follows the tabs: what's in it stays mounted, so each version's editor keeps its place. */}
      <TabsContent value={language}>{children}</TabsContent>
    </Tabs>
  );
}

/*===== No English Version Yet =====*/

/** What the English tab shows until there's a version, with the ways to start one. */
export function EnglishStart({
  disabled,
  onWrite,
  onCopy,
}: {
  disabled: boolean;
  onWrite: () => void;
  onCopy: () => void;
}) {
  return (
    <section className="grid justify-items-start gap-3 rounded-lg border border-dashed border-edit bg-card p-6">
      <h2 className="text-h4 text-heading">{m.article_english_none_title()}</h2>
      <p className="text-body text-muted-foreground">{m.article_english_none_body()}</p>
      <div className="flex gap-3">
        <Button variant="edit" disabled={disabled} onClick={onWrite}>
          <PlusIcon data-icon="inline-start" />
          {m.article_english_write()}
        </Button>
        <Button variant="edit-quiet" disabled={disabled} onClick={onCopy}>
          <CopyIcon data-icon="inline-start" />
          {m.article_english_copy()}
        </Button>
      </div>
    </section>
  );
}
