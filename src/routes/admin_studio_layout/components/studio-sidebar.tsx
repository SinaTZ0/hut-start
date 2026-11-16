import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ArrowRightIcon, EllipsisIcon, PencilIcon, SquarePenIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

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
  DropdownMenuTrigger,
} from "#/components/primitive/dropdown-menu/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "#/components/primitive/sidebar/sidebar";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { toast } from "#/components/primitive/toast/toast";
import { BOX_STATE_LABELS, isBoxChanging } from "#/components/shared/studio-box-state/studio-box-state";
import { describeApiFailure } from "#/lib/api-error";
import { formatDate } from "#/lib/locale";
import { orpc } from "#/orpc/client";
import { TITLE_MAX_LENGTH } from "#/orpc/studio/constants";
import type { StudioOverview, StudioRequest } from "#/orpc/studio/contract";
import { m } from "#/paraglide/messages";

/*===== List =====*/

// Nothing tells the page when a box changes (made, started, stopped by itself), so the list is read again: often while
// one is on its way, rarely otherwise. A box stops itself after 30 idle minutes.
const CHANGING_MS = 3_000;
const SETTLED_MS = 15_000;

/** The requests with their boxes' states, read again while the page is open. */
function studioRequestsQuery() {
  return {
    ...orpc.studio.requests.queryOptions(),
    refetchInterval: (query: { state: { data?: StudioOverview } }) =>
      query.state.data?.requests.some((request) => isBoxChanging(request.state) || request.sending)
        ? CHANGING_MS
        : SETTLED_MS,
  };
}

/*===== Groups =====*/

const DAY_MS = 24 * 60 * 60 * 1000;

/** The requests by when they were made: today, the 7 days before, and older. The list comes newest first. */
function groupRequests(requests: StudioRequest[]): { label: string; requests: StudioRequest[] }[] {
  const today = new Date().setHours(0, 0, 0, 0);
  const groups = [
    { label: m.studio_group_today(), from: today, requests: [] as StudioRequest[] },
    { label: m.studio_group_week(), from: today - 7 * DAY_MS, requests: [] as StudioRequest[] },
    { label: m.studio_group_older(), from: -Infinity, requests: [] as StudioRequest[] },
  ];
  for (const request of requests) {
    groups.find((group) => request.createdAt.getTime() >= group.from)?.requests.push(request);
  }
  return groups.filter((group) => group.requests.length > 0);
}

/*===== Studio Sidebar =====*/

/**
 * The list of requests, ported from the prototype's chat history: New request, then the requests by when they were
 * made, the open one marked, each with its workspace's state unless it's ready. At its foot, the way back to the
 * admin's other tools.
 */
export function StudioSidebar() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setOpenMobile } = useSidebar();
  const { data } = useSuspenseQuery(studioRequestsQuery());
  const { chatId } = useParams({ strict: false });
  const groups = groupRequests(data.requests);

  const create = useMutation(
    orpc.studio.create.mutationOptions({
      onSuccess: ({ id }) => {
        setOpenMobile(false);
        void navigate({ to: "/admin/studio/$chatId", params: { chatId: id } });
      },
      onError: (error) => {
        const { message } = describeApiFailure({ error, fallback: m.studio_action_failed() });
        toast.add({ title: message ?? m.studio_action_failed(), type: "error" });
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: orpc.studio.requests.key() }),
    }),
  );

  return (
    <Sidebar side="start" aria-label={m.studio_sidebar_label()}>
      {/*------ Header ------*/}
      <SidebarHeader>
        <p className="px-2 pt-1 font-bold text-sidebar-accent-foreground">{m.studio_title()}</p>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              variant="outline"
              disabled={!data.configured || create.isPending}
              onClick={() => create.mutate(undefined)}
            >
              {create.isPending ? <Spinner /> : <SquarePenIcon />}
              <span>{m.studio_new_request()}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarSeparator />

      {/*------ Requests ------*/}
      <SidebarContent>
        {groups.length === 0 ? (
          <p className="px-4 py-2 text-body-sm text-sidebar-muted">{m.studio_empty()}</p>
        ) : (
          groups.map((group, index) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel id={`studio-group-${index}`}>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu aria-labelledby={`studio-group-${index}`}>
                  {group.requests.map((request) => (
                    <RequestRow
                      key={request.id}
                      request={request}
                      current={request.id === chatId}
                      onOpen={() => setOpenMobile(false)}
                    />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))
        )}
      </SidebarContent>

      {/*------ Footer ------*/}
      <SidebarSeparator />
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton render={<Link to="/admin/articles" />}>
              <ArrowRightIcon className="ltr:rotate-180" />
              <span>{m.studio_back_to_admin()}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

/*===== Request Row =====*/

/**
 * A request in the list: its title, or before it has one, when it was made; its workspace's state unless it's ready;
 * and a menu, ported from the prototype's, with Rename (in place: Enter saves, Escape cancels) and Delete (after a
 * confirmation). Deleting the open request goes back to the studio's start.
 */
function RequestRow({ request, current, onOpen }: { request: StudioRequest; current: boolean; onOpen: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const title = request.title || formatDate(request.createdAt, { dateStyle: "medium", timeStyle: "short" });
  const refresh = () => queryClient.invalidateQueries({ queryKey: orpc.studio.requests.key() });
  const rename = useMutation(
    orpc.studio.rename.mutationOptions({
      onError: () => toast.add({ title: m.studio_rename_failed(), type: "error" }),
      onSettled: refresh,
    }),
  );
  const remove = useMutation(
    orpc.studio.remove.mutationOptions({
      onSuccess: () => {
        setConfirming(false);
        if (current) void navigate({ to: "/admin/studio" });
      },
      onError: (error) => {
        const { message } = describeApiFailure({ error, fallback: m.studio_action_failed() });
        toast.add({ title: message ?? m.studio_action_failed(), type: "error" });
      },
      onSettled: refresh,
    }),
  );

  /*------ Rename ------*/
  if (renaming) {
    const save = (value: string) => {
      const next = value.trim();
      setRenaming(false);
      if (next !== "" && next !== request.title) rename.mutate({ id: request.id, title: next });
    };
    return (
      <SidebarMenuItem>
        <SidebarInput
          aria-label={m.studio_title_label()}
          defaultValue={request.title}
          maxLength={TITLE_MAX_LENGTH}
          // Opened by the admin's own pick of Rename: focus follows it.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          onFocus={(event) => event.currentTarget.select()}
          onBlur={(event) => save(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") save(event.currentTarget.value);
            if (event.key === "Escape") setRenaming(false);
          }}
        />
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuItem>
      {/*------ Link ------*/}
      <SidebarMenuButton
        isActive={current}
        render={
          <Link
            to="/admin/studio/$chatId"
            params={{ chatId: request.id }}
            aria-current={current ? "page" : undefined}
            onClick={onOpen}
          />
        }
      >
        {/* Truncated itself: the button truncates only its last child, which the state can be. */}
        <span title={title} className="min-w-0 flex-1 truncate">
          {title}
        </span>
        {/* Plain text, not the badge: the badge's tones are for the page, and the band would swallow the outline ones. */}
        {request.state !== "running" && (
          <span className="flex shrink-0 items-center gap-1 text-caption text-sidebar-muted">
            {isBoxChanging(request.state) && <Spinner />}
            {BOX_STATE_LABELS[request.state]()}
          </span>
        )}
      </SidebarMenuButton>

      {/*------ Menu ------*/}
      <DropdownMenu>
        <DropdownMenuTrigger render={<SidebarMenuAction showOnHover aria-label={m.studio_more_for({ title })} />}>
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="inline-end" align="start">
          <DropdownMenuItem onClick={() => setRenaming(true)}>
            <PencilIcon />
            {m.studio_rename()}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setConfirming(true)}>
            <Trash2Icon />
            {m.studio_remove()}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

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
    </SidebarMenuItem>
  );
}
