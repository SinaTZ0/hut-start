import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { PlayIcon, RotateCwIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { Button } from "#/components/primitive/button/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "#/components/primitive/resizable/resizable";
import { SidebarTrigger } from "#/components/primitive/sidebar/sidebar";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { toast } from "#/components/primitive/toast/toast";
import { isBoxChanging } from "#/components/shared/studio-box-state/studio-box-state";
import { describeApiFailure } from "#/lib/api-error";
import { formatDate } from "#/lib/locale";
import { NO_OVERRIDES, PAGES, pageName } from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { cn } from "#/lib/utils";
import { orpc } from "#/orpc/client";
import type { BoxFailure, BoxState } from "#/orpc/studio/constants";
import type { StudioRequest } from "#/orpc/studio/contract";
import { m } from "#/paraglide/messages";

import { useDraftFiles } from "./components/attachments";
import { ChatHeader } from "./components/chat-header";
import { NewRequestForm } from "./components/new-request-form";
import { Composer, type OutgoingMessage, useSendMessage } from "./components/composer";
import { pageChange } from "./components/page-glow";
import { PlanCard } from "./components/plan-card";
import { PreviewPanel } from "./components/preview-panel";
import { TranscriptView } from "./components/transcript";
import { useChatStream } from "./hooks/use-chat-stream";
import { answerLookRequest, readLookRequest } from "./person-look";
import { ShowInPreviewContext } from "./show-in-preview";
import type { Transcript } from "./transcript-model";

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
          <header className="flex h-12 shrink-0 items-center border-b px-2">
            <SidebarTrigger />
          </header>
          <p className="grid flex-1 place-items-center p-8 text-muted-foreground">{m.studio_not_found()}</p>
        </>
      )}
    </div>
  );
}

/*===== Request View =====*/

/** The notices' shared shape: one line under the chat's header, wrapping only when its words don't fit. */
const NOTICE = "shrink-0 border-b px-4 py-1.5 text-body-sm";

/** What became of a submitted request: written to the site, or its code sent, with its pages waiting or written. */
function SubmittedNotice({ request, submittedAt }: { request: StudioRequest; submittedAt: Date }) {
  const date = formatDate(submittedAt, { dateStyle: "medium", timeStyle: "short" });
  if (!request.code) {
    return <p className={cn(NOTICE, "bg-success-surface text-success")}>{m.studio_submitted_notice({ date })}</p>;
  }
  return (
    <p className={cn(NOTICE, "bg-success-surface text-success")}>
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

/**
 * What the admin should know about the request before writing: it's being sent, it was submitted, it's blocked, or
 * its workspace isn't ready (with Start or Try again, and why a start was refused). Nothing while the workspace is
 * ready.
 */
function Notice({
  request,
  blocked,
  starting,
  failure,
  onStart,
}: {
  request: StudioRequest;
  blocked: boolean;
  starting: boolean;
  /** Why the last Start (or the start on open) was refused: at the two-box cap, the cap. */
  failure: string | null;
  onStart: () => void;
}) {
  if (request.sending) return <p className={cn(NOTICE, "bg-info-surface text-info")}>{m.studio_sending_notice()}</p>;
  if (request.submittedAt) return <SubmittedNotice request={request} submittedAt={request.submittedAt} />;
  if (blocked) {
    return (
      <p role="alert" className={cn(NOTICE, "bg-destructive-surface text-destructive")}>
        {m.studio_blocked_notice()}
      </p>
    );
  }
  if (request.state === "running") return null;
  return (
    <div className={cn(NOTICE, "flex items-center gap-3 text-muted-foreground")}>
      {isBoxChanging(request.state) && <Spinner />}
      <p className="min-w-0 flex-1">
        {request.state === "stopped" && failure
          ? failure
          : request.state === "failed"
            ? FAILURES[request.failure ?? "failed"]()
            : DETAILS[request.state]()}
      </p>
      {(request.state === "stopped" || request.state === "failed") && (
        <Button variant="edit" size="xs" disabled={starting} onClick={onStart}>
          {starting ? (
            <Spinner />
          ) : request.state === "stopped" ? (
            <PlayIcon data-icon="inline-start" />
          ) : (
            <RotateCwIcon data-icon="inline-start" />
          )}
          {request.state === "stopped" ? m.studio_start() : m.studio_try_again()}
        </Button>
      )}
    </div>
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
 * One request: its chat with the agent beside the preview, ported from the prototype's chat view. The chat's header
 * holds the request's title, state and actions, and a notice under it says what stands in the way. Laid out for a
 * computer only: the admin isn't shown on a phone (docs/future-plan/cms/studio-rework.md → Rules).
 */
function RequestView({ request }: { request: StudioRequest }) {
  const queryClient = useQueryClient();
  const title = request.title || m.studio_untitled();
  const refresh = () => queryClient.invalidateQueries({ queryKey: orpc.studio.requests.key() });

  // Its failure is said in the notice line, beside Start, rather than in a toast that goes away.
  const start = useMutation(orpc.studio.start.mutationOptions({ onSettled: refresh }));
  const startFailure = start.error
    ? (describeApiFailure({ error: start.error, fallback: m.studio_action_failed() }).message ??
      m.studio_action_failed())
    : null;

  /*------ Start on Open ------*/
  // A stopped box starts when its request is opened, as the prototype's did, so the preview shows the page without a
  // click (docs/future-plan/cms/studio-rework.md → 3). Decided once, from the state it was opened in: a box the admin
  // stops here, or that stops itself after its idle half hour, stays stopped. At the two-box cap the start is refused
  // and the notice says why, with Start.
  const [startOnOpen] = useState(
    () => request.state === "stopped" && request.submittedAt === null && !request.blocked && !request.sending,
  );
  const startedOnOpen = useRef(false);
  const { mutate: startBox } = start;
  useEffect(() => {
    if (!startOnOpen || startedOnOpen.current) return;
    startedOnOpen.current = true;
    startBox({ id: request.id });
  }, [startOnOpen, startBox, request.id]);
  // Until the list is read again, a box on its way up is shown as starting rather than stopped.
  const view: StudioRequest =
    start.isPending && request.state === "stopped" ? { ...request, state: "starting" } : request;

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
  const send = useSendMessage(request.id);
  const stopTurn = useMutation(orpc.studio.stopTurn.mutationOptions({ onError }));
  // Agreeing sends the agent its first build message; the chat shows it once the box logs it.
  const agreePlan = useMutation(orpc.studio.agreePlan.mutationOptions({ onError, onSettled: refresh }));
  // The chat shows the restore and the preview reloads once the box logs it, before this answers.
  const restore = useMutation(orpc.studio.restore.mutationOptions({ onError }));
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

  const header = (
    <ChatHeader
      request={view}
      title={title}
      busy={start.isPending}
      running={running}
      blocked={blocked}
      connecting={loaded && !connected}
    />
  );
  const notice = (
    <Notice
      request={view}
      blocked={blocked}
      starting={start.isPending}
      failure={startFailure}
      onStart={() => start.mutate({ id: request.id })}
    />
  );

  /*------ The Choice ------*/
  // What it's for comes before the chat, across the whole page; its box is made meanwhile.
  if (request.kind === null && !blocked && request.submittedAt === null) {
    return (
      <section aria-label={m.studio_chat()} className="flex min-h-0 flex-1 flex-col">
        {header}
        {notice}
        <NewRequestForm id={request.id} />
      </section>
    );
  }

  return (
    <div className="min-h-0 flex-1">
      <ShowInPreviewContext value={showInPreview}>
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel id="chat" defaultSize="35%" minSize={320} maxSize="65%">
            <section aria-label={m.studio_chat()} className="flex h-full flex-col">
              {header}
              {notice}
              {/* Mounted once the history is in: the scroller opens at the end of what it first renders. */}
              {loaded ? (
                <TranscriptView
                  chatId={request.id}
                  transcript={transcript}
                  pending={outgoing}
                  onRetry={(text) => sendMessage({ text, files: [] })}
                  onRestore={
                    blocked || request.submittedAt !== null
                      ? undefined
                      : (version) => restore.mutate({ id: request.id, version })
                  }
                  restoring={restore.isPending}
                  renderPlan={(item) => (
                    <PlanCard
                      plan={item.plan}
                      state={planState({ request, latest: item.id === transcript.lastPlanId, running, blocked })}
                      agreeing={agreePlan.isPending}
                      onAgree={() => agreePlan.mutate({ id: request.id })}
                    />
                  )}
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
              state={view.state}
              blocked={blocked}
              submitted={request.submittedAt !== null}
              preview={transcript.preview}
              change={pageChange({ transcript, running, pending: outgoing !== null })}
              contentSaves={loaded ? transcript.contentSaves : null}
              startPath={request.pagePath ?? "/"}
              ownPaths={[request.newPage?.path, request.pagePath]}
              agentPath={loaded ? transcript.agentPath : null}
              shown={shown}
              note={loaded ? newPageNote({ request, state: transcript.newPage }) : undefined}
              onCapture={(file) => draft.add([file], { screenshot: true })}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      </ShowInPreviewContext>
    </div>
  );
}

/*===== Something Else's Plan =====*/

/**
 * Whether a plan in the chat takes Agree (docs/future-plan/cms/studio-rework.md → 6): only the newest, while the
 * request is something else not yet agreed and idle. Once agreed, the newest says so (a plan with a new page made the
 * request a copy).
 */
function planState({
  request,
  latest,
  running,
  blocked,
}: {
  request: StudioRequest;
  latest: boolean;
  running: boolean;
  blocked: boolean;
}): "open" | "agreed" | "old" {
  if (!latest) return "old";
  if (request.planAgreed) return "agreed";
  const open = request.kind === "free" && !running && !blocked && request.submittedAt === null;
  return open ? "open" : "old";
}

/*===== A Copy's Page =====*/

/**
 * What the preview says of a copy request's page (docs/future-plan/cms/studio-rework.md → 5): that it's being made from
 * the page copied, that it's that page's copy so far, or that the agent makes it; nothing once the agent builds on it,
 * or for any other request.
 */
function newPageNote({ request, state }: { request: StudioRequest; state: Transcript["newPage"] }): string | undefined {
  if (request.kind !== "copy" || state === null || state === "built") return undefined;
  if (state === "failed") return m.studio_new_page_failed();
  const entry = PAGES.find((one) => one.path === request.pagePath);
  const name = entry ? pageName({ entry, overrides: NO_OVERRIDES }) : (request.pagePath ?? "");
  return state === "making" ? m.studio_new_page_making({ name }) : m.studio_new_page_made({ name });
}
