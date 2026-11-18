import { useMutation } from "@tanstack/react-query";
import { ArrowUpIcon, PaperclipIcon, SquareIcon } from "lucide-react";
import { useRef, useState } from "react";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "#/components/primitive/input-group/input-group";
import { describeApiFailure } from "#/lib/api-error";
import { client } from "#/orpc/client";
import { ACCEPT, ATTACHMENTS, attachmentKind } from "#/orpc/studio/attachments";
import { m } from "#/paraglide/messages";

import { DraftAttachments, type DraftFile, type DraftFiles, scaleForModel } from "./attachments";

/*===== Composer =====*/
// Ported from the prototype (`../sdk-page-builder/src/routes/home/composer.tsx`), without its model and thinking menus:
// the studio runs on DeepSeek Flash only for now (the user, 2026-11-15).

const MAX_LENGTH = 20_000;

/**
 * The message input: Enter sends, Shift+Enter adds a line. One turn at a time: while the agent works, Stop replaces
 * Send. `send` is shared with the transcript's Retry. `disabledReason` says why the request can't take a message (its
 * workspace is being made, or is gone; it was blocked), in place of the placeholder.
 *
 * Files come from the attach button, a paste or a drop (or the preview's Select area, through `draft`), and show above
 * the text until sent.
 */
export function Composer({
  running,
  disabledReason,
  send,
  onSend,
  onStop,
  stopping,
  draft,
}: {
  running: boolean;
  disabledReason: string | null;
  /** For its pending and error state. */
  send: ReturnType<typeof useSendMessage>;
  /** Sends a message; the input clears once it's accepted. */
  onSend: (message: OutgoingMessage, options: { onSuccess: () => void }) => void;
  onStop: () => void;
  stopping: boolean;
  draft: DraftFiles;
}) {
  const [text, setText] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const disabled = disabledReason !== null;
  const { files } = draft;

  const submit = () => {
    const message = text.trim();
    if ((message === "" && files.length === 0) || running || disabled || send.isPending) return;
    // The originals alone; the server counts their scaled copies too.
    if (files.reduce((sum, { file }) => sum + file.size, 0) > ATTACHMENTS.maxMessageBytes) {
      draft.setError(m.studio_attachment_message_too_large({ max: ATTACHMENTS.maxMessageBytes / 1_000_000 }));
      return;
    }
    const sent = files;
    // Kept until it's accepted, so a refused message can be sent again.
    onSend(
      { text: message, files: sent },
      {
        onSuccess: () => {
          setText("");
          draft.sent(sent);
        },
      },
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl shrink-0 flex-col gap-2 px-gutter pb-4">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <InputGroup>
          {/*------ Attached Files ------*/}
          {files.length > 0 && (
            <InputGroupAddon align="block-start">
              <DraftAttachments files={files} onRemove={draft.remove} />
            </InputGroupAddon>
          )}

          {/*------ Text ------*/}
          <InputGroupTextarea
            aria-label={m.studio_message()}
            placeholder={disabledReason ?? m.studio_message_placeholder()}
            // `auto` on an empty field means left-to-right, which puts the Persian placeholder on the wrong side; empty,
            // it takes the page's direction.
            dir={text === "" ? undefined : "auto"}
            value={text}
            maxLength={MAX_LENGTH}
            disabled={disabled}
            onChange={(event) => setText(event.target.value)}
            // A file dropped on the field is attached; the browser would open it instead.
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes("Files")) event.preventDefault();
            }}
            onDrop={(event) => {
              if (event.dataTransfer.files.length === 0) return;
              event.preventDefault();
              draft.add(event.dataTransfer.files);
            }}
            onPaste={(event) => {
              // A pasted picture or file is attached; pasted text goes in as usual.
              if (event.clipboardData.files.length === 0) return;
              event.preventDefault();
              draft.add(event.clipboardData.files);
            }}
            onKeyDown={(event) => {
              // `isComposing`: Enter that confirms an input-method candidate is not a send.
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
              event.preventDefault();
              submit();
            }}
            className="max-h-60 min-h-20"
          />

          {/*------ Actions ------*/}
          <InputGroupAddon align="block-end" className="justify-between">
            <InputGroupButton
              size="icon-sm"
              aria-label={m.studio_attach()}
              title={m.studio_attach()}
              disabled={disabled}
              onClick={() => fileInput.current?.click()}
            >
              <PaperclipIcon />
            </InputGroupButton>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept={ACCEPT}
              hidden
              onChange={(event) => {
                if (event.target.files) draft.add(event.target.files);
                // Cleared, so choosing the same file again still fires `change`.
                event.target.value = "";
              }}
            />
            {running ? (
              <InputGroupButton
                variant="outline"
                size="icon-sm"
                aria-label={m.studio_stop_turn()}
                title={m.studio_stop_turn()}
                disabled={stopping}
                onClick={onStop}
              >
                <SquareIcon />
              </InputGroupButton>
            ) : (
              <InputGroupButton
                type="submit"
                variant="default"
                size="icon-sm"
                aria-label={m.studio_send()}
                title={m.studio_send()}
                disabled={(text.trim() === "" && files.length === 0) || send.isPending || disabled}
              >
                <ArrowUpIcon />
              </InputGroupButton>
            )}
          </InputGroupAddon>
        </InputGroup>
      </form>

      {/*------ Errors ------*/}
      {draft.error && (
        <p role="alert" className="text-body-sm text-destructive">
          {draft.error}
        </p>
      )}
      {send.isError && (
        <p role="alert" className="text-body-sm text-destructive">
          {describeApiFailure({ error: send.error, fallback: m.studio_send_failed() }).message ??
            m.studio_send_failed()}
        </p>
      )}
    </div>
  );
}

/*===== Sending =====*/

/** A message as the composer sends it. */
export type OutgoingMessage = { text: string; files: DraftFile[] };

/**
 * `studio.send` for the request. Its `variables` is the message while it's being sent, which covers scaling its images
 * down for the model first.
 */
export function useSendMessage(chatId: string) {
  return useMutation({
    mutationFn: async ({ text, files }: OutgoingMessage) => {
      const prepared = await Promise.all(
        files.map(async ({ file, screenshot }) => ({
          file,
          scaled: attachmentKind(file) === "image" ? await scaleForModel(file) : undefined,
          screenshot,
        })),
      );
      await client.studio.send({ id: chatId, text, files: prepared });
    },
  });
}
