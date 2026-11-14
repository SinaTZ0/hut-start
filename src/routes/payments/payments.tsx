import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import {
  BedDoubleIcon,
  BookOpenIcon,
  CoinsIcon,
  DumbbellIcon,
  FileSearchIcon,
  FlaskConicalIcon,
  KeyRoundIcon,
  LibraryBigIcon,
  LinkIcon,
  type LucideIcon,
  PartyPopperIcon,
  RecycleIcon,
  SparklesIcon,
} from "lucide-react";
import { useCallback } from "react";

import { Editable, EditableInPopup } from "#/components/shared/editable/editable";
import { EditablePage, editSearchParam, useEditing } from "#/components/shared/editable/edit-mode";
import { LinkHub } from "#/components/shared/link-hub/link-hub";
import { type PAYMENT_ICONS, schema } from "#/content/payments";
import { contentAt } from "#/lib/content/path";
import { pageContentQuery, usePageContent } from "#/lib/content/query";
import { pageText, usePageNames } from "#/lib/page-names";
import { page } from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { listSearchDefaults, listSearchSchema } from "#/lib/search-params";
import { PAGE_DRAWINGS } from "#/lib/university/drawings";
import { m } from "#/paraglide/messages";

/*===== Route =====*/
// The page's text and gateways are its stored document (`src/content/payments.ts`); its `<title>` and description are
// the registry's, so editing the heading here leaves search alone.

const EDIT_RELOADS = [pageContentQuery("payments").queryKey];

const at = contentAt({ page: "payments", schema });

export const Route = createFileRoute("/_site-layout/payments")({
  validateSearch: listSearchSchema.extend({ edit: editSearchParam }),
  search: { middlewares: [stripSearchParams(listSearchDefaults)] },
  loader: ({ context }) => context.queryClient.ensureQueryData(pageContentQuery("payments")),
  head: (args) => pageMeta({ args, ...pageText({ args, id: "payments" }) }),
  component: PaymentsPage,
});

/*===== Icons =====*/
const ICONS: Record<(typeof PAYMENT_ICONS)[number], LucideIcon> = {
  "bed-double": BedDoubleIcon,
  "library-big": LibraryBigIcon,
  "book-open": BookOpenIcon,
  dumbbell: DumbbellIcon,
  "flask-conical": FlaskConicalIcon,
  "file-search": FileSearchIcon,
  "party-popper": PartyPopperIcon,
  "key-round": KeyRoundIcon,
  sparkles: SparklesIcon,
  recycle: RecycleIcon,
  coins: CoinsIcon,
};

/*===== Page =====*/

/** The payment gateways, grouped by who pays, so a person picks the right payment ID before paying. */
function PaymentsPage() {
  const { content } = usePageContent<typeof schema>("payments");
  const editing = useEditing();
  const entry = page("payments");
  const names = usePageNames();
  const { q, group } = Route.useSearch();
  const navigate = Route.useNavigate();

  // Filters, not new pages: no history entry and no jump to the top.
  const changeGroup = useCallback(
    (next: string) =>
      void navigate({ search: (prev) => ({ ...prev, group: next }), replace: true, resetScroll: false }),
    [navigate],
  );
  const changeQuery = useCallback(
    (next: string) => void navigate({ search: (prev) => ({ ...prev, q: next }), replace: true, resetScroll: false }),
    [navigate],
  );

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <LinkHub
        id="payments"
        crumbs={[{ label: m.nav_systems(), href: "/services" }, { label: names.crumb(entry) }]}
        title={<Editable target={at("title")} value={content.title} />}
        lede={(content.lede || editing) && <Editable target={at("lede")} value={content.lede} />}
        drawing={PAGE_DRAWINGS.hub}
        searchLabel={m.payments_search_label()}
        searchPlaceholder={m.payments_search_placeholder()}
        groups={content.groups.map((paymentGroup) => {
          const groupAt = `groups[id=${paymentGroup.id}]` as const;
          return {
            id: paymentGroup.id,
            title: paymentGroup.title,
            summary: paymentGroup.summary,
            edit: editing
              ? {
                  title: <Editable target={at(`${groupAt}.title`)} value={paymentGroup.title} />,
                  summary: <Editable target={at(`${groupAt}.summary`)} value={paymentGroup.summary} />,
                }
              : undefined,
            items: paymentGroup.items.map((payment) => {
              const itemAt = `${groupAt}.items[id=${payment.id}]` as const;
              return {
                id: payment.id,
                href: payment.href,
                title: payment.title,
                description: payment.description,
                icon: ICONS[payment.icon],
                keywords: payment.keywords,
                edit: editing
                  ? {
                      title: <Editable target={at(`${itemAt}.title`)} value={payment.title} />,
                      description: <Editable target={at(`${itemAt}.description`)} value={payment.description} />,
                      link: <EditableInPopup target={at(`${itemAt}.href`)} value={payment.href} icon={LinkIcon} />,
                    }
                  : undefined,
              };
            }),
          };
        })}
        group={group}
        query={q}
        onGroupChange={changeGroup}
        onQueryChange={changeQuery}
      />
    </EditablePage>
  );
}
