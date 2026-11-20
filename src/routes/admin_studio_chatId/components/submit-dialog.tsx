import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLinkIcon, UploadIcon } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "#/components/primitive/button/button";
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
import { Label } from "#/components/primitive/label/label";
import { RadioGroup, RadioGroupItem } from "#/components/primitive/radio-group/radio-group";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { toast } from "#/components/primitive/toast/toast";
import { FormAlert } from "#/components/shared/form-alert/form-alert";
import { describeApiFailure } from "#/lib/api-error";
import { formatDate } from "#/lib/locale";
import { orpc } from "#/orpc/client";
import type { StudioRequest, SubmitChoice, SubmitReview } from "#/orpc/studio/contract";
import { m } from "#/paraglide/messages";
import { localizeHref } from "#/paraglide/runtime";

/*===== Submit Dialog =====*/

type ReviewedPage = Extract<SubmitReview, { kind: "ready" }>["pages"][number];

/**
 * Submit (cms-plan.md → How a Submitted Change Goes Live): opening it asks the server what the request would do. For
 * content only, it lists the pages, asks whose version stays for each page edited on the site meanwhile, and writes
 * them. For code, it says where the code would go and which pages wait for it, and sends it (minutes). For a request
 * whose code was sent (`pagesWaiting`), it writes the waiting pages as a content submit does.
 */
export function SubmitDialog({ request, disabled }: { request: StudioRequest; disabled: boolean }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [choices, setChoices] = useState<Record<string, SubmitChoice>>({});
  const title = request.title || m.studio_untitled();
  const waiting = request.pagesWaiting;

  // Asked again on every opening: what the site and the box hold changes while the dialog is closed.
  const review = useQuery({
    ...orpc.studio.review.queryOptions({ input: { id: request.id } }),
    enabled: open,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const submit = useMutation(
    orpc.studio.submit.mutationOptions({
      onSuccess: (result) => {
        switch (result.kind) {
          case "success":
            setOpen(false);
            toast.add({ title: m.studio_submit_done(), type: "success" });
            break;
          case "sent":
            setOpen(false);
            toast.add({
              title: result.route === "pr" ? m.studio_submit_sent_pr() : m.studio_submit_sent_commit(),
              type: "success",
            });
            break;
          case "conflict":
            toast.add({ title: m.studio_submit_conflict(), type: "warning" });
            void review.refetch();
            break;
          case "invalid":
            toast.add({ title: m.studio_submit_invalid(result), type: "error" });
            break;
          case "not-live":
            toast.add({ title: m.studio_submit_not_live(result), type: "error" });
            break;
        }
      },
      onError: (error) => {
        const { message } = describeApiFailure({ error, fallback: m.studio_action_failed() });
        toast.add({ title: message ?? m.studio_action_failed(), type: "error" });
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: orpc.studio.requests.key() }),
    }),
  );

  const pages = review.data?.kind === "ready" ? review.data.pages : [];
  const unchosen = pages.some((page) => page.changedOnSite && !choices[page.pageId]);
  const failure = review.error
    ? (describeApiFailure({ error: review.error, fallback: m.studio_action_failed() }).message ??
      m.studio_action_failed())
    : undefined;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setChoices({});
      }}
    >
      <DialogTrigger render={<Button variant="edit" size="xs" disabled={disabled} />}>
        <UploadIcon data-icon="inline-start" />
        {waiting ? m.studio_submit_write() : m.studio_submit()}
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {waiting ? m.studio_submit_waiting_title({ title }) : m.studio_submit_title({ title })}
          </DialogTitle>
          {review.data?.kind === "ready" && pages.length > 0 && (
            <DialogDescription>
              {waiting ? m.studio_submit_waiting_detail() : m.studio_submit_detail()}
            </DialogDescription>
          )}
        </DialogHeader>

        {/*------ What It Would Write ------*/}
        {review.isFetching && !review.data ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Spinner />
            {m.studio_submit_checking()}
          </p>
        ) : failure ? (
          <FormAlert message={failure} />
        ) : submit.isPending && review.data?.kind === "code" ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Spinner />
            {m.studio_submit_sending()}
          </p>
        ) : review.data?.kind === "code" ? (
          <div className="grid gap-3">
            <p>{m.studio_submit_code()}</p>
            <p className="text-body-sm text-muted-foreground">
              {review.data.pr ? m.studio_submit_route_pr() : m.studio_submit_route_commit()}
            </p>
            {review.data.sharedCode && <p className="text-body-sm text-warning">{m.studio_submit_shared_code()}</p>}
            {review.data.otherRoutes.length > 0 && (
              <div className="grid gap-1 text-body-sm text-warning">
                <p>{m.studio_submit_other_routes()}</p>
                <ul className="grid gap-0.5 font-mono text-caption" dir="ltr">
                  {review.data.otherRoutes.map((path) => (
                    <li key={path}>{path}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="grid gap-1.5">
              <p className="text-caption font-medium text-muted-foreground">{m.studio_submit_code_files()}</p>
              <ul className="grid max-h-48 gap-1 overflow-y-auto rounded-md border p-3 text-caption" dir="ltr">
                {review.data.files.map((file) => (
                  <li key={file} className="truncate font-mono">
                    {file}
                  </li>
                ))}
              </ul>
            </div>
            {review.data.pages.length > 0 && (
              <div className="grid gap-1.5">
                <p className="text-caption font-medium text-muted-foreground">{m.studio_submit_waiting_pages()}</p>
                <ul className="grid gap-2">
                  {review.data.pages.map((page) => (
                    <SubmitPageRow key={page.pageId} page={page} ask={false} />
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : pages.length === 0 ? (
          review.data && <p>{m.studio_submit_nothing()}</p>
        ) : (
          <div className="grid gap-2">
            <p className="text-caption font-medium text-muted-foreground">{m.studio_submit_pages()}</p>
            <ul className="grid gap-2">
              {pages.map((page) => (
                <SubmitPageRow
                  key={page.pageId}
                  page={page}
                  ask
                  choice={choices[page.pageId]}
                  onChoose={(choice) => setChoices((current) => ({ ...current, [page.pageId]: choice }))}
                />
              ))}
            </ul>
            {unchosen && <p className="text-caption text-muted-foreground">{m.studio_submit_choose()}</p>}
          </div>
        )}

        <DialogFooter>
          {review.data?.kind === "code" && (
            <Button
              variant="edit"
              disabled={submit.isPending || review.isFetching}
              onClick={() => submit.mutate({ id: request.id, choices: {} })}
            >
              {submit.isPending && <Spinner />}
              {m.studio_submit_send()}
            </Button>
          )}
          {pages.length > 0 && (
            <Button
              variant="edit"
              disabled={unchosen || submit.isPending || review.isFetching}
              onClick={() => submit.mutate({ id: request.id, choices })}
            >
              {submit.isPending && <Spinner />}
              {waiting ? m.studio_submit_write() : m.studio_submit()}
            </Button>
          )}
          <DialogClose render={<Button variant="edit-quiet" />}>{m.article_action_cancel()}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/*------ One Page ------*/

/**
 * A page the submit writes, with a link to it on the site and, when the site changed it too and the page is written
 * now (`ask`), whose version stays.
 */
function SubmitPageRow({
  page,
  ask,
  choice,
  onChoose,
}: {
  page: ReviewedPage;
  ask: boolean;
  choice?: SubmitChoice;
  onChoose?: (choice: SubmitChoice) => void;
}) {
  const id = useId();
  return (
    <li className="grid gap-2 rounded-md border p-3">
      <a
        href={localizeHref(page.path)}
        target="_blank"
        rel="noreferrer"
        aria-label={m.studio_submit_open_page({ name: page.name })}
        className="flex items-center gap-1.5 font-medium text-brand-text hover:underline"
      >
        {page.name}
        <ExternalLinkIcon aria-hidden className="size-3.5" />
      </a>
      {ask && onChoose && page.changedOnSite && (
        <>
          <p className="text-body-sm text-warning">
            {m.studio_submit_changed_on_site({
              date: page.siteUpdatedAt
                ? formatDate(page.siteUpdatedAt, { dateStyle: "medium", timeStyle: "short" })
                : "",
            })}
          </p>
          <RadioGroup
            value={choice ?? null}
            onValueChange={(next) => onChoose(next as SubmitChoice)}
            layout="row"
            aria-label={page.name}
          >
            {(["request", "site"] as const).map((option) => (
              <div key={option} className="flex items-center gap-2">
                <RadioGroupItem value={option} id={`${id}-${option}`} />
                <Label htmlFor={`${id}-${option}`}>
                  {option === "request" ? m.studio_submit_keep_request() : m.studio_submit_keep_site()}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </>
      )}
    </li>
  );
}
