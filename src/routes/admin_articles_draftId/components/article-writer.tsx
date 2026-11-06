import { Link } from "@tanstack/react-router";
import { NodeSelection, Selection } from "@tiptap/pm/state";
import { EditorContent } from "@tiptap/react";
import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { Separator } from "#/components/primitive/separator/separator";
import { Textarea } from "#/components/primitive/textarea/textarea";
import { CATEGORY_LABELS } from "#/components/shared/article/content";
import { articleDirection, lineDirection } from "#/lib/persian-text";
import { ArticleStateBadge } from "#/components/shared/article-state/article-state";
import { KIND_LABELS } from "#/lib/university/feed";
import { formatIranClock, formatIranDate } from "#/lib/iran-time";
import {
  articleContentSchema,
  KIND_CATEGORY,
  type ArticleContent,
  type ArticleDraftState,
} from "#/orpc/article-draft/content";
import type { ArticleDraft } from "#/orpc/article-draft/contract";
import { EMPTY_BODY, type ArticleBody } from "#/orpc/home-feed/article-body";
import { m } from "#/paraglide/messages";
import type { Locale } from "#/paraglide/runtime";
import { ArticleFilesContext, createArticleUploads } from "../article-uploads";
import { useArticleActions } from "../hooks/use-article-actions";
import type { SaveStatus } from "#/lib/autosave";
import { useAutosave } from "../hooks/use-autosave";
import { showBody, useBodyEditor } from "../hooks/use-body-editor";
import { BlockBar } from "./block-bar";
import { EditorToolbar } from "./editor-toolbar";
import { EnglishStart, LanguageTabs } from "./language-tabs";
import { SettingsPanel } from "./settings-panel";
import { PanelActions, TopActions } from "./state-actions";

/*===== Typing =====*/

/** Enter moves on, since a title or summary has no lines. It also confirms a Persian keyboard's composition, which must not. */
function nextOnEnter(next: () => void) {
  return (event: React.KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    next();
  };
}

/** Pasted text can bring line breaks, which neither text has. */
function oneLine(text: string): string {
  return text.replaceAll(/\s*\n\s*/g, " ");
}

const sameBody = (one: ArticleBody, other: ArticleBody) => JSON.stringify(one) === JSON.stringify(other);

/*===== Article Writer =====*/

/**
 * The writing page: the article in its real column and fonts, with its settings beside it. Everything typed here saves
 * itself, and nothing reaches visitors until it's published.
 */
export function ArticleWriter({ draft }: { draft: ArticleDraft }) {
  // Through the schema, so its keys are in the order everything after this writes them, not in the order the database does.
  const [content, setContent] = useState(() => articleContentSchema.parse(draft.content));
  const [uploading, setUploading] = useState(false);
  const [language, setLanguage] = useState<Locale>("fa");
  const autosave = useAutosave({ draft, content, uploading });
  const { status, standing } = autosave;
  const [inTextField, setInTextField] = useState(false);
  const article = useRef<HTMLElement>(null);

  /*------ Files ------*/
  const [uploads] = useState(() => createArticleUploads({ draftId: draft.id, onBusy: setUploading }));

  const change = (patch: Partial<ArticleContent>) => setContent((old) => ({ ...old, ...patch }));

  /*------ The Version Being Written ------*/
  // Null on the English tab of an article with no English version.
  const version = language === "fa" ? content : content.en;

  const changeText = (patch: { title: string } | { summary: string }) =>
    setContent((old) => {
      if (language === "fa") return { ...old, ...patch };
      return old.en ? { ...old, en: { ...old.en, ...patch } } : old;
    });

  /*------ Bodies ------*/
  // An editor each, so undo, the caret and an upload on its way stay with their own version.
  const persian = useBodyEditor({
    language: "fa",
    body: content.body,
    uploads,
    onChange: (body) => setContent((old) => (sameBody(old.body, body) ? old : { ...old, body })),
  });
  const english = useBodyEditor({
    language: "en",
    body: content.en?.body ?? EMPTY_BODY,
    uploads,
    onChange: (body) =>
      setContent((old) => (!old.en || sameBody(old.en.body, body) ? old : { ...old, en: { ...old.en, body } })),
  });
  const editor = language === "fa" ? persian : english;

  /*------ The English Version ------*/
  const startEnglish = (en: NonNullable<ArticleContent["en"]>) => {
    change({ en });
    if (english) showBody({ editor: english, body: en.body });
    requestAnimationFrame(() => document.querySelector<HTMLElement>("#article-title")?.focus());
  };

  const removeEnglish = () => {
    change({ en: null });
    if (english) showBody({ editor: english, body: EMPTY_BODY });
  };

  /*------ Moving Between States ------*/
  const actions = useArticleActions({
    draftId: draft.id,
    autosave,
    onAnswer: (answer) => {
      const next = autosave.adopt(answer);
      setContent(next);
      if (persian) showBody({ editor: persian, body: next.body });
      if (english) showBody({ editor: english, body: next.en?.body ?? EMPTY_BODY });
    },
  });
  // Once this page can't save any more, its text stays to be read and copied. During an action it's only for a moment.
  const readOnly = status.kind === "stale" || actions.busy;
  const canAct = !readOnly && !uploading;

  const files = useMemo(
    () => ({ fileUrl: (key: string) => `${draft.filesUrl}${key}`, uploads, readOnly }),
    [draft.filesUrl, uploads, readOnly],
  );

  useEffect(() => {
    persian?.setEditable(!readOnly, false);
    english?.setEditable(!readOnly, false);
  }, [persian, english, readOnly]);

  /*------ Title and Summary ------*/
  const textFieldProps = {
    variant: "bare",
    rows: 1,
    disabled: readOnly,
    spellCheck: false,
    onFocus: () => {
      setInTextField(true);
      // A selected block would keep its edge with the focus somewhere else.
      if (editor?.state.selection instanceof NodeSelection) {
        const { doc, selection, tr } = editor.state;
        editor.view.dispatch(tr.setSelection(Selection.near(doc.resolve(selection.to))));
      }
    },
    onBlur: () => setInTextField(false),
  } as const;

  return (
    <div className="pb-section edit-ring">
      {/*===== Top Bar =====*/}
      <header className="sticky top-0 z-30 flex h-admin-bar items-center gap-3 border-b bg-card px-gutter">
        <Link
          to="/admin/articles"
          className={buttonVariants({ variant: "ghost", size: "sm", className: "-ms-3 text-heading" })}
        >
          <ArrowRightIcon data-icon="inline-start" className="ltr:rotate-180" />
          {m.article_admin_title()}
        </Link>
        <ArticleStateBadge state={standing.state} />
        <SaveLine status={status} uploading={uploading} />
        <TopActions
          state={standing.state}
          pageId={draft.pageId}
          content={content}
          publishAt={standing.publishAt}
          publishedOn={standing.publishedOn}
          language={language}
          disabled={!canAct}
          actions={actions}
          onShowLanguage={setLanguage}
        />
      </header>

      <SaveBand status={status} />
      <StateBand {...standing} />

      <ArticleFilesContext.Provider value={files}>
        <div className="grid grid-cols-writer items-start justify-center gap-6 px-gutter pt-6 xl:gap-10">
          {/*===== Writing Column =====*/}
          <div className="min-w-0">
            <h1 className="sr-only">{m.article_editor_page_title()}</h1>
            <LanguageTabs
              language={language}
              en={content.en}
              disabled={readOnly}
              onChange={setLanguage}
              onRemoveEnglish={removeEnglish}
            >
              {version ? (
                // Its own for each version, like its editor below: what's undone in one has no place in the other.
                <EditorToolbar key={language} editor={editor} disabled={inTextField || readOnly} />
              ) : (
                <EnglishStart
                  disabled={readOnly}
                  onWrite={() => startEnglish({ title: "", summary: "", body: EMPTY_BODY })}
                  onCopy={() => startEnglish({ title: content.title, summary: content.summary, body: content.body })}
                />
              )}

              {/* The editors stay put under an English version that doesn't exist yet, so neither has to start over. */}
              <article
                ref={article}
                hidden={!version}
                dir={articleDirection(language)}
                lang={language}
                className="relative grid gap-3 caret-edit"
              >
                <Kicker content={content} language={language} />
                <div className="text-h2 text-heading">
                  <Textarea
                    {...textFieldProps}
                    key={language}
                    id="article-title"
                    dir={lineDirection({ line: version?.title ?? "", language })}
                    aria-label={m.article_editor_title_placeholder({}, { locale: language })}
                    placeholder={m.article_editor_title_placeholder({}, { locale: language })}
                    value={version?.title ?? ""}
                    onChange={(event) => changeText({ title: oneLine(event.target.value) })}
                    onKeyDown={nextOnEnter(() => document.querySelector<HTMLElement>("#article-summary")?.focus())}
                  />
                </div>
                <div className="mt-2 text-body-lg">
                  <Textarea
                    {...textFieldProps}
                    key={language}
                    id="article-summary"
                    dir={lineDirection({ line: version?.summary ?? "", language })}
                    aria-label={m.article_editor_summary_placeholder({}, { locale: language })}
                    placeholder={m.article_editor_summary_placeholder({}, { locale: language })}
                    value={version?.summary ?? ""}
                    onChange={(event) => changeText({ summary: oneLine(event.target.value) })}
                    onKeyDown={nextOnEnter(() => editor?.commands.focus("start"))}
                  />
                </div>
                <Separator className="my-2" />
                <div hidden={language !== "fa"}>
                  <EditorContent editor={persian} />
                </div>
                <div id="article-body-en" hidden={language !== "en"}>
                  <EditorContent editor={english} />
                </div>
                <BlockBar key={language} editor={editor} articleRef={article} hidden={inTextField || !version} />
              </article>
            </LanguageTabs>
          </div>

          {/*===== Settings =====*/}
          <SettingsPanel content={content} disabled={readOnly} onChange={change}>
            <PanelActions
              state={standing.state}
              publishedOn={standing.publishedOn}
              disabled={!canAct}
              actions={actions}
            />
          </SettingsPanel>
        </div>
      </ArticleFilesContext.Provider>
    </div>
  );
}

/*===== Kicker =====*/

/** What the article will be filed under, set as the article page sets it, in the language of the version being written. */
function Kicker({ content, language }: { content: ArticleContent; language: Locale }) {
  if (!content.kind) return null;

  const inLanguage = { locale: language };
  const kind = KIND_LABELS[content.kind];
  const category = content.kind === "notice" ? content.category : KIND_CATEGORY[content.kind];
  const categoryName = category ? CATEGORY_LABELS[category]({}, inLanguage) : "";

  return (
    <p className="flex items-center gap-2 text-kicker font-bold text-brand-text before:block before:h-1 before:w-4 before:rounded-xs before:bg-highlight">
      <span>{kind.one({}, inLanguage)}</span>
      {categoryName && categoryName !== kind.many({}, inLanguage) && (
        <>
          <span aria-hidden className="size-1 rounded-full bg-current opacity-50" />
          <span>{categoryName}</span>
        </>
      )}
    </p>
  );
}

/*===== State Band =====*/

/** What this state means for what visitors get, where it isn't simply what's on the page. */
function StateBand({
  state,
  publishAt,
  publishMissedAt,
}: {
  state: ArticleDraftState;
  publishAt: Date | null;
  publishMissedAt: Date | null;
}) {
  if (publishMissedAt) {
    return (
      <p
        role="alert"
        className="border-b bg-warning-surface px-4 py-2 text-center text-body-sm font-medium text-warning"
      >
        {m.article_band_missed({ date: formatIranDate(publishMissedAt), time: formatIranClock(publishMissedAt) })}
      </p>
    );
  }

  const text =
    state === "scheduled" && publishAt
      ? m.article_band_scheduled({ date: formatIranDate(publishAt), time: formatIranClock(publishAt) })
      : state === "changed"
        ? m.article_band_changed()
        : null;
  if (!text) return null;

  return <p className="border-b bg-edit-surface px-4 py-2 text-center text-body-sm font-medium text-heading">{text}</p>;
}

/*===== Save Status =====*/

function SaveLine({ status, uploading }: { status: SaveStatus; uploading: boolean }) {
  const saved = status.kind === "saved" && !uploading;

  return (
    <span aria-live="polite" className="inline-flex items-center gap-1 text-body-sm text-muted-foreground">
      {saved && <CheckIcon aria-hidden className="size-4" />}
      {saved && m.article_editor_saved()}
      {status.kind === "saved" && uploading && m.article_editor_uploading()}
      {status.kind === "saving" && m.article_editor_saving()}
      {status.kind === "failed" && m.article_editor_not_saved()}
    </span>
  );
}

/** What went wrong with saving, and for a page that can't save any more, the way out. */
function SaveBand({ status }: { status: SaveStatus }) {
  if (status.kind !== "failed" && status.kind !== "stale") return null;

  return (
    <div
      role="alert"
      className="flex items-center justify-center gap-3 border-b bg-warning-surface px-4 py-2 text-center text-body-sm font-medium text-warning"
    >
      {status.message}
      {status.kind === "stale" && (
        <Button variant="edit" size="xs" onClick={() => window.location.reload()}>
          {m.article_editor_reload()}
        </Button>
      )}
    </div>
  );
}
