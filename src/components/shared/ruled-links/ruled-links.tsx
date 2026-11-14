import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react";
import type { ReactNode } from "react";

import { SiteLink } from "#/components/shared/site-link/site-link";

/*===== Ruled Links =====*/

export type RuledLink = {
  id: string;
  href: string;
  title: ReactNode;
  /** Takes the arrow's place while the page is edited: what changes where the link leads. */
  control?: ReactNode;
};

/**
 * Links as ruled rows, each with an arrow, or the outward one for another site: a section page's lists of where to go
 * next.
 */
export function RuledLinks({ links }: { links: RuledLink[] }) {
  return (
    <ul className="mt-5">
      {links.map((link) => {
        const external = link.href.startsWith("http");
        return (
          <li key={link.id} className="border-b">
            <SiteLink
              href={link.href}
              className="group/link flex items-center justify-between gap-4 rounded-sm px-2 py-4 text-h4 text-heading transition-colors duration-200 hover:bg-accent focus-visible:bg-accent motion-reduce:transition-none"
            >
              {link.title}
              {/* Another site gets the outward arrow; the forward arrow points left and flips in English. */}
              {link.control ??
                (external ? (
                  <ExternalLinkIcon aria-hidden className="size-4.5 shrink-0 text-brand-text" />
                ) : (
                  <ArrowLeftIcon aria-hidden className="size-4.5 shrink-0 text-brand-text ltr:-scale-x-100" />
                ))}
            </SiteLink>
          </li>
        );
      })}
    </ul>
  );
}
