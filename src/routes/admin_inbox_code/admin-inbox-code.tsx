import { ORPCError } from "@orpc/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import { buttonVariants } from "#/components/primitive/button/button.styles";
import { ArticleBlocks } from "#/components/shared/article/article-body";
import { InboxStateBadge } from "#/components/shared/inbox-state/inbox-state";
import { formatDate } from "#/lib/locale";
import { pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import type { InboxMessage } from "#/orpc/inbox/contract";
import { m } from "#/paraglide/messages";
import { AnswerEditor } from "#/routes/admin_inbox_code/components/answer-editor";
import { MessageFields } from "#/routes/admin_inbox_code/components/message-fields";

/*===== Queries =====*/
const messageQuery = (code: string) => orpc.inbox.get.queryOptions({ input: { code } });

/*===== Route =====*/
export const Route = createFileRoute("/_admin-layout/admin/inbox/$code")({
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.ensureQueryData(messageQuery(params.code));
    } catch (error) {
      if (error instanceof ORPCError && ["NOT_FOUND", "BAD_REQUEST", "INVALID_INPUT"].includes(error.code))
        throw notFound();
      throw error;
    }
  },
  head: (args) => pageMeta({ args, title: m.inbox_message_title(), index: false }),
  component: MessagePage,
  notFoundComponent: () => <p className="p-8 text-center text-h4">{m.inbox_message_gone()}</p>,
});

/*===== Page =====*/

/** One message whole, and its answer: the editor while it's open, what the visitor reads once it's answered. */
function MessagePage() {
  const { code } = Route.useParams();
  const { data: message } = useSuspenseQuery(messageQuery(code));

  return (
    <div className="mx-auto grid max-w-4xl gap-8 px-gutter py-8">
      <Link
        to="/admin/inbox"
        search={{ kind: message.kind }}
        className={buttonVariants({ variant: "ghost", size: "sm", className: "w-fit" })}
      >
        <ArrowRightIcon data-icon="inline-start" className="ltr:rotate-180" />
        {m.inbox_back()}
      </Link>

      <div className="grid gap-2">
        <p className="text-kicker font-bold text-muted-foreground">
          {message.kind === "feedback" ? m.inbox_kind_feedback() : m.inbox_kind_consultation()}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 dir="ltr" className="text-h3 text-heading tabular-nums">
            {message.code}
          </h1>
          <InboxStateBadge state={message.state} />
        </div>
        <p className="text-body-sm text-muted-foreground">
          {m.inbox_sent_on({ date: formatDate(message.createdAt, { dateStyle: "long", timeStyle: "short" }) })}
        </p>
      </div>

      <MessageFields message={message} />

      {message.state === "open" ? <AnswerEditor message={message} /> : <Handled message={message} />}
    </div>
  );
}

/** What was done, and when: the answer as `/track` shows it, or that it was closed without one. */
function Handled({ message }: { message: InboxMessage }) {
  const when = message.handledAt ? formatDate(message.handledAt, { dateStyle: "long", timeStyle: "short" }) : "";
  return (
    <section aria-labelledby="inbox-handled" className="grid gap-3">
      <h2 id="inbox-handled" className="text-h4 text-heading">
        {message.answer ? m.inbox_answered_title() : m.inbox_closed_title()}
      </h2>
      <p className="text-body-sm text-muted-foreground">
        {message.answer ? m.inbox_answered_on({ date: when }) : m.inbox_closed_on({ date: when })}
      </p>
      {message.answer && (
        <div className="rounded-lg border bg-card p-5">
          <ArticleBlocks blocks={message.answer.content} language="fa" />
        </div>
      )}
    </section>
  );
}
