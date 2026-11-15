import { useEditorState, type Editor } from "@tiptap/react";
import { LinkIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { Field, FieldError, FieldLabel } from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { Popover, PopoverContent, PopoverTrigger } from "#/components/primitive/popover/popover";
import { Toggle } from "#/components/primitive/toggle/toggle";
import { isAllowedArticleLink } from "#/orpc/home-feed/article-body";
import { m } from "#/paraglide/messages";

/*===== Link Popover =====*/

/**
 * Sets or removes the link on the selected text. With nothing selected the address itself goes in as the text. The focus
 * moves to the address field, but the editor keeps its selection, and each action brings the focus back to it.
 */
export function LinkPopover({ editor, disabled }: { editor: Editor | null; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [href, setHref] = useState("");
  const [refused, setRefused] = useState(false);
  const onLink = useEditorState({ editor, selector: ({ editor: current }) => current?.isActive("link") ?? false });

  const openChange = (next: boolean) => {
    if (next) {
      setHref(editor?.getAttributes("link").href ?? "");
      setRefused(false);
    }
    setOpen(next);
  };

  const apply = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editor) return;
    const address = href.trim();
    if (!isAllowedArticleLink(address)) {
      setRefused(true);
      return;
    }

    if (editor.state.selection.empty && !onLink) {
      editor
        .chain()
        .focus()
        .insertContent({ type: "text", text: address, marks: [{ type: "link", attrs: { href: address } }] })
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: address }).run();
    }
    setOpen(false);
  };

  const remove = () => {
    editor?.chain().focus().extendMarkRange("link").unsetLink().run();
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={openChange}>
      <PopoverTrigger
        render={
          <Toggle
            variant="edit"
            size="tool"
            aria-label={m.article_editor_link()}
            title={m.article_editor_link()}
            pressed={onLink ?? false}
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
          />
        }
      >
        <LinkIcon aria-hidden />
      </PopoverTrigger>
      {/* Focus goes back to the text, not to this button. */}
      <PopoverContent align="start" sideOffset={8} finalFocus={false} className="w-84 edit-popup">
        <form onSubmit={apply} className="grid gap-3">
          <Field data-invalid={refused || undefined}>
            <FieldLabel htmlFor="article-link">{m.article_editor_link_label()}</FieldLabel>
            <Input
              id="article-link"
              dir="ltr"
              placeholder="https://"
              autoComplete="off"
              aria-invalid={refused}
              value={href}
              onChange={(event) => {
                setHref(event.target.value);
                setRefused(false);
              }}
            />
            <FieldError>{refused ? m.article_editor_link_refused() : undefined}</FieldError>
          </Field>
          <div className="flex gap-2">
            <Button type="submit" variant="edit" size="sm">
              {m.article_editor_link_apply()}
            </Button>
            {onLink && (
              <Button type="button" variant="outline" size="sm" onClick={remove}>
                {m.article_editor_link_remove()}
              </Button>
            )}
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
