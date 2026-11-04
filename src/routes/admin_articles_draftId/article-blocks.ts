import type { Editor } from "@tiptap/core";
import { createTable } from "@tiptap/extension-table";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { NodeSelection, Selection, TextSelection, type EditorState } from "@tiptap/pm/state";
import { isInTable, selectedRect } from "@tiptap/pm/tables";

/*===== The Selected Block =====*/

export type BlockKind = "image" | "gallery" | "attachment" | "table";

/** What the bar over a selected block needs to know. It's compared by value, so the bar only redraws when one changes. */
export type SelectedBlock = {
  kind: BlockKind;
  /** Where it starts in the document. */
  pos: number;
  attrs: Record<string, unknown>;
  canMoveUp: boolean;
  canMoveDown: boolean;
  /** A table keeps its header row and one row under it, and one column. */
  canRemoveRow: boolean;
  canRemoveColumn: boolean;
};

const isSelectableAtom = (name: string): name is "image" | "gallery" | "attachment" =>
  name === "image" || name === "gallery" || name === "attachment";

/** The line the editor keeps at the end for the caret, which isn't part of the article. */
function isTrailingLine(doc: ProseMirrorNode, index: number): boolean {
  const block = doc.maybeChild(index);
  return !!block && index === doc.childCount - 1 && block.type.name === "paragraph" && block.childCount === 0;
}

function canMove({ doc, pos, by }: { doc: ProseMirrorNode; pos: number; by: 1 | -1 }): boolean {
  const index = doc.resolve(pos).index(0);
  return !!doc.maybeChild(index + by) && index + by >= 0 && !isTrailingLine(doc, index + by);
}

export function selectedBlock(state: EditorState): SelectedBlock | null {
  const { selection, doc } = state;
  const located: { kind: BlockKind; pos: number; node: ProseMirrorNode } | null =
    selection instanceof NodeSelection && isSelectableAtom(selection.node.type.name)
      ? { kind: selection.node.type.name as BlockKind, pos: selection.from, node: selection.node }
      : isInTable(state)
        ? { kind: "table", pos: selection.$from.before(1), node: selection.$from.node(1) }
        : null;
  if (!located) return null;

  const table = located.kind === "table" ? selectedRect(state) : null;
  return {
    kind: located.kind,
    pos: located.pos,
    attrs: located.node.attrs,
    canMoveUp: canMove({ doc, pos: located.pos, by: -1 }),
    canMoveDown: canMove({ doc, pos: located.pos, by: 1 }),
    canRemoveRow: !!table && table.top > 0 && table.map.height > 2,
    canRemoveColumn: !!table && table.map.width > 1,
  };
}

/*===== Changing It =====*/

/**
 * Changes a block's attributes where it stands. Unlike `updateAttributes`, this doesn't replace the block, so it stays
 * selected as the admin types a description in the bar.
 */
export function setBlockAttrs({
  editor,
  pos,
  attrs,
}: {
  editor: Editor;
  pos: number;
  attrs: Record<string, unknown>;
}): void {
  const { tr } = editor.state;
  for (const [name, value] of Object.entries(attrs)) tr.setNodeAttribute(pos, name, value);
  editor.view.dispatch(tr);
}

/** Moves a block past its neighbour, and keeps it selected, or the caret where it was in a table. */
export function moveBlock({ editor, pos, by }: { editor: Editor; pos: number; by: 1 | -1 }): void {
  const { state, view } = editor;
  const { doc, selection } = state;
  if (!canMove({ doc, pos, by })) return;

  const index = doc.resolve(pos).index(0);
  const block = doc.child(index);
  const neighbour = doc.child(index + by);
  const moved = by < 0 ? pos - neighbour.nodeSize : pos + neighbour.nodeSize;

  const tr = state.tr.delete(pos, pos + block.nodeSize).insert(moved, block);
  const after = isSelectableAtom(block.type.name)
    ? NodeSelection.create(tr.doc, moved)
    : Selection.near(tr.doc.resolve(moved + (selection.from - pos)));
  view.dispatch(tr.setSelection(after).scrollIntoView());
  view.focus();
}

export function removeBlock({ editor, pos }: { editor: Editor; pos: number }): void {
  const { state, view } = editor;
  const block = state.doc.nodeAt(pos);
  if (!block) return;
  view.dispatch(state.tr.delete(pos, pos + block.nodeSize));
  view.focus();
}

/*===== Adding a Table =====*/

/** A header row and two rows of three cells, between blocks, with the caret in its first cell. */
export function addTable(editor: Editor): void {
  const { state, view } = editor;
  const { $from } = state.selection;
  const onEmptyLine = $from.depth === 1 && $from.parent.type.name === "paragraph" && $from.parent.childCount === 0;
  const place = state.selection instanceof NodeSelection ? state.selection.to : $from.after(1);
  const table = createTable(state.schema, 3, 3, true);

  const tr = onEmptyLine ? state.tr.replaceWith($from.before(1), $from.after(1), table) : state.tr.insert(place, table);
  const start = onEmptyLine ? $from.before(1) : place;
  view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(start + 1))).scrollIntoView());
  view.focus();
}
