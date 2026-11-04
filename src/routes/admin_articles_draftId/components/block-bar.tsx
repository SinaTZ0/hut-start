import { useEditorState, type Editor } from "@tiptap/react";
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, RefreshCwIcon, Trash2Icon } from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";

import { Button } from "#/components/primitive/button/button";
import { Input } from "#/components/primitive/input/input";
import { fileAccept, FILE_FORMATS } from "#/lib/stored-file";
import { MEDIA_ACCEPTED_TYPES } from "#/orpc/media/constants";
import { m } from "#/paraglide/messages";
import { moveBlock, removeBlock, selectedBlock, setBlockAttrs, type SelectedBlock } from "../article-blocks";
import { pickFiles, useArticleFiles } from "../article-uploads";

/*===== Replacing =====*/

/**
 * Finds the block by what it holds, since it may have moved while the new file uploaded. A block removed in the meantime
 * stays removed, and its old file stays in storage until the next publish (the plan's rule 7), so undo can bring it back.
 */
function updateBlockHolding({
  editor,
  name,
  place,
  attrs,
}: {
  editor: Editor;
  name: string;
  place: string;
  attrs: Record<string, unknown>;
}): void {
  const key = name === "image" ? "src" : "href";
  let found: number | undefined;
  editor.state.doc.forEach((block, offset) => {
    if (block.type.name === name && block.attrs[key] === place) found = offset;
  });
  if (found !== undefined) setBlockAttrs({ editor, pos: found, attrs });
}

/*===== Bar's Parts =====*/

function BarButton({
  label,
  icon,
  showLabel = false,
  disabled = false,
  onClick,
}: {
  label: string;
  icon?: ReactNode;
  showLabel?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant="edit"
      size={showLabel ? "xs" : "icon-xs"}
      aria-label={label}
      title={label}
      disabled={disabled}
      // A press mustn't take the focus from the article, or a table's caret would go with it.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {icon}
      {showLabel && label}
    </Button>
  );
}

const BarSeparator = () => <span aria-hidden className="mx-0.5 h-4 w-px bg-edit-foreground/35" />;

function MoveButtons({ editor, block }: { editor: Editor; block: SelectedBlock }) {
  return (
    <>
      <BarButton
        label={m.article_editor_move_up()}
        icon={<ArrowUpIcon aria-hidden />}
        disabled={!block.canMoveUp}
        onClick={() => moveBlock({ editor, pos: block.pos, by: -1 })}
      />
      <BarButton
        label={m.article_editor_move_down()}
        icon={<ArrowDownIcon aria-hidden />}
        disabled={!block.canMoveDown}
        onClick={() => moveBlock({ editor, pos: block.pos, by: 1 })}
      />
    </>
  );
}

function RemoveButton({ editor, block }: { editor: Editor; block: SelectedBlock }) {
  return (
    <BarButton
      label={m.article_editor_remove()}
      icon={<Trash2Icon aria-hidden />}
      onClick={() => removeBlock({ editor, pos: block.pos })}
    />
  );
}

/** A text of the block's that isn't drawn as text it can be typed into. */
function BarField({
  editor,
  block,
  name,
  label,
  placeholder,
}: {
  editor: Editor;
  block: SelectedBlock;
  name: string;
  label: string;
  placeholder?: string;
}) {
  return (
    <Input
      aria-label={label}
      placeholder={placeholder ?? label}
      dir="auto"
      variant="compact"
      className="w-56"
      value={String(block.attrs[name] ?? "")}
      onChange={(event) => setBlockAttrs({ editor, pos: block.pos, attrs: { [name]: event.target.value } })}
    />
  );
}

/*===== What Each Block Offers =====*/

function PhotoTools({ editor, block }: { editor: Editor; block: SelectedBlock }) {
  const { uploads } = useArticleFiles();
  const replace = async () => {
    const [file] = await pickFiles({ accept: MEDIA_ACCEPTED_TYPES });
    const photo = file && (await uploads.photo(file));
    if (photo) updateBlockHolding({ editor, name: "image", place: String(block.attrs.src), attrs: photo });
  };

  return (
    <>
      <MoveButtons editor={editor} block={block} />
      <BarSeparator />
      <BarField editor={editor} block={block} name="alt" label={m.article_editor_photo_description()} />
      <BarSeparator />
      <BarButton
        label={m.article_editor_replace()}
        showLabel
        icon={<RefreshCwIcon aria-hidden />}
        onClick={() => void replace()}
      />
      <RemoveButton editor={editor} block={block} />
    </>
  );
}

function FileTools({ editor, block }: { editor: Editor; block: SelectedBlock }) {
  const { uploads } = useArticleFiles();
  const replace = async () => {
    const [picked] = await pickFiles({ accept: fileAccept(FILE_FORMATS) });
    const stored = picked && (await uploads.file(picked));
    if (!stored) return;
    // The name the admin gave it stays, if they gave it one.
    const { label: _label, ...file } = stored;
    updateBlockHolding({ editor, name: "attachment", place: String(block.attrs.href), attrs: file });
  };

  return (
    <>
      <MoveButtons editor={editor} block={block} />
      <BarSeparator />
      <BarField editor={editor} block={block} name="label" label={m.article_editor_file_name()} />
      <BarSeparator />
      <BarButton
        label={m.article_editor_replace()}
        showLabel
        icon={<RefreshCwIcon aria-hidden />}
        onClick={() => void replace()}
      />
      <RemoveButton editor={editor} block={block} />
    </>
  );
}

function TableTools({ editor, block }: { editor: Editor; block: SelectedBlock }) {
  return (
    <>
      <BarButton
        label={m.article_editor_add_row()}
        showLabel
        icon={<PlusIcon aria-hidden />}
        onClick={() => editor.chain().focus().addRowAfter().run()}
      />
      <BarButton
        label={m.article_editor_add_column()}
        showLabel
        icon={<PlusIcon aria-hidden />}
        onClick={() => editor.chain().focus().addColumnAfter().run()}
      />
      <BarSeparator />
      <BarButton
        label={m.article_editor_remove_row()}
        showLabel
        disabled={!block.canRemoveRow}
        onClick={() => editor.chain().focus().deleteRow().run()}
      />
      <BarButton
        label={m.article_editor_remove_column()}
        showLabel
        disabled={!block.canRemoveColumn}
        onClick={() => editor.chain().focus().deleteColumn().run()}
      />
      <BarSeparator />
      <MoveButtons editor={editor} block={block} />
      <RemoveButton editor={editor} block={block} />
    </>
  );
}

/*===== Block Bar =====*/

/**
 * The small cyan bar above the selected photo, photo set, file or table. It's drawn beside the editor rather than in it, so
 * a description typed here is an ordinary field, and the block stays selected in the article below.
 */
export function BlockBar({
  editor,
  articleRef,
  hidden,
}: {
  editor: Editor | null;
  /** The article it's placed in. */
  articleRef: RefObject<HTMLElement | null>;
  hidden: boolean;
}) {
  const { readOnly } = useArticleFiles();
  const bar = useRef<HTMLDivElement>(null);
  const block = useEditorState({
    editor,
    selector: ({ editor: current }) => (current ? selectedBlock(current.state) : null),
  });
  const shown = editor && block && !readOnly && !hidden ? block : null;
  const pos = shown?.pos;

  /*------ Placing ------*/
  // Above the block, starting at its edge, or as near as the column allows: the second of a pair starts halfway across. Kept
  // up as the article changes size, like a photo above it arriving.
  useLayoutEffect(() => {
    const article = articleRef.current;
    if (pos === undefined || !editor || !article) return;

    const place = () => {
      const target = editor.view.nodeDOM(pos);
      if (!(target instanceof HTMLElement) || !bar.current) return;
      const outer = article.getBoundingClientRect();
      const inner = target.getBoundingClientRect();
      const start = getComputedStyle(article).direction === "rtl" ? outer.right - inner.right : inner.left - outer.left;
      const room = outer.width - bar.current.offsetWidth;
      bar.current.style.insetInlineStart = `${Math.max(0, Math.min(start, room))}px`;
      bar.current.style.top = `${inner.top - outer.top - bar.current.offsetHeight - 8}px`;
    };

    place();
    const watcher = new ResizeObserver(place);
    watcher.observe(article);
    return () => watcher.disconnect();
  }, [editor, articleRef, pos]);

  if (!editor || !shown) return null;

  return (
    <div
      ref={bar}
      role="toolbar"
      aria-label={m.article_editor_block_tools()}
      className="absolute z-10 flex items-center gap-0.5 rounded-sm bg-edit p-1 shadow-md"
    >
      {shown.kind === "image" && <PhotoTools editor={editor} block={shown} />}
      {shown.kind === "attachment" && <FileTools editor={editor} block={shown} />}
      {shown.kind === "table" && <TableTools editor={editor} block={shown} />}
      {shown.kind === "gallery" && (
        <>
          <MoveButtons editor={editor} block={shown} />
          <RemoveButton editor={editor} block={shown} />
        </>
      )}
    </div>
  );
}
