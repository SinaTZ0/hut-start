import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";

import { SiteFooter } from "#/components/shared/site-footer/site-footer";
import { SiteHeader } from "#/components/shared/site-header/site-header";
import { setReportedUser } from "#/lib/error-reporting.browser";
import { pageMetaQuery } from "#/lib/page-names";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== Route =====*/
export const Route = createFileRoute("/_site-layout")({
  // The header needs the viewer on every page, so it is loaded before any page renders.
  beforeLoad: ({ context }) => context.queryClient.ensureQueryData(orpc.session.viewer.queryOptions()),
  // The admin's names and search text for every page: the menu and footer name pages by them, and each page's `head`
  // reads them from this loader's data (`#/lib/page-names`).
  loader: ({ context }) => context.queryClient.ensureQueryData(pageMetaQuery()),
  component: SiteLayout,
});

/*===== Site Layout =====*/

/** The chrome shared by every page: skip link, header, `main` landmark and footer. */
function SiteLayout() {
  const { data: viewer } = useSuspenseQuery(orpc.session.viewer.queryOptions());
  const userId = viewer?.id ?? null;

  /*------ Error Reports ------*/
  // Browser reports carry the signed-in user's ID, like the server's (docs/backend/logging.md → User ID). Sign-in and
  // sign-out invalidate the viewer query, which updates it.
  useEffect(() => setReportedUser(userId), [userId]);

  return (
    // Below `lg` the tab bar is fixed over the bottom of the screen; the padding keeps the footer clear of it.
    <div className="relative flex min-h-svh flex-col pb-tab-bar lg:pb-0">
      <a
        href="#main"
        className="sr-only z-50 rounded-sm bg-primary px-4 py-2 text-button text-primary-foreground focus:not-sr-only focus:fixed focus:inset-s-4 focus:top-4"
      >
        {m.common_skip_to_content()}
      </a>
      <SiteHeader viewer={viewer} />
      {/* The header lies over the page's top, so `main` leaves its height free. */}
      <main id="main" className="flex-1 pt-header">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
