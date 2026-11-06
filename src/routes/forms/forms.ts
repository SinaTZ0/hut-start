import { createFileRoute, redirect } from "@tanstack/react-router";

/*===== Route =====*/

// The forms and regulations page moved to `/documents`, so `/form/<slug>` (the forms an admin builds) can't be mistaken
// for it (docs/future-plan/cms/phase-two/form-builder.md, step 0). A permanent redirect keeps shared links and search
// results working; the browser carries the `#forms-<section>` anchor over, and the router keeps the language prefix.
export const Route = createFileRoute("/forms")({
  beforeLoad: () => {
    throw redirect({ to: "/documents", statusCode: 301 });
  },
});
