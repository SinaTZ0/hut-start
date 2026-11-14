import { createFileRoute, notFound } from "@tanstack/react-router";

import { TextLink } from "#/components/shared/text-link/text-link";
import { pageMeta } from "#/lib/seo";
import { m } from "#/paraglide/messages";

/*===== Route =====*/
// Every department and its labs page is a route of its own (`src/routes.ts`), so any other address under
// `/departments/` is one that doesn't exist: this route only answers it with the section's not-found page, which sends
// the visitor to the list of departments rather than the home page. It starts with `$slug` because a bare `/$` also
// matches `/departments` itself, and the router ranked it above the list's own route.

export const Route = createFileRoute("/_site-layout/departments/$slug/$")({
  loader: () => {
    throw notFound();
  },
  head: (args) => pageMeta({ args, title: m.department_not_found_title(), index: false }),
  notFoundComponent: DepartmentNotFound,
});

/*===== Not Found =====*/

function DepartmentNotFound() {
  return (
    <div className="mx-auto flex max-w-site flex-col items-center gap-4 px-gutter py-section text-center">
      <h1 className="text-h1">{m.department_not_found_title()}</h1>
      <p className="max-w-xl text-muted-foreground">{m.department_not_found_details()}</p>
      <TextLink href="/departments">{m.department_not_found_back()}</TextLink>
    </div>
  );
}
