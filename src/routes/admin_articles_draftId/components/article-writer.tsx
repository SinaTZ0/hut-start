import { Link } from "@tanstack/react-router";
import { EditorState, NodeSelection, Selection } from "@tiptap/pm/state";
import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor } from "@tiptap/react";
import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { Separator } from "#/components/primitive/separator/separator";
import { Textarea } from "#/components/primitive/textarea/textarea";
import { CATEGORY_LABELS } from "#/components/shared/article/content";
import { persianLineDirection } from "#/lib/persian-text";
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
import type { ArticleBody } from "#/orpc/home-feed/article-body";
import { m } from "#/paraglide/messages";
import { ARTICLE_EXTENSIONS, flattenPastedCells, storableBody } from "../article-extensions";
import { ArticleFileInput, ArticleFilesContext, createArticleUploads } from "../article-uploads";
import { useArticleActions } from "../hooks/use-article-actions";
import { useAutosave, type SaveStatus } from "../hooks/use-autosave";
import { BlockBar } from "./block-bar";
import { EditorToolbar } from "./editor-toolbar";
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

/*===== Article Writer =====*/

/**
 * The writing page: the article in its real column and fonts, with its settings beside it. Everything typed here saves
 * itself, and nothing reaches visitors until it's published.
 */
export function ArticleWriter({ draft }: { draft: ArticleDraft }) {
  // Through the schema, so its keys are in the order everything after this writes them, not in the order the database does.
  const [content, setContent] = useState(() => articleContentSchema.parse(draft.content));
  const [uploading, setUploading] = useState(false);
  const autosave = useAutosave({ draft, content, uploading });
  const { status, standing } = autosave;
  const [inTextField, setInTextField] = useState(false);
  const article = useRef<HTMLElement>(null);

  /*------ Files ------*/
  const [uploads] = useState(() => createArticleUploads({ draftId: draft.id, onBusy: setUploading }));

  const change = (patch: Partial<ArticleContent>) => setContent((old) => ({ ...old, ...patch }));

  /*------ Body ------*/
  const changeBody = (body: ArticleBody) =>
    setContent((old) => (JSON.stringify(old.body) === JSON.stringify(body) ? old : { ...old, body }));

  // Once, since the editor would have to rebuild its plugins for new ones.
  const [extensions] = useState(() => [
    ...ARTICLE_EXTENSIONS,
    Placeholder.configure({ placeholder: m.article_editor_body_placeholder() }),
    ArticleFileInput.configure({ uploads }),
  ]);

  const editor = useEditor({
    extensions,
    // The server draws no editor: without this, the first render in the browser wouldn't match what it sent.
    immediatelyRender: false,
    // An empty document isn't valid to the editor, which starts its own empty line when given nothing.
    content: content.body.content.length > 0 ? content.body : undefined,
    editorProps: {
      transformPastedHTML: flattenPastedCells,
      attributes: {
        class: "article-writing min-h-48",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": m.article_editor_body_placeholder(),
        spellcheck: "false",
      },
    },
    onUpdate: ({ editor: updated }) => changeBody(storableBody(updated.getJSON())),
  });

  /*------ Moving Between States ------*/
  const actions = useArticleActions({
    draftId: draft.id,
    autosave,
    onAnswer: (answer) => {
      const next = autosave.adopt(answer);
      setContent(next);
      if (!editor) return;
      // The same text, unless a publish cleaned it or changes were discarded. Left alone, it keeps its caret.
      if (JSON.stringify(storableBody(editor.getJSON())) !== JSON.stringify(next.body)) {
        editor.commands.setContent(next.body.content.length > 0 ? next.body : "", { emitUpdate: false });
      }
      // A new state with the same plugins is how undo's history is emptied. Undo stops here, because the publish has deleted
      // the files of what it would bring back (rule 7), and a discard is what the admin was asked about.
      const { doc, selection, plugins } = editor.state;
      editor.view.updateState(EditorState.create({ doc, selection, plugins }));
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
    editor?.setEditable(!readOnly, false);
  }, [editor, readOnly]);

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
          disabled={!canAct}
          actions={actions}
        />
      </header>

      <SaveBand status={status} />
      <StateBand {...standing} />

      <ArticleFilesContext.Provider value={files}>
        <div className="grid grid-cols-writer items-start justify-center gap-6 px-gutter pt-6 xl:gap-10">
          {/*===== Writing Column =====*/}
          <div className="min-w-0">
            <h1 className="sr-only">{m.article_editor_page_title()}</h1>
            <EditorToolbar editor={editor} disabled={inTextField || readOnly} />

            <article ref={article} dir="rtl" lang="fa" className="relative grid gap-3 caret-edit">
              <Kicker content={content} />
              <div className="text-h2 text-heading">
                <Textarea
                  {...textFieldProps}
                  id="article-title"
                  dir={persianLineDirection(content.title)}
                  aria-label={m.article_editor_title_placeholder()}
                  placeholder={m.article_editor_title_placeholder()}
                  value={content.title}
                  onChange={(event) => change({ title: oneLine(event.target.value) })}
                  onKeyDown={nextOnEnter(() => document.querySelector<HTMLElement>("#article-summary")?.focus())}
                />
              </div>
              <div className="mt-2 text-body-lg">
                <Textarea
                  {...textFieldProps}
                  id="article-summary"
                  dir={persianLineDirection(content.summary)}
                  aria-label={m.article_editor_summary_placeholder()}
                  placeholder={m.article_editor_summary_placeholder()}
                  value={content.summary}
                  onChange={(event) => change({ summary: oneLine(event.target.value) })}
                  onKeyDown={nextOnEnter(() => editor?.commands.focus("start"))}
                />
              </div>
              <Separator className="my-2" />
              <EditorContent editor={editor} />
              <BlockBar editor={editor} articleRef={article} hidden={inTextField} />
            </article>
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

/** What the article will be filed under, set as the article page sets it. */
function Kicker({ content }: { content: ArticleContent }) {
  if (!content.kind) return null;

  const kind = KIND_LABELS[content.kind];
  const category = content.kind === "notice" ? content.category : KIND_CATEGORY[content.kind];
  const categoryName = category ? CATEGORY_LABELS[category]() : "";

  return (
    <p className="flex items-center gap-2 text-kicker font-bold text-brand-text before:block before:h-1 before:w-4 before:rounded-xs before:bg-highlight">
      <span>{kind.one()}</span>
      {categoryName && categoryName !== kind.many() && (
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
