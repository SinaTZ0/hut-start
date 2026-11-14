import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRightIcon, ExternalLinkIcon } from "lucide-react";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import { pageMetaQuery } from "#/lib/page-names";
import { NO_OVERRIDES, PAGES, pageName } from "#/lib/pages";
import { pageMeta } from "#/lib/seo";
import { m } from "#/paraglide/messages";
import { localizeHref } from "#/paraglide/runtime";
import { PageMetaForm } from "./components/page-meta-form";

/*===== Route =====*/

function registryPage(pageId: string) {
  return PAGES.find((entry) => entry.id === pageId);
}

export const Route = createFileRoute("/_admin-layout/admin/pages/$pageId")({
  loader: async ({ context, params }) => {
    if (!registryPage(params.pageId)) throw notFound();
    await context.queryClient.ensureQueryData(pageMetaQuery());
  },
  head: (args) => {
    const entry = registryPage(args.params.pageId);
    const name = entry ? pageName({ entry, overrides: NO_OVERRIDES }) : m.page_meta_admin_title();
    return pageMeta({ args, title: m.page_meta_form_title({ name }), index: false });
  },
  component: PageMetaPage,
  notFoundComponent: NoSuchPage,
});

/*===== Page =====*/

/** One page's metadata: its form beside the previews, with the way back to the list and to the page itself. */
function PageMetaPage() {
  const { pageId } = Route.useParams();
  const { data } = useSuspenseQuery(pageMetaQuery());
  const entry = registryPage(pageId);
  if (!entry) throw notFound();
  const own = data.find((one) => one.pageId === pageId);
  const name = pageName({ entry, overrides: new Map(own ? [[own.pageId, own]] : []) });

  return (
    <div className="mx-auto grid max-w-site gap-8 px-gutter py-8">
      <div className="grid gap-3">
        <Link
          to="/admin/pages"
          className="flex w-fit items-center gap-1.5 text-body-sm text-muted-foreground hover:underline"
        >
          <ArrowRightIcon aria-hidden className="size-4 ltr:-scale-x-100" />
          {m.page_meta_back()}
        </Link>
        <div className="flex items-start justify-between gap-6">
          <div className="grid max-w-160 gap-1.5">
            <h1 className="text-h2 text-heading">{name}</h1>
            <p className="text-muted-foreground">{m.page_meta_form_lede()}</p>
          </div>
          <a
            href={localizeHref(entry.path)}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {m.page_meta_open_page()}
            <ExternalLinkIcon data-icon="inline-end" />
          </a>
        </div>
      </div>

      {/* Remounted once a save is stored, so the form starts again from what the site now shows. */}
      <PageMetaForm key={own?.updatedAt.getTime() ?? 0} entry={entry} own={own} />
    </div>
  );
}

function NoSuchPage() {
  return (
    <div className="grid min-h-svh place-content-center justify-items-center gap-4 p-8 text-center">
      <h1 className="text-h3 text-heading">{m.root_not_found_title()}</h1>
      <Link to="/admin/pages" className={buttonVariants({ variant: "edit" })}>
        {m.page_meta_admin_title()}
      </Link>
    </div>
  );
}
