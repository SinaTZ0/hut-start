import { createFileRoute, Outlet, useParams } from "@tanstack/react-router";
import { useState } from "react";

import { SidebarInset, SidebarProvider } from "#/components/primitive/sidebar/sidebar";
import { orpc } from "#/orpc/client";
import { StudioSidebar } from "#/routes/admin_studio_layout/components/studio-sidebar";

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/_admin-studio-layout")({
  loader: ({ context }) => context.queryClient.ensureQueryData(orpc.studio.requests.queryOptions()),
  component: StudioLayout,
});

/*===== Studio Layout =====*/

/**
 * The studio, on the whole screen (the admin layout hands it over): the list of requests in place of the admin
 * sidebar, linking back to it, and the open request beside it. Ported from the prototype's page
 * (`../sdk-page-builder/src/routes/home/chat.tsx`; docs/future-plan/cms/cms-plan.md → Rules).
 *
 * The list is open on the studio's start and closed while a request is open, so the chat and the preview get the room
 * (docs/future-plan/cms/studio-rework.md → Rules); the toggle opens it until the admin moves to another request.
 */
function StudioLayout() {
  const { chatId } = useParams({ strict: false });
  const [open, setOpen] = useState(chatId === undefined);
  const [shownFor, setShownFor] = useState(chatId);
  if (chatId !== shownFor) {
    setShownFor(chatId);
    setOpen(chatId === undefined);
  }

  return (
    <SidebarProvider open={open} onOpenChange={setOpen}>
      <StudioSidebar />
      <SidebarInset id="main">
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
}
