import { Extension, Node, type JSONContent } from "@tiptap/core";
import { ListItem } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import type { Node as ProseMirrorNode, Slice } from "@tiptap/pm/model";
import { NodeSelection, Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { isInTable } from "@tiptap/pm/tables";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import type { ComponentType } from "react";

import { articleDirection, lineDirection } from "#/lib/persian-text";
import { isEmptyTextBlock } from "#/orpc/article-draft/validation";
import { articleBodySchema, isAllowedArticleLink, type ArticleBody } from "#/orpc/home-feed/article-body";
import type { Locale } from "#/paraglide/runtime";
import { FileNode, GalleryNode, PhotoNode } from "./components/block-nodes";

/*===== Photos, Photo Sets, Files =====*/
// A block that's one thing to the caret, drawn with the page's own look by a React view. Its HTML only carries it through
// the clipboard, under a mark no other site's markup has: a pasted photo from elsewhere has no place here and drops away.

const BLOCK_MARK = "data-article-block";

function atomBlock({
  name,
  attributes,
  view,
}: {
  name: string;
  attributes: Record<string, unknown>;
  view: ComponentType<ReactNodeViewProps>;
}) {
  return Node.create({
    name,
    group: "block",
    atom: true,
    selectable: true,
    addAttributes: () =>
      Object.fromEntries(Object.entries(attributes).map(([key, value]) => [key, { default: value, rendered: false }])),
    parseHTML: () => [
      {
        tag: `div[${BLOCK_MARK}="${name}"]`,
        getAttrs: (element) => JSON.parse(element.getAttribute("data-attrs") ?? "{}") as Record<string, unknown>,
      },
    ],
    renderHTML: ({ node }) => ["div", { [BLOCK_MARK]: name, "data-attrs": JSON.stringify(node.attrs) }],
    addNodeView: () => ReactNodeViewRenderer(view),
  });
}

const PhotoBlock = atomBlock({
  name: "image",
  attributes: { src: "", alt: "", width: null, height: null },
  view: PhotoNode,
});
const GalleryBlock = atomBlock({ name: "gallery", attributes: { images: [] }, view: GalleryNode });
const FileBlock = atomBlock({
  name: "attachment",
  attributes: { href: "", label: "", ext: "", size: null },
  view: FileNode,
});

/**
 * Typing with a block selected carries on below it. By default it would replace the block, and right after a photo is added
 * it's selected, which is just when the next sentence gets typed.
 */
const TypingBelowBlocks = Extension.create({
  name: "articleTypingBelowBlocks",
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        handleTextInput(view, _from, _to, text) {
          const { selection, doc, schema, tr } = view.state;
          if (!(selection instanceof NodeSelection)) return false;
          const below = selection.to;
          const next = doc.nodeAt(below);
          if (!(next?.type.name === "paragraph" && next.childCount === 0)) {
            tr.insert(below, schema.nodes.paragraph!.create());
          }
          tr.setSelection(TextSelection.create(tr.doc, below + 1)).insertText(text);
          view.dispatch(tr.scrollIntoView());
          return true;
        },
      },
    }),
  ],
});

/*===== Runs of Blocks =====*/
// The page shows photos in a row as pairs, and files in a row as one list under one label. Where a block stands in its run
// changes as its neighbours do, which its own view doesn't hear about, so it comes as a decoration.

/** What a block's view reads from its decorations. */
export type RunSpec = { paired?: boolean; firstFile?: boolean };

function runDecorations(doc: ProseMirrorNode): DecorationSet {
  const decorations: Decoration[] = [];
  let photosBefore = 0;
  let fileBefore = false;

  doc.forEach((block, offset, index) => {
    const range = [offset, offset + block.nodeSize] as const;
    if (block.type.name === "image") {
      // A photo pairs with the next one, unless it's the last of an odd run.
      const paired = photosBefore % 2 === 1 || doc.maybeChild(index + 1)?.type.name === "image";
      if (paired) {
        decorations.push(Decoration.node(...range, { class: "article-paired" }, { paired } satisfies RunSpec));
      }
      photosBefore += 1;
    } else photosBefore = 0;

    if (block.type.name === "attachment" && !fileBefore) {
      decorations.push(Decoration.node(...range, {}, { firstFile: true } satisfies RunSpec));
    }
    fileBefore = block.type.name === "attachment";
  });
  return DecorationSet.create(doc, decorations);
}

const blockRunsKey = new PluginKey<DecorationSet>("articleBlockRuns");

const BlockRuns = Extension.create({
  name: "articleBlockRuns",
  addProseMirrorPlugins: () => [
    new Plugin<DecorationSet>({
      key: blockRunsKey,
      state: {
        init: (_, state) => runDecorations(state.doc),
        apply: (tr, old) => (tr.docChanged ? runDecorations(tr.doc) : old),
      },
      props: { decorations: (state: EditorState) => blockRunsKey.getState(state) },
    }),
  ],
});

/*===== Line Direction =====*/

/**
 * Each line as the page will set it (`lineDirection`), on what the page sets it on. Only a line against the article's own
 * direction needs saying. Nothing is stored: the page works it out from the text too.
 */
function directionDecorations({ doc, language }: { doc: ProseMirrorNode; language: Locale }): DecorationSet {
  const around = articleDirection(language);
  const decorations: Decoration[] = [];
  doc.descendants((node, pos, parent) => {
    if (!node.isTextblock) return;
    const dir = lineDirection({ line: node.textContent, language });
    if (dir && dir !== around) {
      const end = pos + node.nodeSize;
      // A list keeps its markers on one side and a column stays lined up, so only the text inside turns.
      const inline = parent?.type.name !== "doc";
      decorations.push(inline ? Decoration.inline(pos + 1, end - 1, { dir }) : Decoration.node(pos, end, { dir }));
    }
    return false;
  });
  return DecorationSet.create(doc, decorations);
}

const lineDirectionKey = new PluginKey<DecorationSet>("articleLineDirection");

/** Apart from `ARTICLE_EXTENSIONS`, since it's told which version of the article its editor holds. */
export const LineDirection = Extension.create<{ language: Locale }>({
  name: "articleLineDirection",
  addOptions: () => ({ language: "fa" }),
  addProseMirrorPlugins() {
    const { language } = this.options;
    return [
      new Plugin<DecorationSet>({
        key: lineDirectionKey,
        state: {
          init: (_, state) => directionDecorations({ doc: state.doc, language }),
          apply: (tr, old) => (tr.docChanged ? directionDecorations({ doc: tr.doc, language }) : old),
        },
        props: { decorations: (state: EditorState) => lineDirectionKey.getState(state) },
      }),
    ];
  },
});

/** A table has its caret inside, not a selection of the whole, so it gets its selected edge this way. */
const SelectedTable = Extension.create({
  name: "articleSelectedTable",
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        decorations(state) {
          if (!isInTable(state)) return null;
          const { $from } = state.selection;
          const at = $from.before(1);
          const edge = Decoration.node(at, at + $from.node(1).nodeSize, { class: "article-selected-table" });
          return DecorationSet.create(state.doc, [edge]);
        },
      },
    }),
  ],
});

/*===== Tables =====*/
// What the page can draw: the first row is the header, every cell one paragraph, no merged cells. On a phone each row
// becomes a card labelled by the header row, which only works with that shape.

/** A merged cell from a paste comes in as a single one, and the table plugin fills the row out to a rectangle. */
const NO_MERGING = {
  colspan: { default: 1, parseHTML: () => 1, renderHTML: () => ({}) },
  rowspan: { default: 1, parseHTML: () => 1, renderHTML: () => ({}) },
  colwidth: { default: null, parseHTML: () => null, renderHTML: () => ({}) },
};

const OneParagraphHeader = TableHeader.extend({ content: "paragraph", addAttributes: () => NO_MERGING });
const OneParagraphCell = TableCell.extend({ content: "paragraph", addAttributes: () => NO_MERGING });

/** Whatever a paste or a new row did, the first row ends up the header and the others plain. */
function headerRowFixes({ state }: { state: EditorState }): Transaction | null {
  const { tableHeader, tableCell } = state.schema.nodes;
  if (!tableHeader || !tableCell) return null;

  let tr: Transaction | null = null;
  state.doc.forEach((table, tableOffset) => {
    if (table.type.name !== "table") return;
    table.forEach((row, rowOffset, rowIndex) => {
      const wanted = rowIndex === 0 ? tableHeader : tableCell;
      row.forEach((cell, cellOffset) => {
        if (cell.type === wanted) return;
        tr ??= state.tr;
        // `+ 1` twice, to step inside the table and the row. The cell keeps its size, so no other place moves.
        tr.setNodeMarkup(tableOffset + 1 + rowOffset + 1 + cellOffset, wanted);
      });
    });
  });
  return tr;
}

/**
 * Anything but cells pasted into a cell goes in as its text on one line: a cell holds one paragraph, so several blocks would
 * split the table around them. Cells are left to the table's own paste, which fills them in.
 */
function pasteIntoCell(view: EditorView, slice: Slice): boolean {
  const { state } = view;
  if (!isInTable(state)) return false;
  const blocks = slice.content.content;
  const isCells = blocks.every((block) => block.type.spec.tableRole);
  // A piece of a line arrives as its text and links, with no paragraph around them.
  const isOneLine = (blocks.length === 1 && blocks[0]?.isTextblock) || blocks.every((block) => block.isInline);
  if (isCells || isOneLine) return false;

  const lines: string[] = [];
  slice.content.descendants((node) => {
    if (!node.isTextblock) return true;
    if (node.textContent) lines.push(node.textContent);
    return false;
  });
  view.dispatch(state.tr.insertText(lines.join(" ")).scrollIntoView());
  return true;
}

const HeaderRow = Extension.create({
  name: "articleHeaderRow",
  addProseMirrorPlugins: () => [
    new Plugin({
      appendTransaction: (transactions, _old, state) =>
        transactions.some((transaction) => transaction.docChanged) ? headerRowFixes({ state }) : null,
      props: { handlePaste: (view, _event, slice) => pasteIntoCell(view, slice) },
    }),
  ],
});

/**
 * Word and others put several paragraphs in a cell, and each one past the first would become a new cell. They become one
 * paragraph with line breaks instead.
 */
export function flattenPastedCells(html: string): string {
  if (!html.includes("<t")) return html;
  const pasted = new DOMParser().parseFromString(html, "text/html");
  for (const cell of pasted.querySelectorAll("td, th")) {
    const lines = cell.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6");
    if (lines.length > 1) cell.innerHTML = [...lines].map((line) => line.innerHTML).join("<br>");
  }
  return pasted.body.innerHTML;
}

/*===== What the Editor Offers =====*/
// Exactly what the article page draws (the plan's rule 2): `article-body.ts` is the list. Anything else, from a toolbar
// that doesn't exist or from a paste, has no place in this schema and drops away, which is what cleans up Word's styling.

export const ARTICLE_EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    link: {
      // A typed address stays text unless it's made a link: the page has no bare-address links to match.
      autolink: false,
      openOnClick: false,
      isAllowedUri: (url) => (url ? isAllowedArticleLink(url) : false),
    },
    // One paragraph per item, below, so an item can't hold a list.
    listItem: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    italic: false,
    strike: false,
    underline: false,
  }),
  ListItem.extend({ content: "paragraph" }),
  PhotoBlock,
  GalleryBlock,
  FileBlock,
  TypingBelowBlocks,
  BlockRuns,
  SelectedTable,
  Table.configure({ allowTableNodeSelection: false }),
  TableRow,
  OneParagraphHeader,
  OneParagraphCell,
  HeaderRow,
];

/*===== What Gets Stored =====*/

/**
 * The editor's document as the working copy holds it: only what the page reads (the schema leaves out what Tiptap adds for
 * itself, like a link's `target`), and no empty lines, of which the editor keeps one at the end for the caret.
 */
export function storableBody(document: JSONContent): ArticleBody {
  const body = articleBodySchema.parse(document);
  return { type: "doc", content: body.content.filter((block) => !isEmptyTextBlock(block)) };
}
