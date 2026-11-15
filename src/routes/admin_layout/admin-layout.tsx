import { createFileRoute, Outlet, redirect, useMatch } from "@tanstack/react-router";
import { useEffect } from "react";

import { SidebarInset, SidebarProvider } from "#/components/primitive/sidebar/sidebar";
import { setReportedUser } from "#/lib/error-reporting.browser";
import { roleHomePath } from "#/lib/viewer";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { AdminSidebar } from "#/routes/admin_layout/components/admin-sidebar";

/*===== Guard =====*/
/**
 * Every route below this layout is for admins. Signed out: sign in, then come back. Any other role: that role's own home.
 *
 * This guard only shapes navigation. The data is protected where it's served: every procedure these pages call checks the
 * role again (`requireRoleMiddleware("admin")`).
 */
export const Route = createFileRoute("/_admin-layout")({
  beforeLoad: async ({ context, location }) => {
    const viewer = await context.queryClient.ensureQueryData(orpc.session.viewer.queryOptions());
    if (!viewer) throw redirect({ to: "/auth", search: { redirectTo: location.href } });
    if (viewer.role !== "admin") throw redirect({ href: roleHomePath(viewer.role) });
    return { viewer };
  },
  // The sidebar's count of waiting messages. A prefetch, so a failure leaves the badge out rather than the page.
  loader: ({ context }) => context.queryClient.prefetchQuery(orpc.inbox.counts.queryOptions()),
  component: AdminLayout,
});

/*===== Admin Layout =====*/

/**
 * The frame of the admin's tools: the admin sidebar instead of the site header and footer, and computers only, since
 * writing is computer work. Two take the whole screen: the preview, which shows the article as a visitor will see it,
 * and the studio, whose chat and preview need the room and whose list of requests takes the sidebar's place.
 */
function AdminLayout() {
  const { viewer } = Route.useRouteContext();
  const isPreview = Boolean(useMatch({ from: "/_admin-layout/admin/articles/$draftId/preview", shouldThrow: false }));
  const isStudio = Boolean(useMatch({ from: "/_admin-layout/_admin-studio-layout", shouldThrow: false }));

  // Browser reports carry the signed-in user's ID, as the site's layout arranges for its pages.
  useEffect(() => setReportedUser(viewer.id), [viewer.id]);

  return (
    <>
      <main className="grid min-h-svh place-items-center p-8 text-center text-muted-foreground md:hidden">
        <p>{m.admin_computer_only()}</p>
      </main>
      {isPreview ? (
        <main id="main" className="min-h-svh max-md:hidden">
          <Outlet />
        </main>
      ) : isStudio ? (
        <div className="max-md:hidden">
          <Outlet />
        </div>
      ) : (
        // The provider stays mounted from one admin page to the next, so the sidebar stays folded or open between them.
        <SidebarProvider className="max-md:hidden">
          <AdminSidebar viewer={viewer} />
          <SidebarInset id="main">
            <Outlet />
          </SidebarInset>
        </SidebarProvider>
      )}
    </>
  );
}
