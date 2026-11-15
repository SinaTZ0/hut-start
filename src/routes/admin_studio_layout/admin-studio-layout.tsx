import { createFileRoute, Outlet } from "@tanstack/react-router";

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
 * (`../sdk-page-builder/src/routes/home/chat.tsx`; docs/future-plan/cms/cms-plan.md → Building the Studio Page).
 */
function StudioLayout() {
  return (
    <SidebarProvider>
      <StudioSidebar />
      <SidebarInset id="main">
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
}
