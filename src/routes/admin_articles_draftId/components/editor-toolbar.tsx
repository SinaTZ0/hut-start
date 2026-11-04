import { useEditorState, type Editor } from "@tiptap/react";
import { BoldIcon, Heading2Icon, Heading3Icon, ListIcon, ListOrderedIcon, type LucideIcon } from "lucide-react";

import { Toggle } from "#/components/primitive/toggle/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/primitive/tooltip/tooltip";
import { m } from "#/paraglide/messages";
import { LinkPopover } from "./link-popover";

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

function ToolSeparator() {
  return <span aria-hidden className="mx-1 h-5 w-px bg-border-strong" />;
}

/*===== Editor Toolbar =====*/

/**
 * What can be done to the text. It stays in reach while a long article scrolls. There's no editor on the server's render
 * or the browser's first one, and the buttons wait for it in their place, so nothing moves when it arrives.
 */
export function EditorToolbar({ editor, disabled }: { editor: Editor | null; disabled: boolean }) {
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current?.isActive("bold") ?? false,
      h2: current?.isActive("heading", { level: 2 }) ?? false,
      h3: current?.isActive("heading", { level: 3 }) ?? false,
      bulletList: current?.isActive("bulletList") ?? false,
      orderedList: current?.isActive("orderedList") ?? false,
    }),
  });
  const off = disabled || !editor;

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
        disabled={off}
        onPress={() => editor?.chain().focus().toggleBold().run()}
      />
      <LinkPopover editor={editor} disabled={off} />
      <ToolSeparator />
      <Tool
        icon={Heading2Icon}
        label={m.article_editor_h2()}
        showLabel
        pressed={active?.h2 ?? false}
        disabled={off}
        onPress={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
      />
      <Tool
        icon={Heading3Icon}
        label={m.article_editor_h3()}
        showLabel
        pressed={active?.h3 ?? false}
        disabled={off}
        onPress={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
      />
      <ToolSeparator />
      <Tool
        icon={ListIcon}
        label={m.article_editor_bullet_list()}
        pressed={active?.bulletList ?? false}
        disabled={off}
        onPress={() => editor?.chain().focus().toggleBulletList().run()}
      />
      <Tool
        icon={ListOrderedIcon}
        label={m.article_editor_ordered_list()}
        pressed={active?.orderedList ?? false}
        disabled={off}
        onPress={() => editor?.chain().focus().toggleOrderedList().run()}
      />
    </div>
  );
}
