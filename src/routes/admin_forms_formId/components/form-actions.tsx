import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { CalendarClockIcon, ChartColumnIcon, ExternalLinkIcon, LockIcon, SendIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/primitive/dialog/dialog";
import { FieldLegend, FieldSet } from "#/components/primitive/field/field";
import { Label } from "#/components/primitive/label/label";
import { RadioGroup, RadioGroupItem } from "#/components/primitive/radio-group/radio-group";
import { ConfirmAction } from "#/components/shared/confirm-action/confirm-action";
import { FormAlert } from "#/components/shared/form-alert/form-alert";
import { describeApiFailure } from "#/lib/api-error";
import { orpc } from "#/orpc/client";
import type { FormDetail } from "#/orpc/form/contract";
import { m } from "#/paraglide/messages";
import { type CloseChoice, closeDate, ClosePicker, endOfDayAfter, WhenPicker, whenText } from "./schedule";

/*===== Failures =====*/

/** One line for a refused publish or date change: the API's words on the dates, or on the form. */
function failureText(error: unknown): string | undefined {
  if (!error) return undefined;
  const failure = describeApiFailure({ error, fallback: m.form_builder_action_failed() });
  const fields = Object.entries(failure.fields);
  const dates = fields.find(([path]) => path === "opensAt" || path === "closesAt")?.[1];
  // Content problems are shown beside their fields already; this only says to look there.
  return dates ?? failure.message ?? (fields.length > 0 ? m.form_builder_publish_problems() : undefined);
}

/*===== Publish =====*/

/**
 * Puts the saved working copy on the site with its dates. While the form isn't ready, pressing it shows what's missing. Waits for the last save first, so what's published is what's on
 * the page. Asks for the open and close dates each time; a published form's own are offered.
 */
export function PublishButton({
  form,
  problemCount,
  onBlocked,
  beforePublish,
  onPublished,
}: {
  form: FormDetail;
  problemCount: number;
  /** Pressed while the form isn't ready: the builder shows what it still needs instead of the dialog. */
  onBlocked: () => void;
  /** Saves what's unsaved; the version to publish, or null when the save didn't go through. */
  beforePublish: () => Promise<number | null>;
  onPublished: (form: FormDetail) => void;
}) {
  const [open, setOpen] = useState(false);
  const publish = useMutation(orpc.form.publish.mutationOptions({ onSuccess: onPublished }));
  const published = form.state !== "draft";
  const label = published ? m.form_builder_publish_changes() : m.form_builder_publish();
  const disabled = published && !form.hasChanges;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next && problemCount > 0) return onBlocked();
        setOpen(next);
        publish.reset();
      }}
    >
      <DialogTrigger render={<Button variant="edit" disabled={disabled} />}>
        <SendIcon data-icon="inline-start" className="rtl:-scale-x-100" />
        {label}
      </DialogTrigger>
      <DialogContent>
        {/* Its own component, so it starts over each time the dialog opens. */}
        <PublishForm
          form={form}
          pending={publish.isPending}
          error={failureText(publish.error)}
          onPublish={async ({ opensAt, closesAt }) => {
            const version = await beforePublish();
            if (version === null) return;
            const done = await publish.mutateAsync({ id: form.id, version, opensAt, closesAt }).catch(() => null);
            if (done) setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function PublishForm({
  form,
  pending,
  error,
  onPublish,
}: {
  form: FormDetail;
  pending: boolean;
  error: string | undefined;
  onPublish: (dates: { opensAt: Date; closesAt: Date }) => void;
}) {
  const [now] = useState(() => new Date());
  const waiting = form.opensAt !== null && form.opensAt > now;
  const [opens, setOpens] = useState<"now" | "later">(waiting ? "later" : "now");
  const [later, setLater] = useState(() => form.opensAt ?? endOfDayAfter({ from: now, days: 1 }));
  const keepsClose = form.closesAt !== null && form.closesAt > now;
  const [choice, setChoice] = useState<CloseChoice>(keepsClose ? "custom" : "2w");
  const [custom, setCustom] = useState(() => (keepsClose && form.closesAt ? form.closesAt : now));
  const opensAt = opens === "now" ? now : later;

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        // "Now" is when the button is pressed, not when the dialog opened.
        const at = opens === "now" ? new Date() : later;
        onPublish({ opensAt: at, closesAt: closeDate({ from: at, choice, custom }) });
      }}
    >
      <DialogHeader>
        <DialogTitle>
          {form.state === "draft" ? m.form_builder_publish() : m.form_builder_publish_changes()}
        </DialogTitle>
        <DialogDescription>
          {form.state === "draft" ? m.form_builder_publish_description() : m.form_builder_publish_changes_description()}
        </DialogDescription>
      </DialogHeader>

      {/*------ Opens ------*/}
      <FieldSet>
        <FieldLegend variant="label">{m.form_builder_opens()}</FieldLegend>
        <RadioGroup value={opens} onValueChange={(next) => setOpens(next as "now" | "later")} layout="row">
          {(["now", "later"] as const).map((value) => (
            <div key={value} className="flex items-center gap-2">
              <RadioGroupItem value={value} id={`opens-${value}`} />
              <Label htmlFor={`opens-${value}`}>
                {value === "now" ? m.form_builder_opens_now() : m.form_builder_opens_later()}
              </Label>
            </div>
          ))}
        </RadioGroup>
        {opens === "later" && <WhenPicker value={later} onChange={setLater} />}
      </FieldSet>

      {/*------ Closes ------*/}
      <FieldSet>
        <FieldLegend variant="label">{m.form_builder_closes()}</FieldLegend>
        <ClosePicker from={opensAt} choice={choice} custom={custom} onChoice={setChoice} onCustom={setCustom} />
      </FieldSet>

      <FormAlert message={error} />

      <DialogFooter>
        <Button type="submit" variant="edit" disabled={pending}>
          {form.state === "draft" ? m.form_builder_publish() : m.form_builder_publish_changes()}
        </Button>
        <DialogClose render={<Button type="button" variant="edit-quiet" />}>{m.article_action_cancel()}</DialogClose>
      </DialogFooter>
    </form>
  );
}

/*===== Dates =====*/

/**
 * A published form's close date: moved, which reopens a closed form (rule 4), or closed now. Works whatever the working
 * copy holds, since it changes only the dates.
 */
export function DatesButton({ form, onChanged }: { form: FormDetail; onChanged: (form: FormDetail) => void }) {
  const [open, setOpen] = useState(false);
  const move = useMutation(orpc.form.moveCloseDate.mutationOptions({ onSuccess: onChanged }));
  const close = useMutation(orpc.form.close.mutationOptions({ onSuccess: onChanged }));
  const closed = form.state === "closed";

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          move.reset();
        }}
      >
        <DialogTrigger render={<Button variant="edit-quiet" />}>
          <CalendarClockIcon data-icon="inline-start" />
          {closed ? m.form_builder_reopen() : m.form_builder_move_close()}
        </DialogTrigger>
        <DialogContent>
          <MoveCloseForm
            form={form}
            pending={move.isPending}
            error={failureText(move.error)}
            onMove={(closesAt) => move.mutate({ id: form.id, closesAt }, { onSuccess: () => setOpen(false) })}
          />
        </DialogContent>
      </Dialog>

      {!closed && (
        <ConfirmAction
          label={m.form_builder_close_now()}
          question={m.form_builder_close_now_question()}
          detail={m.form_builder_close_now_detail()}
          variant="ghost"
          icon={<LockIcon data-icon="inline-start" />}
          disabled={close.isPending}
          onConfirm={() => close.mutate({ id: form.id })}
        />
      )}
      <FormAlert message={failureText(close.error)} />
    </>
  );
}

function MoveCloseForm({
  form,
  pending,
  error,
  onMove,
}: {
  form: FormDetail;
  pending: boolean;
  error: string | undefined;
  onMove: (closesAt: Date) => void;
}) {
  const [now] = useState(() => new Date());
  const [choice, setChoice] = useState<CloseChoice>("2w");
  const [custom, setCustom] = useState(() => (form.closesAt && form.closesAt > now ? form.closesAt : now));
  // A waiting form's presets count from its opening; an open or closed one's from today.
  const from = form.opensAt && form.opensAt > now ? form.opensAt : now;

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        onMove(closeDate({ from, choice, custom }));
      }}
    >
      <DialogHeader>
        <DialogTitle>{form.state === "closed" ? m.form_builder_reopen() : m.form_builder_move_close()}</DialogTitle>
        <DialogDescription>
          {form.closesAt &&
            (form.state === "closed"
              ? m.form_builder_closed_on({ when: whenText(form.closesAt) })
              : m.form_builder_closes_on({ when: whenText(form.closesAt) }))}
        </DialogDescription>
      </DialogHeader>
      <ClosePicker from={from} choice={choice} custom={custom} onChoice={setChoice} onCustom={setCustom} />
      <FormAlert message={error} />
      <DialogFooter>
        <Button type="submit" variant="edit" disabled={pending}>
          {form.state === "closed" ? m.form_builder_reopen() : m.form_builder_move_close_confirm()}
        </Button>
        <DialogClose render={<Button type="button" variant="edit-quiet" />}>{m.article_action_cancel()}</DialogClose>
      </DialogFooter>
    </form>
  );
}

/*===== Delete =====*/

/** Deletes the form and goes back to the list. A published one keeps its answers and its address (rule 5). */
export function DeleteButton({ form }: { form: FormDetail }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const remove = useMutation(
    orpc.form.delete.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.form.list.key() });
        await navigate({ to: "/admin/forms" });
      },
    }),
  );
  const published = form.state !== "draft";

  return (
    <ConfirmAction
      label={m.form_builder_delete()}
      question={m.form_builder_delete_question()}
      detail={published ? m.form_builder_delete_published_detail() : m.form_builder_delete_draft_detail()}
      variant="ghost"
      icon={<Trash2Icon data-icon="inline-start" />}
      disabled={remove.isPending}
      onConfirm={() => remove.mutate({ id: form.id })}
    />
  );
}

/*===== Results =====*/

/** The form's answers: counts, charts and the CSV. */
export function ResultsButton({ formId }: { formId: string }) {
  return (
    <Link to="/admin/forms/$formId/results" params={{ formId }} className={buttonVariants({ variant: "edit-quiet" })}>
      <ChartColumnIcon data-icon="inline-start" />
      {m.form_results_title()}
    </Link>
  );
}

/*===== View =====*/

/** The form's page, in a new tab. */
export function ViewButton({ slug }: { slug: string }) {
  return (
    <Link to="/form/$slug" params={{ slug }} target="_blank" className={buttonVariants({ variant: "edit-quiet" })}>
      <ExternalLinkIcon data-icon="inline-start" />
      {m.form_builder_view()}
    </Link>
  );
}
