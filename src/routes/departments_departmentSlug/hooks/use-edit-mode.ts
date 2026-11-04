import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";

import { orpc } from "#/orpc/client";

/*===== Edit Mode =====*/
const route = getRouteApi("/_site-layout/departments/$departmentSlug");

/** Whether the viewer may edit the page. The API checks this again on every write; this only decides what to show. */
export function useCanEdit(): boolean {
  const { data: viewer } = useSuspenseQuery(orpc.session.viewer.queryOptions());
  return viewer?.role === "admin";
}

/** Whether the page is being edited now: `?edit=1`, which means nothing to anyone but an admin. */
export function useEditing(): boolean {
  const asked = route.useSearch({ select: (search) => search.edit === 1 });
  const canEdit = useCanEdit();
  return asked && canEdit;
}

/*===== After a Write =====*/
/** Reloads what a write changed: this page, and the index's counts. Resolves once they're fresh. */
export function useRefreshDepartment(): () => Promise<unknown> {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.department.get.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.department.list.key() }),
    ]);
}
