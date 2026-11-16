import { type QueryKey, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useSearch } from "@tanstack/react-router";
import { CheckIcon, PencilIcon, SparklesIcon } from "lucide-react";
import { createContext, type ReactNode, useContext, useMemo } from "react";
import { z } from "zod";

import { Button } from "#/components/primitive/button/button";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { toast } from "#/components/primitive/toast/toast";
import { describeApiFailure } from "#/lib/api-error";
import { PAGES } from "#/lib/pages";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== Edit Mode =====*/

/** Add to a route's search schema: `?edit=1` keeps edit mode through a refresh, and means nothing to anyone but an admin. */
export const editSearchParam = z.literal(1).optional().catch(undefined);

/** Whether the viewer may edit the page. The API checks this again on every write; this only decides what to show. */
export function useCanEdit(): boolean {
  const { data: viewer } = useSuspenseQuery(orpc.session.viewer.queryOptions());
  return viewer?.role === "admin";
}

/** Whether the page is being edited now. */
export function useEditing(): boolean {
  const asked = useSearch({ strict: false, select: (search) => search.edit === 1 });
  const canEdit = useCanEdit();
  return asked && canEdit;
}

/*===== Editable Page =====*/

const RefreshContext = createContext<(() => Promise<unknown>) | null>(null);

/** Reloads what a write on this page changed. Resolves once it's fresh, so typed text can give way to the new value. */
export function useRefreshAfterEdit(): () => Promise<unknown> {
  const refresh = useContext(RefreshContext);
  if (!refresh) throw new Error("An editable value has to be inside <EditablePage>");
  return refresh;
}

/**
 * Makes a page editable: what's inside can use the controls in this folder, and an admin gets the Edit button.
 * `reloads` names every query a write here can change, including other pages' that show the same rows.
 */
export function EditablePage({ reloads, children }: { reloads: QueryKey[]; children: ReactNode }) {
  const queryClient = useQueryClient();
  const editing = useEditing();
  const refresh = useMemo(
    () => () => Promise.all(reloads.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
    [queryClient, reloads],
  );

  return (
    <RefreshContext.Provider value={refresh}>
      {/* While editing, a link is something to change, not to follow: a click just beside a text would leave the page. */}
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- Only stops links; it adds nothing to operate. */}
      <div
        className="contents"
        onClickCapture={(event) => {
          if (editing && event.target instanceof Element && event.target.closest("a")) event.preventDefault();
        }}
      >
        {children}
      </div>
      <EditButton />
    </RefreshContext.Provider>
  );
}

/**
 * Turns edit mode on and off, for admins and from `md` up: editing is computer work. It floats so that leaving is always
 * in reach, above the tab bar where that still shows. Beside it, out of edit mode, the way to change the page with the
 * studio's agent.
 */
function EditButton() {
  const canEdit = useCanEdit();
  const editing = useEditing();
  const navigate = useNavigate();
  if (!canEdit) return null;

  return (
    <div className="fixed end-6 bottom-20 z-30 hidden gap-2 md:flex xl:bottom-6">
      {!editing && <StudioButton />}
      <Button
        variant="edit"
        onClick={() =>
          void navigate({
            to: ".",
            search: (prev) => ({ ...prev, edit: editing ? undefined : 1 }),
            replace: true,
            resetScroll: false,
          })
        }
      >
        {editing ? <CheckIcon data-icon="inline-start" /> : <PencilIcon data-icon="inline-start" />}
        {editing ? m.edit_leave() : m.edit_enter()}
      </Button>
    </div>
  );
}

/**
 * Opens a studio request on this page, for its content only (docs/studio.md → A Page's Request): what edit mode can't
 * do in place, a row added or a photo put in, the agent does in its own copy of the site. Only on a page of the registry.
 */
function StudioButton() {
  const navigate = useNavigate();
  const pageId = useLocation({ select: (location) => PAGES.find((entry) => entry.path === location.pathname)?.id });
  const create = useMutation(
    orpc.studio.create.mutationOptions({
      onSuccess: ({ id }) => void navigate({ to: "/admin/studio/$chatId", params: { chatId: id } }),
      onError: (error) => {
        const { message } = describeApiFailure({ error, fallback: m.studio_action_failed() });
        toast.add({ title: message ?? m.studio_action_failed(), type: "error" });
      },
    }),
  );
  if (!pageId) return null;

  return (
    <Button variant="edit" disabled={create.isPending} onClick={() => create.mutate({ pageId })}>
      {create.isPending ? <Spinner data-icon="inline-start" /> : <SparklesIcon data-icon="inline-start" />}
      {m.edit_open_studio()}
    </Button>
  );
}
