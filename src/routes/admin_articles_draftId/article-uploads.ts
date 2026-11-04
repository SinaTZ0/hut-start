import { ORPCError } from "@orpc/client";
import { Extension, type Editor, type JSONContent } from "@tiptap/core";
import { NodeSelection, Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { createContext, useContext } from "react";

import { toast } from "#/components/primitive/toast/toast";
import { describeApiFailure } from "#/lib/api-error";
import { FILE_MAX_BYTES } from "#/lib/stored-file";
import type { ArticleFile, ArticlePhoto } from "#/orpc/article-draft/contract";
import { client } from "#/orpc/client";
import { MEDIA_MAX_BYTES } from "#/orpc/media/constants";
import { m } from "#/paraglide/messages";

/*===== Picking =====*/

/** Opens the browser's file dialog. A dialog closed without choosing never answers, which leaves nothing waiting on it. */
export function pickFiles({ accept, multiple = false }: { accept: string; multiple?: boolean }): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.multiple = multiple;
    input.addEventListener("change", () => resolve([...(input.files ?? [])]));
    input.click();
  });
}

/*===== Uploading =====*/

export type ArticleUploads = {
  photo: (file: File) => Promise<ArticlePhoto | null>;
  file: (file: File) => Promise<ArticleFile | null>;
};

function showRefusal(message: string): null {
  toast.add({ title: message, type: "error" });
  return null;
}

/**
 * Sends files to the working copy, one call per file. A failure is the admin's to read, as a message, and the caller just
 * gets nothing to insert.
 *
 * @param onBusy Told when the first starts and the last ends, since leaving the page in between loses the file's place.
 */
export function createArticleUploads({
  draftId,
  onBusy,
}: {
  draftId: string;
  onBusy: (busy: boolean) => void;
}): ArticleUploads {
  let running = 0;

  async function send<Result>(call: () => Promise<Result>): Promise<Result | null> {
    running += 1;
    onBusy(true);
    try {
      return await call();
    } catch (error) {
      const fallback = m.article_editor_upload_failed();
      // The API's own words about the file, or about a draft another tab has deleted.
      const known = error instanceof ORPCError && error.code === "NOT_FOUND" ? m.article_editor_gone() : null;
      return showRefusal(known ?? describeApiFailure({ error, fallback }).message ?? fallback);
    } finally {
      running -= 1;
      if (running === 0) onBusy(false);
    }
  }

  return {
    // Too big is stopped here too: the proxy would cut it off, with no message of ours.
    photo: (file) =>
      file.size > MEDIA_MAX_BYTES
        ? Promise.resolve(showRefusal(m.media_error_too_big({ max: MEDIA_MAX_BYTES / 1024 / 1024 })))
        : send(() => client.articleDraft.uploadPhoto({ id: draftId, file })),
    file: (file) =>
      file.size > FILE_MAX_BYTES
        ? Promise.resolve(showRefusal(m.edit_file_too_big({ max: FILE_MAX_BYTES / 1024 / 1024 })))
        : send(() => client.articleDraft.uploadFile({ id: draftId, file })),
  };
}

/*===== What the Page's Blocks Share =====*/

export type ArticleFiles = {
  /** Where a browser gets a place in the bucket. */
  fileUrl: (key: string) => string;
  uploads: ArticleUploads;
  readOnly: boolean;
};

export const ArticleFilesContext = createContext<ArticleFiles | null>(null);

export function useArticleFiles(): ArticleFiles {
  const files = useContext(ArticleFilesContext);
  if (!files) throw new Error("useArticleFiles: no ArticleFilesContext above this");
  return files;
}

/*===== Where a New Block Goes =====*/

const isEmptyParagraph = (node: { type: { name: string }; childCount: number }) =>
  node.type.name === "paragraph" && node.childCount === 0;

/** Between blocks: at an empty line the caret is on, or else after the block it's in or the one selected. */
function insertionPoint(state: EditorState, near = state.selection.$from.pos): number {
  const { selection, doc } = state;
  if (selection instanceof NodeSelection && near === selection.from) return selection.to;
  const $near = doc.resolve(near);
  if ($near.depth === 0) return near;
  return isEmptyParagraph($near.node(1)) ? $near.before(1) : $near.after(1);
}

/*===== While It's on Its Way =====*/
// The photo or file has its place in the article as soon as it's picked, with a line saying it's on its way. That's a
// decoration, not part of the document, so nothing half-uploaded can be saved or undone, and the place follows any typing.

type PlaceholderAction = { add?: { id: object; at: number; dom: HTMLElement }; remove?: object };

const placeholdersKey = new PluginKey<DecorationSet>("articleUploadPlaceholders");

const UploadPlaceholders = new Plugin<DecorationSet>({
  key: placeholdersKey,
  state: {
    init: () => DecorationSet.empty,
    apply(tr, old) {
      let set = old.map(tr.mapping, tr.doc);
      const action = tr.getMeta(placeholdersKey) as PlaceholderAction | undefined;
      if (action?.add) {
        const { id, at, dom } = action.add;
        // On the far side of what's inserted at its place, so several files arrive in the order they were picked.
        set = set.add(tr.doc, [Decoration.widget(at, dom, { id, side: 1, ignoreSelection: true })]);
      }
      if (action?.remove) set = set.remove(set.find(undefined, undefined, (spec) => spec.id === action.remove));
      return set;
    },
  },
  props: { decorations: (state: EditorState) => placeholdersKey.getState(state) },
});

function placeholderElement(preview: File | undefined): { dom: HTMLElement; done: () => void } {
  const dom = document.createElement("div");
  dom.className = "article-uploading";
  let previewUrl: string | undefined;
  if (preview?.type.startsWith("image/")) {
    previewUrl = URL.createObjectURL(preview);
    const image = document.createElement("img");
    image.src = previewUrl;
    image.alt = "";
    dom.append(image);
  }
  const line = document.createElement("span");
  line.textContent = m.article_editor_uploading();
  dom.append(line);
  return {
    dom,
    done: () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
  };
}

/** Whether what the admin is doing elsewhere should be left alone when a block arrives. */
function typingElsewhere(): boolean {
  return document.activeElement?.matches("input, textarea") ?? false;
}

/**
 * Holds a place in the article while `work` uploads, and gives it a way to fill that place. Arriving blocks are selected
 * only if the article hasn't been touched since: a slow upload mustn't pull the caret from a sentence being typed.
 */
async function intoPlace({
  editor,
  at,
  preview,
  work,
}: {
  editor: Editor;
  at: number;
  preview: File | undefined;
  work: (insert: (block: JSONContent) => void) => Promise<void>;
}): Promise<void> {
  const id = {};
  const { dom, done } = placeholderElement(preview);
  const add: PlaceholderAction = { add: { id, at, dom } };
  editor.view.dispatch(editor.state.tr.setMeta(placeholdersKey, add));
  let knownDoc = editor.state.doc;

  const insert = (block: JSONContent) => {
    const { state, view } = editor;
    const set = placeholdersKey.getState(state);
    const place = set?.find(undefined, undefined, (spec) => spec.id === id)[0]?.from ?? insertionPoint(state);
    const node = state.schema.nodeFromJSON(block);
    const there = state.doc.nodeAt(place);
    const replacesLine =
      there && isEmptyParagraph(there) && place + there.nodeSize < state.doc.content.size ? there.nodeSize : 0;

    const tr = state.tr.replaceWith(place, place + replacesLine, node);
    const untouched = state.doc === knownDoc && !typingElsewhere();
    if (untouched) tr.setSelection(NodeSelection.create(tr.doc, place)).scrollIntoView();
    view.dispatch(tr);
    if (untouched) view.focus();
    knownDoc = editor.state.doc;
  };

  try {
    await work(insert);
  } finally {
    done();
    if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(placeholdersKey, { remove: id }));
  }
}

/*===== Adding =====*/

const photoBlock = ({ src, width, height }: ArticlePhoto): JSONContent => ({
  type: "image",
  attrs: { src, alt: "", width, height },
});

/** Photos as separate blocks, which pair up by themselves as they do on the page. */
export function addPhotos({
  editor,
  uploads,
  files,
  at = insertionPoint(editor.state),
}: {
  editor: Editor;
  uploads: ArticleUploads;
  files: File[];
  at?: number;
}): Promise<void> {
  return intoPlace({
    editor,
    at,
    preview: files[0],
    work: async (insert) => {
      for (const file of files) {
        const photo = await uploads.photo(file);
        if (photo && !editor.isDestroyed) insert(photoBlock(photo));
      }
    },
  });
}

/** One after another, in the order picked, and what uploaded even if some didn't. */
export async function uploadAllPhotos({
  uploads,
  files,
}: {
  uploads: ArticleUploads;
  files: File[];
}): Promise<ArticlePhoto[]> {
  const photos: ArticlePhoto[] = [];
  for (const file of files) {
    const photo = await uploads.photo(file);
    if (photo) photos.push(photo);
  }
  return photos;
}

/** One photo set, once all its photos are in. */
export function addGallery({
  editor,
  uploads,
  files,
}: {
  editor: Editor;
  uploads: ArticleUploads;
  files: File[];
}): Promise<void> {
  return intoPlace({
    editor,
    at: insertionPoint(editor.state),
    preview: files[0],
    work: async (insert) => {
      const photos = await uploadAllPhotos({ uploads, files });
      if (photos.length === 0 || editor.isDestroyed) return;
      insert({ type: "gallery", attrs: { images: photos.map(({ src }) => ({ src, alt: "" })) } });
    },
  });
}

export function addFiles({
  editor,
  uploads,
  files,
  at = insertionPoint(editor.state),
}: {
  editor: Editor;
  uploads: ArticleUploads;
  files: File[];
  at?: number;
}): Promise<void> {
  return intoPlace({
    editor,
    at,
    preview: undefined,
    work: async (insert) => {
      for (const file of files) {
        const stored = await uploads.file(file);
        if (stored && !editor.isDestroyed) insert({ type: "attachment", attrs: stored });
      }
    },
  });
}

/*===== Files Dropped or Pasted =====*/

/** Photos and other files go their own ways. Whatever isn't allowed is refused by the server, in its own words. */
function addDropped({
  editor,
  uploads,
  files,
  at,
}: {
  editor: Editor;
  uploads: ArticleUploads;
  files: File[];
  at: number;
}): void {
  const photos = files.filter((file) => file.type.startsWith("image/"));
  const others = files.filter((file) => !file.type.startsWith("image/"));
  if (photos.length > 0) void addPhotos({ editor, uploads, files: photos, at });
  if (others.length > 0) void addFiles({ editor, uploads, files: others, at });
}

/**
 * A file dropped on the article uploads rather than the browser opening it, which would leave the page. A pasted image
 * does too, but not when the clipboard also holds HTML: Word puts a picture of what was copied there beside its text.
 */
export const ArticleFileInput = Extension.create<{ uploads: ArticleUploads | null }>({
  name: "articleFileInput",
  addOptions: () => ({ uploads: null }),
  addProseMirrorPlugins() {
    const { editor } = this;
    const { uploads } = this.options;
    if (!uploads) return [UploadPlaceholders];

    return [
      UploadPlaceholders,
      new Plugin({
        props: {
          handleDrop(view: EditorView, event) {
            const files = [...(event.dataTransfer?.files ?? [])];
            if (files.length === 0) return false;
            const dropped = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
            const at = insertionPoint(view.state, dropped ?? view.state.doc.content.size);
            addDropped({ editor, uploads, files, at });
            return true;
          },
          handlePaste(view: EditorView, event) {
            const files = [...(event.clipboardData?.files ?? [])];
            if (files.length === 0 || event.clipboardData?.getData("text/html")) return false;
            addDropped({ editor, uploads, files, at: insertionPoint(view.state) });
            return true;
          },
        },
      }),
    ];
  },
});
