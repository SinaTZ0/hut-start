import { ORPCError } from "@orpc/client";
import { useMutation } from "@tanstack/react-query";
import { SearchIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { ArticleBlocks } from "#/components/shared/article/article-body";
import { FormAlert } from "#/components/shared/form-alert/form-alert";
import { describeApiFailure } from "#/lib/api-error";
import { formatDate } from "#/lib/locale";
import { normalizeTrackingCode, TRACKING_CODE_PATTERN } from "#/lib/tracking-code";
import { orpc } from "#/orpc/client";
import type { InboxState } from "#/orpc/inbox/constants";
import type { TrackedMessage } from "#/orpc/inbox/contract";
import { m } from "#/paraglide/messages";

/*===== Track Lookup =====*/

const STATE_TEXT: Record<InboxState, () => string> = {
  open: m.track_state_open,
  answered: m.track_state_answered,
  closed: m.track_state_closed,
};

/**
 * The code field and, once it's found, the message's state and the answer. A code that isn't well formed is refused
 * here, before it costs a try of the lookup's limit.
 */
export function TrackLookup() {
  const [code, setCode] = useState("");
  const [malformed, setMalformed] = useState(false);
  const lookup = useMutation(orpc.inbox.track.mutationOptions());

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = normalizeTrackingCode(code);
    if (!TRACKING_CODE_PATTERN.test(normalized)) {
      setMalformed(true);
      lookup.reset();
      return;
    }
    lookup.mutate({ code: normalized });
  };

  const notFound = lookup.error instanceof ORPCError && lookup.error.code === "NOT_FOUND";
  const failure =
    lookup.error && !notFound ? describeApiFailure({ error: lookup.error, fallback: m.track_failed() }) : undefined;
  const fieldError = malformed ? m.track_error_malformed() : notFound ? m.track_error_not_found() : undefined;

  return (
    <div className="grid gap-8">
      <form onSubmit={submit} noValidate className="grid gap-5">
        <Field data-invalid={!!fieldError || undefined}>
          <FieldLabel htmlFor="track-code">{m.track_code_label()}</FieldLabel>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              id="track-code"
              dir="ltr"
              placeholder="HUT-C05XXXXXXXX"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={!!fieldError}
              aria-describedby="track-code-hint"
              className="sm:flex-1"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setMalformed(false);
              }}
            />
            <Button type="submit" variant="highlight" size="lg" disabled={lookup.isPending}>
              {lookup.isPending ? <Spinner data-icon="inline-start" /> : <SearchIcon data-icon="inline-start" />}
              {m.track_submit()}
            </Button>
          </div>
          <FieldDescription id="track-code-hint">{m.track_code_hint()}</FieldDescription>
          <FieldError>{fieldError}</FieldError>
        </Field>
        <FormAlert message={failure?.message ?? undefined} />
      </form>

      {lookup.data && <TrackResult message={lookup.data} />}
    </div>
  );
}

/*===== Result =====*/

function TrackResult({ message }: { message: TrackedMessage }) {
  const sent = formatDate(message.createdAt, { dateStyle: "long", timeStyle: "short" });
  const handled = message.handledAt ? formatDate(message.handledAt, { dateStyle: "long" }) : undefined;

  return (
    <section aria-labelledby="track-result" aria-live="polite" className="grid gap-5 border-t pt-8">
      <div className="grid gap-1">
        <p className="text-kicker font-bold text-muted-foreground">
          {message.kind === "feedback" ? m.track_kind_feedback() : m.track_kind_consultation()}
        </p>
        <h2 id="track-result" className="text-h3 text-heading">
          {STATE_TEXT[message.state]()}
        </h2>
        <p className="text-body-sm text-muted-foreground">
          {m.track_sent_on({ date: sent })}
          {handled &&
            ` · ${message.answer ? m.track_answered_on({ date: handled }) : m.track_closed_on({ date: handled })}`}
        </p>
      </div>
      {message.answer && (
        <div className="rounded-lg border bg-background-alt p-5 sm:p-6">
          <ArticleBlocks blocks={message.answer.content} language="fa" />
        </div>
      )}
    </section>
  );
}
