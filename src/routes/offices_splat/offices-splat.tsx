import { createFileRoute, notFound } from "@tanstack/react-router";

import { TextLink } from "#/components/shared/text-link/text-link";
import { pageMeta } from "#/lib/seo";
import { m } from "#/paraglide/messages";

/*===== Route =====*/
// Every office is a route of its own (`src/routes.ts`), so any other address under `/offices/` is one that doesn't
// exist here, often an office of the old site that hasn't moved yet: this route only answers it with the section's
// not-found page, which sends the visitor to the contact page's list of offices.

export const Route = createFileRoute("/_site-layout/offices/$")({
  loader: () => {
    throw notFound();
  },
  head: (args) => pageMeta({ args, title: m.office_not_found_title(), index: false }),
  notFoundComponent: OfficeNotFound,
});

/*===== Not Found =====*/

function OfficeNotFound() {
  return (
    <div className="mx-auto flex max-w-site flex-col items-center gap-4 px-gutter py-section text-center">
      <h1 className="text-h1">{m.office_not_found_title()}</h1>
      <p className="max-w-xl text-muted-foreground">{m.office_not_found_details()}</p>
      <TextLink href="/contact">{m.office_not_found_back()}</TextLink>
    </div>
  );
}
