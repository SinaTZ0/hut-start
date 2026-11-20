import {
  BrainIcon,
  CheckIcon,
  CircleAlertIcon,
  CircleDashedIcon,
  CircleDotIcon,
  CircleIcon,
  FileDiffIcon,
  RefreshCwIcon,
  RotateCcwIcon,
} from "lucide-react";
import { type ReactNode, useState } from "react";

import { Bubble, BubbleContent } from "#/components/primitive/bubble/bubble";
import { Button } from "#/components/primitive/button/button";
import { Message, MessageContent, MessageFooter } from "#/components/primitive/message/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "#/components/primitive/message-scroller/message-scroller";
import { Spinner } from "#/components/primitive/spinner/spinner";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "#/components/primitive/trace/trace";
import type { MessageAttachment } from "#/orpc/studio/attachments";
import { m } from "#/paraglide/messages";

import type { AnswerItem, AnswerText, ChangedFile, Restored, Step, Todo, Transcript, Turn } from "../transcript-model";
import { MessageAttachments } from "./attachments";
import type { OutgoingMessage } from "./composer";
import { Markdown } from "./markdown";

/*===== Transcript =====*/
// Ported from the prototype (`../sdk-page-builder/src/routes/home/transcript.tsx`).

/**
 * The chat, oldest first: each message and the agent's work on it. Message Scroller keeps the reader's place, follows
 * the newest turn while the reader is at the end, and opens at the end. `pending` is a message sent but not yet seen
 * in the box's events, shown at once so sending feels immediate. `onRetry` resends the last message's text after a
 * failed turn; one with files isn't offered it (they'd go again, saved twice). `renderPlan` shows a plan the agent
 * ended an answer with, under its text. `onRestore` puts the request back as a turn left it (`Turn.version`); without
 * it (submitted, blocked) no turn offers it.
 */
export function TranscriptView({
  chatId,
  transcript,
  pending,
  onRetry,
  onRestore,
  restoring,
  renderPlan,
}: {
  chatId: string;
  transcript: Transcript;
  pending: OutgoingMessage | null;
  onRetry: (prompt: string) => void;
  onRestore: ((version: number) => void) | undefined;
  /** A restore is on its way: no other is offered meanwhile. */
  restoring: boolean;
  renderPlan: RenderPlan;
}) {
  const { turns, running } = transcript;
  const last = turns.at(-1);
  // Opened with these turns: only a turn sent since is a scroll anchor.
  const [openedWith] = useState(() => new Set(turns.map((turn) => turn.id)));
  const lastStep = last?.items.findLast((item) => item.kind === "step");
  const working = (running || pending !== null) && !(lastStep?.kind === "step" && lastStep.status === "running");

  return (
    <MessageScrollerProvider autoScroll defaultScrollPosition="end">
      <MessageScroller className="flex-1">
        <MessageScrollerViewport>
          <MessageScrollerContent aria-busy={running} className="mx-auto w-full max-w-3xl">
            {turns.length === 0 && pending === null && (
              <MessageScrollerItem>
                <p className="text-muted-foreground">{m.studio_chat_intro()}</p>
              </MessageScrollerItem>
            )}

            {turns.map((turn, index) => (
              <TurnView
                key={turn.id}
                chatId={chatId}
                turn={turn}
                anchor={!openedWith.has(turn.id)}
                running={running && index === turns.length - 1}
                renderPlan={renderPlan}
                onRetry={
                  index === turns.length - 1 &&
                  !running &&
                  pending === null &&
                  failed(turn) &&
                  turn.attachments.length === 0
                    ? () => onRetry(turn.prompt)
                    : undefined
                }
                onRestore={restoreOf({ turn, at: transcript.at, onRestore, busy: running || pending !== null })}
                restoring={restoring}
              />
            ))}

            {pending !== null && (
              <MessageScrollerItem messageId="pending" scrollAnchor>
                <UserBubble
                  chatId={chatId}
                  text={pending.text}
                  attachments={pending.files.map(({ id, file, preview }) => ({
                    id,
                    name: file.name,
                    mimeType: file.type,
                    preview,
                  }))}
                />
              </MessageScrollerItem>
            )}

            {working && (
              <MessageScrollerItem>
                <Trace>
                  <TraceLine status="running">
                    <TraceIcon>
                      <Spinner />
                    </TraceIcon>
                    <TraceTitle>{m.studio_working()}</TraceTitle>
                  </TraceLine>
                </Trace>
              </MessageScrollerItem>
            )}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton />
      </MessageScroller>
    </MessageScrollerProvider>
  );
}

/** Shows the plan an answer's text ended with (`AnswerText.plan`). */
export type RenderPlan = (item: AnswerText & { plan: NonNullable<AnswerText["plan"]> }) => ReactNode;

/** "Restore to here" on `turn`: it left a version other than the one the request is at, and nothing else runs. */
function restoreOf({
  turn,
  at,
  onRestore,
  busy,
}: {
  turn: Turn;
  at: number | null;
  onRestore: ((version: number) => void) | undefined;
  busy: boolean;
}): (() => void) | undefined {
  const { version } = turn;
  if (!onRestore || version === null || version === at || busy) return undefined;
  return () => onRestore(version);
}

/** A turn that ended badly: worth a Retry. */
function failed(turn: Turn): boolean {
  return turn.end !== null && turn.end.reason !== "completed" && turn.end.reason !== "stopped";
}

/*===== Turn =====*/

function TurnView({
  chatId,
  turn,
  anchor,
  running,
  renderPlan,
  onRetry,
  onRestore,
  restoring,
}: {
  chatId: string;
  turn: Turn;
  anchor: boolean;
  running: boolean;
  renderPlan: RenderPlan;
  onRetry: (() => void) | undefined;
  /** Puts the request back as this turn left it; absent when there's nothing to go back to. */
  onRestore: (() => void) | undefined;
  restoring: boolean;
}) {
  return (
    <>
      <MessageScrollerItem messageId={turn.id} scrollAnchor={anchor}>
        <UserBubble chatId={chatId} text={turn.prompt} attachments={turn.attachments} />
      </MessageScrollerItem>
      {(turn.items.length > 0 || turn.todos || turn.files || turn.end || turn.retry) && (
        <MessageScrollerItem messageId={`${turn.id}-answer`}>
          <Message>
            <MessageContent>
              {turn.todos && <TodoList todos={turn.todos} />}
              <AnswerItems items={turn.items} running={running} renderPlan={renderPlan} />
              {turn.retry && <RetryNote retry={turn.retry} />}
              {turn.files && <ChangedFiles files={turn.files} />}
              {turn.end && <EndNote end={turn.end} />}
              {(onRetry || onRestore) && (
                <MessageFooter>
                  {onRetry && (
                    <Button variant="outline" size="sm" onClick={onRetry}>
                      <RefreshCwIcon data-icon="inline-start" />
                      {m.studio_retry()}
                    </Button>
                  )}
                  {onRestore && (
                    <Button variant="outline" size="sm" disabled={restoring} onClick={onRestore}>
                      <RotateCcwIcon data-icon="inline-start" />
                      {m.studio_restore_here()}
                    </Button>
                  )}
                </MessageFooter>
              )}
            </MessageContent>
          </Message>
        </MessageScrollerItem>
      )}
      {turn.restores.map((restored) => (
        <MessageScrollerItem key={restored.id} messageId={`restored-${restored.id}`}>
          <RestoredLine item={restored} />
        </MessageScrollerItem>
      ))}
    </>
  );
}

/** The admin's message: its files above its text (a message can be files alone). */
function UserBubble({
  chatId,
  text,
  attachments,
}: {
  chatId: string;
  text: string;
  attachments: (MessageAttachment & { preview?: string })[];
}) {
  return (
    <Bubble>
      {attachments.length > 0 && <MessageAttachments chatId={chatId} attachments={attachments} />}
      {text && (
        <BubbleContent dir="auto" className="whitespace-pre-wrap">
          {text}
        </BubbleContent>
      )}
    </Bubble>
  );
}

/*===== Answer =====*/

/** Thinking and tool steps: what an answer does between its pieces of text. */
type Work = Exclude<AnswerItem, { kind: "text" }>;

/**
 * The agent's text and its work, in the order they happened. Each run of thinking and steps between two pieces of text
 * reads as one group, so a turn of twenty edits stays a single line until opened.
 */
function AnswerItems({
  items,
  running,
  renderPlan,
}: {
  items: AnswerItem[];
  running: boolean;
  renderPlan: RenderPlan;
}) {
  const groups: (AnswerItem | Work[])[] = [];
  for (const item of items) {
    const previous = groups.at(-1);
    if (item.kind === "text") groups.push(item);
    else if (Array.isArray(previous)) previous.push(item);
    else groups.push([item]);
  }

  return groups.map((group, index) => {
    if (Array.isArray(group)) {
      const first = group[0];
      if (!first) return null;
      return (
        <Trace key={first.id}>{group.length === 1 ? <WorkLine item={first} /> : <WorkGroup items={group} />}</Trace>
      );
    }
    if (group.kind !== "text") return null;
    // The newest text is still the newest only while nothing comes after it.
    const markdown = <Markdown key={group.id} text={group.text} streaming={running && index === groups.length - 1} />;
    const { plan } = group;
    if (!plan) return markdown;
    return (
      <div key={group.id} className="grid gap-3">
        {group.text && markdown}
        {renderPlan({ ...group, plan })}
      </div>
    );
  });
}

function WorkLine({ item }: { item: Work }) {
  return item.kind === "step" ? <StepLine step={item} /> : <ReasoningLine text={item.text} />;
}

/**
 * A run of thinking and steps under one line: the running step while it runs, then how many steps. Open while a step
 * runs, unless the reader toggled it.
 */
function WorkGroup({ items }: { items: Work[] }) {
  const [open, setOpen] = useState<boolean>();
  const steps = items.filter((item): item is Step => item.kind === "step");
  const running = steps.findLast((step) => step.status === "running");
  const failures = steps.filter((step) => step.status === "failed").length;
  const title = running
    ? running.summary
    : steps.length === 0
      ? m.studio_thought()
      : failures > 0
        ? m.studio_steps_failed({ count: steps.length, failed: failures })
        : m.studio_steps({ count: steps.length });

  return (
    <TraceCollapsible open={open ?? running !== undefined} onOpenChange={(next) => setOpen(next)}>
      <TraceCollapsibleTrigger>
        <TraceLine status={running ? "running" : undefined}>
          <TraceIcon>
            {running ? <Spinner /> : steps.length === 0 ? <BrainIcon /> : <CheckIcon className="text-success" />}
          </TraceIcon>
          <TraceTitle dir="auto">{title}</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent keepMounted>
        <Trace>
          {items.map((item) => (
            <WorkLine key={item.id} item={item} />
          ))}
        </Trace>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

/** The admin went back to an earlier turn's version: a line of its own, after the turn it came after. */
function RestoredLine({ item }: { item: Restored }) {
  return (
    <Trace>
      <TraceLine>
        <TraceIcon>
          <RotateCcwIcon />
        </TraceIcon>
        <TraceTitle dir="auto">{m.studio_restored({ prompt: item.prompt })}</TraceTitle>
      </TraceLine>
    </Trace>
  );
}

/*------ Steps ------*/

function StatusIcon({ status }: { status: Step["status"] }) {
  if (status === "running") return <Spinner />;
  if (status === "done") return <CheckIcon className="text-success" />;
  return <CircleAlertIcon />;
}

/** One step. Opened, it shows the tool's output. */
function StepLine({ step }: { step: Step }) {
  const line = (
    <TraceLine status={step.status === "running" ? "running" : undefined}>
      <TraceIcon>
        <StatusIcon status={step.status} />
      </TraceIcon>
      <TraceTitle dir="auto">{step.summary}</TraceTitle>
    </TraceLine>
  );
  if (!step.output) return line;
  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <pre dir="ltr" className="max-h-64 overflow-auto font-mono text-caption whitespace-pre-wrap">
          {step.output}
        </pre>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

/*------ Reasoning ------*/

function ReasoningLine({ text }: { text: string }) {
  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon>
            <BrainIcon />
          </TraceIcon>
          <TraceTitle>{m.studio_thought()}</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <Markdown text={text} streaming={false} />
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

/*===== Todo List =====*/

const TODO_ICONS = { pending: CircleIcon, in_progress: CircleDotIcon, completed: CheckIcon } as const;

const TODO_STATES: Record<Todo["status"], () => string> = {
  pending: m.studio_todo_pending,
  in_progress: m.studio_todo_in_progress,
  completed: m.studio_todo_completed,
};

/** The agent's plan for the turn, as it last updated it. */
function TodoList({ todos }: { todos: Todo[] }) {
  return (
    <ul aria-label={m.studio_plan()} className="flex flex-col gap-1 rounded-lg border p-3 text-body-sm">
      {todos.map((todo, index) => {
        const Icon = TODO_ICONS[todo.status];
        return (
          <li
            key={index}
            className={todo.status === "completed" ? "flex gap-2 text-muted-foreground line-through" : "flex gap-2"}
          >
            <Icon aria-hidden className="mt-1 size-4 shrink-0" />
            <span dir="auto">
              <span className="sr-only">{TODO_STATES[todo.status]()}: </span>
              {todo.content}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/*===== Changed Files =====*/

const FILE_STATUS: Record<string, () => string> = {
  A: m.studio_file_added,
  M: m.studio_file_changed,
  D: m.studio_file_deleted,
  R: m.studio_file_renamed,
};

/** What the turn's commit changed in the site's code. */
function ChangedFiles({ files }: { files: ChangedFile[] }) {
  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine>
            <TraceIcon>
              <FileDiffIcon />
            </TraceIcon>
            <TraceTitle>{m.studio_changed_files({ count: files.length })}</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <ul className="flex flex-col gap-0.5 text-caption">
            {files.map((file) => (
              <li key={file.path}>
                <span dir="ltr" className="font-mono">
                  {file.path}
                </span>{" "}
                <span className="text-muted-foreground">({FILE_STATUS[file.status]?.() ?? file.status})</span>
              </li>
            ))}
          </ul>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}

/*===== End Note =====*/

/** The model request failed and the agent is waiting to try again; the waits grow, so the admin knows it isn't stuck. */
function RetryNote({ retry }: { retry: NonNullable<Turn["retry"]> }) {
  return (
    <p className="flex items-center gap-2 text-body-sm text-muted-foreground">
      <Spinner />
      {m.studio_model_retrying({ attempt: retry.attempt, max: retry.max })}
    </p>
  );
}

/** How a turn ended, when it didn't simply complete. */
function EndNote({ end }: { end: NonNullable<Turn["end"]> }) {
  if (end.reason === "completed") return null;
  if (end.reason === "stopped" || end.reason === "aborted") {
    return (
      <p className="flex items-center gap-2 text-body-sm text-muted-foreground">
        <CircleDashedIcon aria-hidden className="size-4" />
        {m.studio_turn_stopped()}
      </p>
    );
  }
  const text =
    end.reason === "box-stopped"
      ? m.studio_turn_box_stopped()
      : end.reason === "max-tokens"
        ? m.studio_turn_too_long()
        : end.message
          ? m.studio_turn_failed_with({ message: end.message })
          : m.studio_turn_failed();
  return <p className="text-body-sm text-destructive">{text}</p>;
}
