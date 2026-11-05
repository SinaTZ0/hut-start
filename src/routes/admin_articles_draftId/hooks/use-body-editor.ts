import { Placeholder } from "@tiptap/extensions";
import { EditorState } from "@tiptap/pm/state";
import { useEditor, type Editor } from "@tiptap/react";
import { useState } from "react";

import type { ArticleBody } from "#/orpc/home-feed/article-body";
import { m } from "#/paraglide/messages";
import type { Locale } from "#/paraglide/runtime";
import { ARTICLE_EXTENSIONS, flattenPastedCells, LineDirection, storableBody } from "../article-extensions";
import { ArticleFileInput, type ArticleUploads } from "../article-uploads";

/*===== Editor =====*/

/** The editor for one version's body. */
export function useBodyEditor({
  language,
  body,
  uploads,
  onChange,
}: {
  language: Locale;
  /** What it starts with. After that, `showBody` changes it. */
  body: ArticleBody;
  uploads: ArticleUploads;
  onChange: (body: ArticleBody) => void;
}) {
  const label = m.article_editor_body_placeholder({}, { locale: language });

  // Once, since the editor would have to rebuild its plugins for new ones.
  const [extensions] = useState(() => [
    ...ARTICLE_EXTENSIONS,
    LineDirection.configure({ language }),
    Placeholder.configure({ placeholder: label }),
    ArticleFileInput.configure({ uploads }),
  ]);

  return useEditor({
    extensions,
    // The server draws no editor: without this, the first render in the browser wouldn't match what it sent.
    immediatelyRender: false,
    // An empty document isn't valid to the editor, which starts its own empty line when given nothing.
    content: body.content.length > 0 ? body : undefined,
    editorProps: {
      transformPastedHTML: flattenPastedCells,
      attributes: {
        class: "article-writing min-h-48",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        spellcheck: "false",
      },
    },
    onUpdate: ({ editor }) => onChange(storableBody(editor.getJSON())),
  });
}

/*===== Showing a New Body =====*/

/**
 * Puts text the page didn't type into the editor: the server's answer, or a version started or removed. Undo stops here,
 * because a publish has deleted the files of what it would bring back (rule 7), a discard or a removal is what the admin was
 * asked about, and a version just started has nothing to go back to.
 */
export function showBody({ editor, body }: { editor: Editor; body: ArticleBody }): void {
  // The same text, unless a publish cleaned it or changes were discarded. Left alone, it keeps its caret.
  if (JSON.stringify(storableBody(editor.getJSON())) !== JSON.stringify(body)) {
    editor.commands.setContent(body.content.length > 0 ? body : "", { emitUpdate: false });
  }
  // A new state with the same plugins is how undo's history is emptied.
  const { doc, selection, plugins } = editor.state;
  editor.view.updateState(EditorState.create({ doc, selection, plugins }));
}
