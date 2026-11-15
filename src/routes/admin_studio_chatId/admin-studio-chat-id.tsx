import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { PlayIcon, RotateCwIcon, SquareIcon, Trash2Icon } from "lucide-react";
import { z } from "zod";

import { Button } from "#/components/primitive/button/button";
import { SidebarTrigger } from "#/components/primitive/sidebar/sidebar";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { toast } from "#/components/primitive/toast/toast";
import { ConfirmAction } from "#/components/shared/confirm-action/confirm-action";
import { StudioBoxStateBadge } from "#/components/shared/studio-box-state/studio-box-state";
import { describeApiFailure } from "#/lib/api-error";
import { pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import type { BoxFailure, BoxState } from "#/orpc/studio/constants";
import type { StudioRequest } from "#/orpc/studio/contract";
import { m } from "#/paraglide/messages";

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

const DETAILS: Record<Exclude<BoxState, "failed">, () => string> = {
  making: m.studio_detail_making,
  starting: m.studio_detail_starting,
  running: m.studio_detail_running,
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
 * One request: its workspace's state, and starting, stopping or deleting it. The list's query is the one the sidebar
 * reads again, so the state here follows it.
 */
function RequestPage() {
  const { chatId } = Route.useParams();
  const { data } = useSuspenseQuery(orpc.studio.requests.queryOptions());
  const request = data.requests.find((listed) => listed.id === chatId);

  return (
    <div className="flex min-h-svh flex-col">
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

  return (
    <>
      {/*------ Bar ------*/}
      <header className="flex h-admin-bar items-center gap-3 border-b bg-card px-gutter">
        <SidebarTrigger />
        <h1 className="min-w-0 truncate text-title text-heading">{title}</h1>
        <StudioBoxStateBadge state={request.state} />
        <div className="ms-auto flex shrink-0 items-center gap-1.5">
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

      {/*------ State ------*/}
      <div className="grid flex-1 place-items-center p-8">
        <div className="grid max-w-120 justify-items-center gap-4 text-center">
          <p className="text-muted-foreground">
            {request.state === "failed" ? FAILURES[request.failure ?? "failed"]() : DETAILS[request.state]()}
          </p>
          {request.state === "stopped" && (
            <Button variant="edit" disabled={pending} onClick={() => start.mutate({ id: request.id })}>
              {start.isPending ? <Spinner /> : <PlayIcon data-icon="inline-start" />}
              {m.studio_start()}
            </Button>
          )}
          {request.state === "failed" && (
            <Button variant="edit" disabled={pending} onClick={() => start.mutate({ id: request.id })}>
              {start.isPending ? <Spinner /> : <RotateCwIcon data-icon="inline-start" />}
              {m.studio_try_again()}
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
