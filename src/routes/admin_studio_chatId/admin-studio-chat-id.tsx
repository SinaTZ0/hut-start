import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { PlayIcon, RotateCwIcon, SquareIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import { Badge } from "#/components/primitive/badge/badge";
import { Button } from "#/components/primitive/button/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "#/components/primitive/resizable/resizable";
import { SidebarTrigger } from "#/components/primitive/sidebar/sidebar";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { toast } from "#/components/primitive/toast/toast";
import { ConfirmAction } from "#/components/shared/confirm-action/confirm-action";
import { isBoxChanging, StudioBoxStateBadge } from "#/components/shared/studio-box-state/studio-box-state";
import { useIsMobile } from "#/hooks/use-mobile";
import { describeApiFailure } from "#/lib/api-error";
import { formatDate } from "#/lib/locale";
import { pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import type { BoxFailure, BoxState } from "#/orpc/studio/constants";
import type { StudioRequest } from "#/orpc/studio/contract";
import { m } from "#/paraglide/messages";

import { useDraftFiles } from "./components/attachments";
import { Composer, type OutgoingMessage, useSendMessage } from "./components/composer";
import { pageChange } from "./components/page-glow";
import { PreviewPanel } from "./components/preview-panel";
import { SubmitDialog } from "./components/submit-dialog";
import { TranscriptView } from "./components/transcript";
import { useChatStream } from "./hooks/use-chat-stream";
import { answerLookRequest, readLookRequest } from "./person-look";
import { ShowInPreviewContext } from "./show-in-preview";

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/_admin-studio-layout/admin/studio/$chatId")({
  params: {
    parse: ({ chatId }) => {
      if (!z.uuid().safeParse(chatId).success) throw notFound();
      return { chatId };
    },
    stringify: ({ chatId }) => ({ chatId }),
  },
  head: (args) => pageMeta({ args, title: m.studio_title(), index: false }),
  component: RequestPage,
});

/*===== Texts =====*/

const DETAILS: Record<Exclude<BoxState, "failed" | "running">, () => string> = {
  making: m.studio_detail_making,
  starting: m.studio_detail_starting,
  stopped: m.studio_detail_stopped,
  gone: m.studio_detail_gone,
  unknown: m.studio_detail_unknown,
};

const FAILURES: Record<BoxFailure, () => string> = {
  busy: m.studio_failure_busy,
  unreachable: m.studio_failure_unreachable,
  failed: m.studio_failure_failed,
};

function onError(error: unknown) {
  const { message } = describeApiFailure({ error, fallback: m.studio_action_failed() });
  toast.add({ title: message ?? m.studio_action_failed(), type: "error" });
}

/*===== Request Page =====*/

/**
 * One request: its chat, and its workspace's state with starting, stopping or deleting it. The list's query is the one
 * the sidebar reads again, so the state here follows it.
 */
function RequestPage() {
  const { chatId } = Route.useParams();
  const { data } = useSuspenseQuery(orpc.studio.requests.queryOptions());
  const request = data.requests.find((listed) => listed.id === chatId);

  return (
    // The page's own height, so the transcript scrolls inside it and the composer stays at its foot.
    <div className="flex h-svh flex-col">
      {request ? (
        <RequestView key={request.id} request={request} />
      ) : (
        <>
          <header className="flex h-admin-bar items-center gap-3 border-b bg-card px-gutter">
            <SidebarTrigger />
          </header>
          <p className="grid flex-1 place-items-center p-8 text-muted-foreground">{m.studio_not_found()}</p>
        </>
      )}
    </div>
  );
}

/*===== Request View =====*/

/** What became of a submitted request: written to the site, or its code sent, with its pages waiting or written. */
function SubmittedNotice({ request, submittedAt }: { request: StudioRequest; submittedAt: Date }) {
  const date = formatDate(submittedAt, { dateStyle: "medium", timeStyle: "short" });
  if (!request.code) {
    return (
      <p className="shrink-0 border-b bg-success-surface px-gutter py-2 text-body-sm text-success">
        {m.studio_submitted_notice({ date })}
      </p>
    );
  }
  return (
    <p className="shrink-0 border-b bg-success-surface px-gutter py-2 text-body-sm text-success">
      {request.code.route === "pr" ? m.studio_sent_pr_notice({ date }) : m.studio_sent_commit_notice({ date })}{" "}
      {request.pagesWaiting && m.studio_waiting_pages_notice()}{" "}
      {request.code.url && (
        <a href={request.code.url} target="_blank" rel="noreferrer" className="font-medium underline">
          {m.studio_code_link()}
        </a>
      )}
    </p>
  );
}

/** Why the request takes no message now, said in the composer; `null` when it takes one (a stopped box starts). */
function disabledReason(request: StudioRequest): string | null {
  if (request.blocked) return m.studio_composer_blocked();
  if (request.submittedAt) return m.studio_composer_submitted();
  switch (request.state) {
    case "making":
      return m.studio_composer_making();
    case "failed":
      return m.studio_composer_failed();
    case "gone":
      return m.studio_composer_gone();
    case "unknown":
      return m.studio_composer_unknown();
    default:
      return null;
  }
}

/**
 * One request: its chat with the agent beside the preview, ported from the prototype's chat view, under a bar with its
 * workspace's state, Stop and Delete. A workspace that isn't ready says why above them, with Start or Try again. On a
 * phone the preview goes under the chat.
 */
function RequestView({ request }: { request: StudioRequest }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const title = request.title || m.studio_untitled();
  const refresh = () => queryClient.invalidateQueries({ queryKey: orpc.studio.requests.key() });

  const start = useMutation(orpc.studio.start.mutationOptions({ onError, onSettled: refresh }));
  const stop = useMutation(orpc.studio.stop.mutationOptions({ onError, onSettled: refresh }));
  const remove = useMutation(
    orpc.studio.remove.mutationOptions({
      onSuccess: () => void navigate({ to: "/admin/studio" }),
      onError,
      onSettled: refresh,
    }),
  );
  const pending = start.isPending || stop.isPending || remove.isPending;

  /*------ The Chat ------*/
  const { transcript, connected, loaded } = useChatStream({
    chatId: request.id,
    sessionId: request.boxId,
    // The agent's `look --person`: this tab draws the page and sends it back.
    onLookRequest: (data) => {
      const look = readLookRequest(data);
      if (look) void answerLookRequest({ chatId: request.id, previewUrl: request.previewUrl, request: look });
    },
  });
  const isMobile = useIsMobile();
  const send = useSendMessage(request.id);
  const stopTurn = useMutation(orpc.studio.stopTurn.mutationOptions({ onError }));
  const draft = useDraftFiles();
  // A page a link in the chat asked the preview to show; `n` counts clicks, so the same link works again.
  const [shown, setShown] = useState<{ path: string; n: number } | null>(null);
  const [showInPreview] = useState(() => (path: string) => setShown((last) => ({ path, n: (last?.n ?? 0) + 1 })));
  // A message accepted by the box but not yet in its events, with the number of turns there were when it was sent.
  const [awaiting, setAwaiting] = useState<{ message: OutgoingMessage; turns: number } | null>(null);
  if (awaiting && (transcript.turns.length > awaiting.turns || transcript.turns.at(-1)?.end?.reason === "error")) {
    setAwaiting(null);
  }
  const outgoing = send.isPending ? (send.variables ?? null) : (awaiting?.message ?? null);
  const running = transcript.running || outgoing !== null;
  const blocked = request.blocked || transcript.blocked;

  const sendMessage = (message: OutgoingMessage, options?: { onSuccess: () => void }) =>
    send.mutate(message, {
      onSuccess: () => {
        setAwaiting({ message, turns: transcript.turns.length });
        options?.onSuccess();
      },
      // The first message names the request, and a stopped box was started.
      onSettled: refresh,
    });

  return (
    <>
      {/*------ Bar ------*/}
      <header className="flex h-admin-bar shrink-0 items-center gap-3 border-b bg-card px-gutter">
        <SidebarTrigger />
        <h1 className="min-w-0 truncate text-title text-heading">{title}</h1>
        {request.sending ? (
          <Badge variant="info">
            <Spinner />
            {m.studio_state_sending()}
          </Badge>
        ) : request.submittedAt ? (
          <Badge variant="success">{m.studio_state_submitted()}</Badge>
        ) : (
          <StudioBoxStateBadge state={request.state} />
        )}
        {loaded && !connected && (
          <span className="flex shrink-0 items-center gap-2 text-caption text-muted-foreground">
            <Spinner />
            {m.studio_connecting()}
          </span>
        )}
        <div className="ms-auto flex shrink-0 items-center gap-1.5">
          {request.pagesWaiting && !request.sending ? (
            <SubmitDialog request={request} disabled={pending} />
          ) : (
            !request.submittedAt &&
            !blocked &&
            (request.state === "running" || request.state === "stopped") && (
              <SubmitDialog request={request} disabled={pending || running} />
            )
          )}
          {(request.state === "running" || request.state === "starting") && (
            <Button variant="secondary" size="xs" disabled={pending} onClick={() => stop.mutate({ id: request.id })}>
              {stop.isPending ? <Spinner /> : <SquareIcon data-icon="inline-start" />}
              {m.studio_stop()}
            </Button>
          )}
          <ConfirmAction
            label={m.studio_remove()}
            question={m.studio_remove_question({ title })}
            detail={m.studio_remove_detail()}
            variant="ghost"
            icon={<Trash2Icon data-icon="inline-start" />}
            disabled={pending}
            onConfirm={() => remove.mutate({ id: request.id })}
          />
        </div>
      </header>

      {/*------ Notices ------*/}
      {request.sending ? (
        <p className="shrink-0 border-b bg-info-surface px-gutter py-2 text-body-sm text-info">
          {m.studio_sending_notice()}
        </p>
      ) : request.submittedAt ? (
        <SubmittedNotice request={request} submittedAt={request.submittedAt} />
      ) : blocked ? (
        <p
          role="alert"
          className="shrink-0 border-b bg-destructive-surface px-gutter py-2 text-body-sm text-destructive"
        >
          {m.studio_blocked_notice()}
        </p>
      ) : (
        request.state !== "running" && (
          <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b px-gutter py-2 text-body-sm text-muted-foreground">
            {isBoxChanging(request.state) && <Spinner />}
            <p className="min-w-0 flex-1">
              {request.state === "failed" ? FAILURES[request.failure ?? "failed"]() : DETAILS[request.state]()}
            </p>
            {request.state === "stopped" && (
              <Button variant="edit" size="xs" disabled={pending} onClick={() => start.mutate({ id: request.id })}>
                {start.isPending ? <Spinner /> : <PlayIcon data-icon="inline-start" />}
                {m.studio_start()}
              </Button>
            )}
            {request.state === "failed" && (
              <Button variant="edit" size="xs" disabled={pending} onClick={() => start.mutate({ id: request.id })}>
                {start.isPending ? <Spinner /> : <RotateCwIcon data-icon="inline-start" />}
                {m.studio_try_again()}
              </Button>
            )}
          </div>
        )
      )}

      {/*------ Chat and Preview ------*/}
      <div className="min-h-0 flex-1">
        <ShowInPreviewContext value={showInPreview}>
          <ResizablePanelGroup orientation={isMobile ? "vertical" : "horizontal"}>
            <ResizablePanel id="chat" defaultSize="38%" minSize={isMobile ? 240 : 320} maxSize="65%">
              <section aria-label={m.studio_chat()} className="flex h-full flex-col">
                {/* Mounted once the history is in: the scroller opens at the end of what it first renders. */}
                {loaded ? (
                  <TranscriptView
                    chatId={request.id}
                    transcript={transcript}
                    pending={outgoing}
                    onRetry={(text) => sendMessage({ text, files: [] })}
                  />
                ) : (
                  <div className="grid flex-1 place-items-center">
                    <Spinner />
                  </div>
                )}
                <Composer
                  running={running}
                  disabledReason={blocked ? m.studio_composer_blocked() : disabledReason(request)}
                  send={send}
                  onSend={sendMessage}
                  onStop={() => stopTurn.mutate({ id: request.id })}
                  stopping={stopTurn.isPending}
                  draft={draft}
                />
              </section>
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel id="preview" minSize="30%">
              <PreviewPanel
                url={request.previewUrl}
                state={request.state}
                blocked={blocked}
                submitted={request.submittedAt !== null}
                preview={transcript.preview}
                change={pageChange({ transcript, running, pending: outgoing !== null })}
                contentSaves={loaded ? transcript.contentSaves : null}
                startPath={request.pagePath ?? "/"}
                agentPath={loaded ? transcript.agentPath : null}
                shown={shown}
                onCapture={(file) => draft.add([file], { screenshot: true })}
              />
            </ResizablePanel>
          </ResizablePanelGroup>
        </ShowInPreviewContext>
      </div>
    </>
  );
}
