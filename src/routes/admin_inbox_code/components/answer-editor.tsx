import { ORPCError } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { BoldIcon, ListIcon, ListOrderedIcon, SendIcon, XIcon, type LucideIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { Toggle } from "#/components/primitive/toggle/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/primitive/tooltip/tooltip";
import { ConfirmAction } from "#/components/shared/confirm-action/confirm-action";
import { FormAlert } from "#/components/shared/form-alert/form-alert";
import { LinkPopover } from "#/components/shared/link-popover/link-popover";
import { describeApiFailure } from "#/lib/api-error";
import { orpc } from "#/orpc/client";
import { inboxAnswerSchema, type InboxAnswer } from "#/orpc/inbox/answer";
import type { InboxMessage } from "#/orpc/inbox/contract";
import { m } from "#/paraglide/messages";
import { ANSWER_EXTENSIONS } from "../answer-extensions";

/*===== Tools =====*/

function Tool({
  icon: Icon,
  label,
  pressed,
  disabled,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  pressed: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Toggle
            variant="edit"
            size="tool"
            aria-label={label}
            pressed={pressed}
            disabled={disabled}
            // A press mustn't take the focus from the text, or the selection it applies to would go with it.
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={onPress}
          />
        }
      >
        <Icon aria-hidden />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function Toolbar({ editor, disabled }: { editor: Editor | null; disabled: boolean }) {
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current?.isActive("bold") ?? false,
      bulletList: current?.isActive("bulletList") ?? false,
      orderedList: current?.isActive("orderedList") ?? false,
    }),
  });
  const off = disabled || !editor;

  return (
    <div role="toolbar" aria-label={m.article_editor_toolbar()} className="flex items-center gap-0.5 border-b p-1">
      <Tool
        icon={BoldIcon}
        label={m.article_editor_bold()}
        pressed={active?.bold ?? false}
        disabled={off}
        onPress={() => editor?.chain().focus().toggleBold().run()}
      />
      <LinkPopover editor={editor} disabled={off} />
      <span aria-hidden className="mx-1 h-5 w-px bg-border-strong" />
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

/*===== Answer Editor =====*/

/**
 * Where an open message is answered or closed. Either is final (docs/future-plan/small-cms-tools.md, rule 4): the
 * visitor may read it at `/track` straight away. The text isn't kept until it's sent.
 */
export function AnswerEditor({ message }: { message: InboxMessage }) {
  const queryClient = useQueryClient();
  const [answer, setAnswer] = useState<InboxAnswer>({ type: "doc", content: [] });

  const [extensions] = useState(() => [
    ...ANSWER_EXTENSIONS,
    Placeholder.configure({ placeholder: m.inbox_answer_placeholder() }),
  ]);
  const editor = useEditor({
    extensions,
    // The server draws no editor: without this, the first render in the browser wouldn't match what it sent.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "article-writing min-h-40 p-4",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": m.inbox_answer_label(),
      },
    },
    // What the schema doesn't know (a link's `target`) is left out, as the server would.
    onUpdate: ({ editor: current }) => {
      const parsed = inboxAnswerSchema.safeParse(current.getJSON());
      if (parsed.success) setAnswer(parsed.data);
    },
  });

  // The inbox's lists and counts change with it. The page shows the message as the server now has it: after a
  // conflict, as another tab answered or closed it.
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: orpc.inbox.list.key() });
    await queryClient.invalidateQueries({ queryKey: orpc.inbox.counts.key() });
  };
  const handled = {
    onSuccess: async (updated: InboxMessage) => {
      queryClient.setQueryData(orpc.inbox.get.queryKey({ input: { code: message.code } }), updated);
      await refresh();
    },
    onError: async (error: unknown) => {
      if (error instanceof ORPCError && error.code === "CONFLICT") {
        await queryClient.invalidateQueries({ queryKey: orpc.inbox.get.key() });
        await refresh();
      }
    },
  };
  const send = useMutation(orpc.inbox.answer.mutationOptions(handled));
  const close = useMutation(orpc.inbox.close.mutationOptions(handled));
  const pending = send.isPending || close.isPending;

  const error = send.error ?? close.error;
  const failure = error ? describeApiFailure({ error, fallback: m.inbox_action_failed() }) : undefined;

  return (
    <section aria-labelledby="inbox-answer" className="grid gap-3">
      <h2 id="inbox-answer" className="text-h4 text-heading">
        {m.inbox_answer_title()}
      </h2>
      <p className="text-body-sm text-muted-foreground">{m.inbox_answer_hint()}</p>

      <div className="overflow-hidden rounded-lg border bg-card focus-within:ring-2 focus-within:ring-ring">
        <Toolbar editor={editor} disabled={pending} />
        <EditorContent editor={editor} />
      </div>

      <FormAlert message={failure?.fields.answer ?? failure?.message ?? undefined} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="edit"
          disabled={pending || !editor}
          onClick={() => send.mutate({ code: message.code, answer })}
        >
          <SendIcon data-icon="inline-start" className="ltr:-scale-x-100" />
          {m.inbox_send()}
        </Button>
        <ConfirmAction
          label={m.inbox_close()}
          question={m.inbox_close_question()}
          detail={m.inbox_close_detail()}
          variant="secondary"
          icon={<XIcon data-icon="inline-start" />}
          disabled={pending}
          onConfirm={() => close.mutate({ code: message.code })}
        />
      </div>
    </section>
  );
}
