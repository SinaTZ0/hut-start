import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useEffect } from "react";

import { setReportedUser } from "#/lib/error-reporting.browser";
import { roleHomePath } from "#/lib/viewer";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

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
  component: AdminLayout,
});

/*===== Admin Layout =====*/

/** The frame of the admin's tools: no site header or footer, and computers only, since writing is computer work. */
function AdminLayout() {
  const { viewer } = Route.useRouteContext();

  // Browser reports carry the signed-in user's ID, as the site's layout arranges for its pages.
  useEffect(() => setReportedUser(viewer.id), [viewer.id]);

  return (
    <main id="main" className="min-h-svh">
      <p className="grid min-h-svh place-items-center p-8 text-center text-muted-foreground md:hidden">
        {m.admin_computer_only()}
      </p>
      <div className="max-md:hidden">
        <Outlet />
      </div>
    </main>
  );
}
