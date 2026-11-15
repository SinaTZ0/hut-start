import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { Alert, AlertDescription } from "#/components/primitive/alert/alert";
import { SidebarTrigger } from "#/components/primitive/sidebar/sidebar";
import { pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/_admin-studio-layout/admin/studio")({
  head: (args) => pageMeta({ args, title: m.studio_title(), index: false }),
  component: StudioPage,
});

/*===== Studio Page =====*/

/** The studio with no request open: where to start, and what stands in the way when the studio can't work. */
function StudioPage() {
  const { data } = useSuspenseQuery(orpc.studio.requests.queryOptions());

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-admin-bar items-center gap-3 border-b bg-card px-gutter">
        <SidebarTrigger />
        <h1 className="text-title text-heading">{m.studio_title()}</h1>
      </header>
      <div className="grid flex-1 place-items-center p-8">
        <div className="grid max-w-120 gap-4 text-center">
          {!data.configured ? (
            <Alert variant="warning">
              <AlertDescription>{m.studio_notice_unconfigured()}</AlertDescription>
            </Alert>
          ) : !data.reachable ? (
            <Alert variant="warning">
              <AlertDescription>{m.studio_notice_unreachable()}</AlertDescription>
            </Alert>
          ) : null}
          <p className="text-muted-foreground">{m.studio_pick()}</p>
        </div>
      </div>
    </div>
  );
}
