import { useEditorState, type Editor } from "@tiptap/react";
import { NodeSelection } from "@tiptap/pm/state";
import {
  BoldIcon,
  Heading2Icon,
  Heading3Icon,
  ImageIcon,
  ImagesIcon,
  ListIcon,
  ListOrderedIcon,
  PaperclipIcon,
  TableIcon,
  type LucideIcon,
} from "lucide-react";

import { Button } from "#/components/primitive/button/button";
import { Toggle } from "#/components/primitive/toggle/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/primitive/tooltip/tooltip";
import { fileAccept, FILE_FORMATS } from "#/lib/stored-file";
import { MEDIA_ACCEPTED_TYPES } from "#/orpc/media/constants";
import { m } from "#/paraglide/messages";
import { addTable } from "../article-blocks";
import { addFiles, addGallery, addPhotos, pickFiles, useArticleFiles } from "../article-uploads";
import { LinkPopover } from "#/components/shared/link-popover/link-popover";

/*===== Tools =====*/

function Tool({
  icon: Icon,
  label,
  showLabel = false,
  pressed,
  disabled,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  /** Icons that are clear to anyone stay alone, with their name on hover. */
  showLabel?: boolean;
  pressed: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const toggleProps = {
    variant: "edit",
    size: "tool",
    pressed,
    disabled,
    // A press mustn't take the focus from the text, or the selection it applies to would go with it.
    onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
    onPressedChange: onPress,
  } as const;

  if (showLabel) {
    return (
      <Toggle {...toggleProps}>
        <Icon aria-hidden />
        {label}
      </Toggle>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger render={<Toggle {...toggleProps} aria-label={label} />}>
        <Icon aria-hidden />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** Adds a block to the article, so unlike the others there's no state for it to show. */
function AddTool({
  icon: Icon,
  label,
  disabled,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Button
      variant="edit-tool"
      size="tool"
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPress}
    >
      <Icon aria-hidden />
      {label}
    </Button>
  );
}

function ToolSeparator() {
  return <span aria-hidden className="mx-1 h-5 w-px bg-border-strong" />;
}

/*===== Editor Toolbar =====*/

/**
 * What can be done to the text. It stays in reach while a long article scrolls. There's no editor on the server's render
 * or the browser's first one, and the buttons wait for it in their place, so nothing moves when it arrives.
 */
export function EditorToolbar({ editor, disabled }: { editor: Editor | null; disabled: boolean }) {
  const { uploads } = useArticleFiles();
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current?.isActive("bold") ?? false,
      h2: current?.isActive("heading", { level: 2 }) ?? false,
      h3: current?.isActive("heading", { level: 3 }) ?? false,
      bulletList: current?.isActive("bulletList") ?? false,
      orderedList: current?.isActive("orderedList") ?? false,
      inTable: current?.isActive("table") ?? false,
      onBlock: current?.state.selection instanceof NodeSelection,
    }),
  });
  const off = disabled || !editor;
  // A selected photo has no text to change, and a table's cells hold one paragraph of plain text and links.
  const offText = off || (active?.onBlock ?? false);
  const offBlocks = off || (active?.inTable ?? false) || (active?.onBlock ?? false);
  const offAdding = off || (active?.inTable ?? false);

  return (
    <div
      role="toolbar"
      aria-label={m.article_editor_toolbar()}
      // The strip above it closes the gap under the top bar, so text scrolling past doesn't show there.
      className="sticky top-admin-sticky z-20 mb-7 flex flex-wrap items-center gap-0.5 rounded-md border bg-card p-1 before:absolute before:inset-x-0 before:bottom-full before:h-2.25 before:bg-background"
    >
      <Tool
        icon={BoldIcon}
        label={m.article_editor_bold()}
        pressed={active?.bold ?? false}
        disabled={offText}
        onPress={() => editor?.chain().focus().toggleBold().run()}
      />
      <LinkPopover editor={editor} disabled={offText} />
      <ToolSeparator />
      <Tool
        icon={Heading2Icon}
        label={m.article_editor_h2()}
        showLabel
        pressed={active?.h2 ?? false}
        disabled={offBlocks}
        onPress={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
      />
      <Tool
        icon={Heading3Icon}
        label={m.article_editor_h3()}
        showLabel
        pressed={active?.h3 ?? false}
        disabled={offBlocks}
        onPress={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
      />
      <ToolSeparator />
      <Tool
        icon={ListIcon}
        label={m.article_editor_bullet_list()}
        pressed={active?.bulletList ?? false}
        disabled={offBlocks}
        onPress={() => editor?.chain().focus().toggleBulletList().run()}
      />
      <Tool
        icon={ListOrderedIcon}
        label={m.article_editor_ordered_list()}
        pressed={active?.orderedList ?? false}
        disabled={offBlocks}
        onPress={() => editor?.chain().focus().toggleOrderedList().run()}
      />
      <ToolSeparator />
      <AddTool
        icon={TableIcon}
        label={m.article_editor_table()}
        disabled={offAdding}
        onPress={() => editor && addTable(editor)}
      />
      <AddTool
        icon={ImageIcon}
        label={m.article_editor_photo()}
        disabled={offAdding}
        onPress={() => {
          if (!editor) return;
          void pickFiles({ accept: MEDIA_ACCEPTED_TYPES, multiple: true }).then((files) =>
            addPhotos({ editor, uploads, files }),
          );
        }}
      />
      <AddTool
        icon={ImagesIcon}
        label={m.article_editor_gallery()}
        disabled={offAdding}
        onPress={() => {
          if (!editor) return;
          void pickFiles({ accept: MEDIA_ACCEPTED_TYPES, multiple: true }).then((files) =>
            addGallery({ editor, uploads, files }),
          );
        }}
      />
      <AddTool
        icon={PaperclipIcon}
        label={m.article_editor_file()}
        disabled={offAdding}
        onPress={() => {
          if (!editor) return;
          void pickFiles({ accept: fileAccept(FILE_FORMATS), multiple: true }).then((files) =>
            addFiles({ editor, uploads, files }),
          );
        }}
      />
    </div>
  );
}
