import { ClockIcon, ExternalLinkIcon } from "lucide-react";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { usePageNames } from "#/lib/page-names";
import { formatDate } from "#/lib/locale";
import { DEPARTMENTS } from "#/lib/university/navigation";
import { m } from "#/paraglide/messages";
import { SLUG } from "../content";

/*===== Other Departments =====*/

/** The page's foot: the other departments, and when this page last changed (nothing before its first edit). */
export function OtherDepartments({ updatedAt }: { updatedAt: Date | null }) {
  const names = usePageNames();
  const others = DEPARTMENTS.filter((other) => other.id !== SLUG);

  return (
    <section aria-labelledby="department-others-title" className="border-t bg-background-alt">
      <div className="mx-auto max-w-site px-gutter py-14">
        <h2 id="department-others-title" className="text-kicker text-muted-foreground">
          {m.department_others()}
        </h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {others.map((other) => (
            <li key={other.id}>
              <SiteLink href={other.href} className={buttonVariants({ variant: "outline", size: "sm" })}>
                {names.name(other.page)}
                {/* Departments not served here yet still open their old site. */}
                {other.href.startsWith("http") && <ExternalLinkIcon aria-hidden className="size-3.5" />}
              </SiteLink>
            </li>
          ))}
        </ul>

        {updatedAt && (
          <p className="mt-12 flex flex-wrap items-center gap-x-2 gap-y-1 border-t pt-6 text-body-sm text-muted-foreground">
            <ClockIcon aria-hidden className="size-4" />
            {m.department_updated()}
            <time dateTime={updatedAt.toISOString()} className="font-semibold text-foreground">
              {formatDate(updatedAt, { dateStyle: "long" })}
            </time>
          </p>
        )}
      </div>
    </section>
  );
}
