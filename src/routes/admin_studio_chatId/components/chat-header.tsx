import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ChevronDownIcon, EllipsisIcon, PencilIcon, SquareIcon, SquarePenIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { Badge } from "#/components/primitive/badge/badge";
import { Button } from "#/components/primitive/button/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/primitive/dialog/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/primitive/dropdown-menu/dropdown-menu";
import { Input } from "#/components/primitive/input/input";
import { SidebarTrigger } from "#/components/primitive/sidebar/sidebar";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { toast } from "#/components/primitive/toast/toast";
import { BOX_STATE_LABELS, StudioBoxStateBadge } from "#/components/shared/studio-box-state/studio-box-state";
import { describeApiFailure } from "#/lib/api-error";
import { formatDate } from "#/lib/locale";
import { orpc } from "#/orpc/client";
import { TITLE_MAX_LENGTH } from "#/orpc/studio/constants";
import type { StudioRequest } from "#/orpc/studio/contract";
import { m } from "#/paraglide/messages";
import { useNewRequest } from "#/routes/admin_studio_layout/hooks/use-new-request";

import { SubmitDialog } from "./submit-dialog";

/** How many of the newest requests the switcher lists; the sidebar has them all. */
const SWITCHER_SIZE = 10;

function onError(error: unknown) {
  const { message } = describeApiFailure({ error, fallback: m.studio_action_failed() });
  toast.add({ title: message ?? m.studio_action_failed(), type: "error" });
}

/*===== Chat Header =====*/

/**
 * The chat column's 48 px header, in place of the full-width bar it had (docs/future-plan/cms/studio-rework.md → 1):
 * the list's toggle, the request's title as a menu to switch requests or start a new one, its state, Submit, and a ⋯
 * menu with Rename, Stop and Delete. Laid out like the prototype's (`../sdk-page-builder/src/routes/home/chat.tsx`).
 */
export function ChatHeader({
  request,
  title,
  busy,
  running,
  blocked,
  connecting,
}: {
  request: StudioRequest;
  title: string;
  /** Another action on the box (Start) is on its way. */
  busy: boolean;
  /** A turn is running or a message is on its way. */
  running: boolean;
  blocked: boolean;
  /** The chat's history is in but its live events aren't connected yet. */
  connecting: boolean;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: orpc.studio.requests.key() });

  const stop = useMutation(orpc.studio.stop.mutationOptions({ onError, onSettled: refresh }));
  const remove = useMutation(
    orpc.studio.remove.mutationOptions({
      onSuccess: () => {
        setConfirming(false);
        void navigate({ to: "/admin/studio" });
      },
      onError,
      onSettled: refresh,
    }),
  );
  const rename = useMutation(
    orpc.studio.rename.mutationOptions({
      onError: () => toast.add({ title: m.studio_rename_failed(), type: "error" }),
      onSettled: refresh,
    }),
  );
  const pending = busy || stop.isPending || remove.isPending;
  const canStop = request.state === "running" || request.state === "starting";

  return (
    <header className="flex h-12 shrink-0 items-center gap-1.5 border-b px-2">
      <SidebarTrigger />
      {/* The page's heading; its visible title is the switcher's, since a heading can't sit in a button. */}
      <h1 className="sr-only">{title}</h1>
      <RequestSwitcher current={request.id} title={title} />

      {/*------ State ------*/}
      {connecting && (
        <span className="shrink-0 text-muted-foreground" title={m.studio_connecting()}>
          <Spinner />
          <span className="sr-only">{m.studio_connecting()}</span>
        </span>
      )}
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

      {/*------ Submit ------*/}
      {request.pagesWaiting && !request.sending ? (
        <SubmitDialog request={request} disabled={pending} />
      ) : (
        // A request that hasn't chosen what it's for has nothing to submit.
        request.kind !== null &&
        !request.submittedAt &&
        !blocked &&
        (request.state === "running" || request.state === "stopped") && (
          <SubmitDialog request={request} disabled={pending || running} />
        )
      )}

      {/*------ More ------*/}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={m.studio_more_for({ title })} />}
        >
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          <DropdownMenuItem onClick={() => setRenaming(true)}>
            <PencilIcon />
            {m.studio_rename()}
          </DropdownMenuItem>
          {canStop && (
            <DropdownMenuItem disabled={pending} onClick={() => stop.mutate({ id: request.id })}>
              <SquareIcon />
              {m.studio_stop()}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" disabled={pending} onClick={() => setConfirming(true)}>
            <Trash2Icon />
            {m.studio_remove()}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/*------ Rename ------*/}
      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent showCloseButton={false}>
          <form
            className="contents"
            onSubmit={(event) => {
              event.preventDefault();
              const next = String(new FormData(event.currentTarget).get("title") ?? "").trim();
              setRenaming(false);
              if (next !== "" && next !== request.title) rename.mutate({ id: request.id, title: next });
            }}
          >
            <DialogHeader>
              <DialogTitle>{m.studio_rename()}</DialogTitle>
            </DialogHeader>
            <Input
              name="title"
              aria-label={m.studio_title_label()}
              defaultValue={request.title}
              maxLength={TITLE_MAX_LENGTH}
              onFocus={(event) => event.currentTarget.select()}
            />
            <DialogFooter>
              <Button type="submit" variant="edit">
                {m.studio_rename_save()}
              </Button>
              <DialogClose render={<Button variant="edit-quiet" />}>{m.article_action_cancel()}</DialogClose>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/*------ Delete ------*/}
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{m.studio_remove_question({ title })}</DialogTitle>
            <DialogDescription>{m.studio_remove_detail()}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate({ id: request.id })}>
              {remove.isPending && <Spinner data-icon="inline-start" />}
              {m.studio_remove()}
            </Button>
            <DialogClose render={<Button variant="edit-quiet" />}>{m.article_action_cancel()}</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}

/*===== Request Switcher =====*/

/**
 * The request's title, as a menu: New request, then the newest requests with their workspaces' states, so the admin
 * can move between them with the list closed.
 */
function RequestSwitcher({ current, title }: { current: string; title: string }) {
  const navigate = useNavigate();
  const { data } = useSuspenseQuery(orpc.studio.requests.queryOptions());
  const create = useNewRequest();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="min-w-0 flex-1 justify-start"
            aria-label={m.studio_switch_request({ title })}
          />
        }
      >
        <span className="min-w-0 truncate font-bold text-heading">{title}</span>
        <ChevronDownIcon data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuItem disabled={!data.configured || create.isPending} onClick={() => create.mutate(undefined)}>
          {create.isPending ? <Spinner /> : <SquarePenIcon />}
          {m.studio_new_request()}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={current}
          onValueChange={(chatId: string) => void navigate({ to: "/admin/studio/$chatId", params: { chatId } })}
        >
          {data.requests.slice(0, SWITCHER_SIZE).map((request) => (
            <DropdownMenuRadioItem key={request.id} value={request.id}>
              <span className="min-w-0 flex-1 truncate">
                {request.title || formatDate(request.createdAt, { dateStyle: "medium", timeStyle: "short" })}
              </span>
              {request.state !== "running" && (
                <span className="shrink-0 text-caption text-muted-foreground">{BOX_STATE_LABELS[request.state]()}</span>
              )}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
