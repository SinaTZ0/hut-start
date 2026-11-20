import { CheckIcon } from "lucide-react";

import { Button } from "#/components/primitive/button/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "#/components/primitive/card/card";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { copyTarget } from "#/lib/new-page/target";
import { NO_OVERRIDES, type Page, PAGES, pageName } from "#/lib/pages";
import type { StudioPlan } from "#/orpc/studio/plan";
import { m } from "#/paraglide/messages";

/*===== Plan Card =====*/
// A request for something else plans before it builds (docs/future-plan/cms/studio-rework.md → 6): the plan the agent
// ended its answer with, and Agree. Agreeing is the server's to check again; this only shows what it would refuse.

const name = (entry: Page) => pageName({ entry, overrides: NO_OVERRIDES });

/** Why the plan's new page can't go where it says, as the server would refuse it; null when it can. */
function newPageProblem(newPage: NonNullable<StudioPlan["newPage"]>, like: Page | undefined): string | null {
  if (!like) return m.studio_new_error_page();
  const target = copyTarget({ like, path: newPage.path });
  switch (target.kind) {
    case "plan":
      return null;
    case "not-copyable":
      return m.studio_new_error_not_copyable();
    case "shape":
      return m.studio_new_error_shape({ prefix: target.prefix });
    case "reserved":
      return m.studio_new_error_reserved();
    case "taken": {
      const owner = PAGES.find((entry) => entry.id === target.pageId);
      return m.studio_new_error_taken({ name: owner ? name(owner) : target.pageId });
    }
  }
}

/**
 * The plan: the new page (its name, address and the page it copies) and the pages it changes. `state`: `open` takes
 * Agree, `agreed` says so, `old` (a later plan replaced it, or the request isn't planning) shows the plan alone.
 */
export function PlanCard({
  plan,
  state,
  agreeing,
  onAgree,
}: {
  plan: StudioPlan;
  state: "open" | "agreed" | "old";
  agreeing: boolean;
  onAgree: () => void;
}) {
  const like = plan.newPage ? PAGES.find((entry) => entry.id === plan.newPage?.like) : undefined;
  const problem = plan.newPage ? newPageProblem(plan.newPage, like) : null;
  const changed = plan.pages.flatMap((id) => {
    const entry = PAGES.find((one) => one.id === id);
    return entry ? [entry] : [];
  });

  return (
    <Card size="sm" aria-label={m.studio_plan_title()}>
      <CardHeader>
        <CardTitle>{m.studio_plan_title()}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 text-body-sm">
          {/*------ The New Page ------*/}
          {plan.newPage ? (
            <dl className="grid gap-1">
              <div className="flex gap-2">
                <dt className="text-muted-foreground">{m.studio_plan_new_page()}</dt>
                <dd>
                  {plan.newPage.name.fa}
                  <span className="text-muted-foreground"> ({plan.newPage.name.en})</span>
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-muted-foreground">{m.studio_plan_address()}</dt>
                <dd dir="ltr" className="font-mono text-caption">
                  {plan.newPage.path}
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-muted-foreground">{m.studio_plan_copy_of()}</dt>
                <dd>{like ? name(like) : plan.newPage.like}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-muted-foreground">{m.studio_plan_no_new_page()}</p>
          )}

          {/*------ Pages It Changes ------*/}
          {changed.length > 0 && (
            <div className="grid gap-1">
              <p className="text-muted-foreground">{m.studio_plan_changes()}</p>
              <ul className="list-inside list-disc">
                {changed.map((entry) => (
                  <li key={entry.id}>{name(entry)}</li>
                ))}
              </ul>
            </div>
          )}
          {state === "open" && problem && <p className="text-warning">{m.studio_plan_problem({ problem })}</p>}
        </div>
      </CardContent>

      {/*------ Agree ------*/}
      {state !== "old" && (
        <CardFooter>
          {state === "agreed" ? (
            <p className="flex items-center gap-1.5 text-body-sm text-success">
              <CheckIcon className="size-4" />
              {m.studio_plan_agreed()}
            </p>
          ) : (
            <Button size="sm" disabled={problem !== null || agreeing} onClick={onAgree}>
              {agreeing && <Spinner data-icon="inline-start" />}
              {m.studio_plan_agree()}
            </Button>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
