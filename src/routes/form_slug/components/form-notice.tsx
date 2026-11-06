import { ArrowLeftIcon, CalendarClockIcon, LockIcon } from "lucide-react";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { formatIranClock, formatIranDate } from "#/lib/iran-time";
import { m } from "#/paraglide/messages";

/*===== Form Notice =====*/

/**
 * What the page shows in place of the questions before the form opens or once it has closed: when, and nothing else
 * (the plan's Form Page, 2). A deleted form reads as closed.
 */
export function FormNotice({ waiting, opensAt, closesAt }: { waiting: boolean; opensAt: Date; closesAt: Date }) {
  const at = waiting ? opensAt : closesAt;
  const when = { date: formatIranDate(at), time: formatIranClock(at) };
  const Icon = waiting ? CalendarClockIcon : LockIcon;

  return (
    <div className="flex flex-col items-start">
      <span className="grid size-12 place-items-center rounded-full bg-accent text-brand-text">
        <Icon aria-hidden className="size-6" />
      </span>
      <h2 className="mt-6 text-h2 text-heading">
        {waiting ? m.form_page_waiting_title() : m.form_page_closed_title()}
      </h2>
      <p className="mt-3 max-w-xl text-body text-muted-foreground">
        {waiting ? m.form_page_waiting_description(when) : m.form_page_closed_description(when)}
      </p>
      <SiteLink href="/" className={buttonVariants({ variant: "outline", size: "lg", className: "mt-10" })}>
        {m.form_receipt_home()}
        <ArrowLeftIcon data-icon="inline-end" className="ltr:-scale-x-100" />
      </SiteLink>
    </div>
  );
}
