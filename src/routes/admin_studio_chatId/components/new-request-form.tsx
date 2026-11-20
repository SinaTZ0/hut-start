import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDownIcon, CopyIcon, PencilIcon, SearchIcon, SparklesIcon } from "lucide-react";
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
} from "#/components/primitive/dialog/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { toast } from "#/components/primitive/toast/toast";
import { FormAlert } from "#/components/shared/form-alert/form-alert";
import { describeApiFailure } from "#/lib/api-error";
import { formatNumber } from "#/lib/locale";
import { copyTarget, NEW_PAGE_LIMITS, NEW_PAGE_PATH_PATTERN } from "#/lib/new-page/target";
import { NO_OVERRIDES, PAGES, pageName } from "#/lib/pages";
import { cn } from "#/lib/utils";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

import { filterGroups, type GroupPage, siteGroups } from "../page-groups";

/*===== New Request Form =====*/

/** Groups open before the admin opens any: Home's. */
const OPEN_FIRST = ["general"];

/**
 * What a new request is for, asked before the chat (docs/future-plan/cms/studio-rework.md → 4): the site's pages in the
 * page picker's folding groups and search, each with Change and Copy, and Something else under them. The form knows
 * pages, not kinds: what a copy of a given page needs beyond the copy is the agent's instructions' job. Its box is made
 * meanwhile, so the chat is ready when the choice is.
 */
export function NewRequestForm({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [opened, setOpened] = useState<string[]>(OPEN_FIRST);
  const [copying, setCopying] = useState<GroupPage | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: orpc.studio.requests.key() });
  // Change and Something else are chosen with one click; their failure is a toast. Copy's is said in its dialog.
  const choose = useMutation(
    orpc.studio.choose.mutationOptions({
      onSuccess: refresh,
      onError: (error) => {
        const { message } = describeApiFailure({ error, fallback: m.studio_new_failed() });
        toast.add({ title: message ?? m.studio_new_failed(), type: "error" });
      },
    }),
  );

  const groups = siteGroups();
  const needle = query.trim().toLowerCase();
  const shown = filterGroups({ groups, needle });

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto grid w-full max-w-3xl gap-6 px-6 py-10">
        <header className="grid gap-2">
          <h2 className="text-h3 font-bold text-heading">{m.studio_new_heading()}</h2>
          <p className="text-muted-foreground">{m.studio_new_lead()}</p>
        </header>

        {/*===== Pages =====*/}
        <section aria-label={m.studio_new_pages()} className="overflow-hidden rounded-lg border bg-card">
          {/*------ Search ------*/}
          <div className="flex items-center gap-2 border-b px-3 py-2">
            <SearchIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <Input
              variant="compact"
              aria-label={m.studio_picker_search()}
              placeholder={m.studio_picker_search()}
              value={query}
              className="flex-1"
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          {/*------ Groups ------*/}
          {shown.length === 0 && (
            <p className="px-4 py-6 text-center text-body-sm text-muted-foreground">{m.studio_picker_none()}</p>
          )}
          {shown.map((group) => {
            const expanded = needle !== "" || opened.includes(group.id);
            return (
              <div key={group.id} className="border-t first:border-t-0">
                <button
                  type="button"
                  aria-expanded={expanded}
                  className="flex h-11 w-full items-center gap-2 px-3 text-start text-body-sm font-bold text-heading outline-none hover:bg-accent focus-visible:bg-accent"
                  onClick={() =>
                    setOpened((ids) =>
                      ids.includes(group.id) ? ids.filter((one) => one !== group.id) : [...ids, group.id],
                    )
                  }
                >
                  <ChevronDownIcon
                    aria-hidden
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
                      !expanded && "-rotate-90 rtl:rotate-90",
                    )}
                  />
                  <span className="min-w-0 flex-1 truncate">{group.label}</span>
                  <span className="shrink-0 rounded-full bg-muted px-2 text-caption font-normal text-muted-foreground tabular-nums">
                    {formatNumber(group.pages.length)}
                  </span>
                </button>
                {expanded && (
                  <ul className="pb-1.5">
                    {group.pages.map((entry) => (
                      <li key={entry.path}>
                        <PageChoice
                          page={entry}
                          disabled={choose.isPending}
                          onChange={() => entry.id && choose.mutate({ id, kind: "change", pageId: entry.id })}
                          onCopy={() => setCopying(entry)}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>

        {/*===== Something Else =====*/}
        <button
          type="button"
          disabled={choose.isPending}
          className="flex items-start gap-3 rounded-lg border bg-card p-4 text-start outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-45"
          onClick={() => choose.mutate({ id, kind: "free" })}
        >
          <SparklesIcon aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-text" />
          <span className="grid gap-1">
            <span className="font-bold text-heading">{m.studio_new_other()}</span>
            <span className="text-body-sm text-muted-foreground">{m.studio_new_other_detail()}</span>
          </span>
        </button>
      </div>

      <CopyDialog id={id} from={copying} onClose={() => setCopying(null)} onChosen={refresh} />
    </div>
  );
}

/*===== Page Choice =====*/

/**
 * A page in the list: its name at the row's start, its path, then Copy where the page is one that's copied, and Change.
 * Change comes last so it lines up down the list.
 */
function PageChoice({
  page,
  disabled,
  onChange,
  onCopy,
}: {
  page: GroupPage;
  disabled: boolean;
  onChange: () => void;
  onCopy: () => void;
}) {
  return (
    <div className="flex h-11 items-center gap-3 ps-9 pe-2 hover:bg-accent/60">
      <span className="min-w-0 flex-1 truncate text-body-sm">{page.name}</span>
      <span dir="ltr" className="max-w-2/5 min-w-0 shrink truncate font-mono text-caption text-muted-foreground">
        {page.path}
      </span>
      <span className="flex shrink-0 gap-1.5">
        {page.copyable && (
          <Button
            variant="ghost"
            size="xs"
            disabled={disabled}
            aria-label={m.studio_new_copy_label({ name: page.name })}
            onClick={onCopy}
          >
            <CopyIcon data-icon="inline-start" />
            {m.studio_new_copy()}
          </Button>
        )}
        <Button
          variant="ghost"
          size="xs"
          disabled={disabled}
          aria-label={m.studio_new_change_label({ name: page.name })}
          onClick={onChange}
        >
          <PencilIcon data-icon="inline-start" />
          {m.studio_new_change()}
        </Button>
      </span>
    </div>
  );
}

/*===== Copy Dialog =====*/

type CopyFields = { fa: string; en: string; path: string };

const EMPTY_FIELDS: CopyFields = { fa: "", en: "", path: "" };

/**
 * Asks a copy's new page's names and address, all typed by the admin, and shows what will be made from which page
 * before it's sent. An address of the wrong shape for the page's group, or one a registry page or the site's own routes
 * hold, is refused as it's typed; one another request is making, by the server.
 */
function CopyDialog({
  id,
  from,
  onClose,
  onChosen,
}: {
  id: string;
  /** The page to copy; the dialog is open while there is one. */
  from: GroupPage | null;
  onClose: () => void;
  onChosen: () => Promise<void>;
}) {
  const fieldId = useId();
  const [fields, setFieldsState] = useState<CopyFields>(EMPTY_FIELDS);
  const choose = useMutation(orpc.studio.choose.mutationOptions({ onSuccess: onChosen }));
  // What the server said is about what was sent: an edit clears it.
  const setFields = (next: CopyFields) => {
    setFieldsState(next);
    if (choose.error) choose.reset();
  };
  const failure = choose.error ? describeApiFailure({ error: choose.error, fallback: m.studio_new_failed() }) : null;

  /*------ Address ------*/
  const path = fields.path.trim();
  const wellFormed = NEW_PAGE_PATH_PATTERN.test(path);
  const like = from?.id ? PAGES.find((entry) => entry.id === from.id) : undefined;
  const target = wellFormed && like ? copyTarget({ like, path }) : null;
  const problem = target?.kind === "plan" ? null : target;
  const owner = problem?.kind === "taken" ? PAGES.find((entry) => entry.id === problem.pageId) : undefined;
  const pathProblem =
    (owner && m.studio_new_error_taken({ name: pageName({ entry: owner, overrides: NO_OVERRIDES }) })) ||
    (problem?.kind === "reserved" && m.studio_new_error_reserved()) ||
    (problem?.kind === "shape" && m.studio_new_error_shape({ prefix: problem.prefix })) ||
    failure?.fields.path;
  // A malformed address is the server's to explain, on Begin: said as it's typed, it would flash at every `/`.
  const ready = path !== "" && problem === null && fields.fa.trim() !== "" && fields.en.trim() !== "";

  return (
    <Dialog
      open={from !== null}
      onOpenChange={(open) => {
        if (open) return;
        onClose();
        setFields(EMPTY_FIELDS);
        choose.reset();
      }}
    >
      <DialogContent>
        {from && (
          <form
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (!from.id) return;
              choose.mutate({ id, kind: "copy", pageId: from.id, path, name: { fa: fields.fa, en: fields.en } });
            }}
          >
            <DialogHeader>
              <DialogTitle>{m.studio_new_copy_label({ name: from.name })}</DialogTitle>
              <DialogDescription>{m.studio_new_copy_detail()}</DialogDescription>
            </DialogHeader>

            {/*------ Names ------*/}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={!!failure?.fields["name.fa"] || undefined}>
                <FieldLabel htmlFor={`${fieldId}-fa`}>{m.studio_new_name_fa()}</FieldLabel>
                <Input
                  id={`${fieldId}-fa`}
                  dir="rtl"
                  lang="fa"
                  maxLength={NEW_PAGE_LIMITS.name}
                  autoComplete="off"
                  aria-invalid={!!failure?.fields["name.fa"]}
                  value={fields.fa}
                  onChange={(event) => setFields({ ...fields, fa: event.target.value })}
                />
                <FieldError>{failure?.fields["name.fa"]}</FieldError>
              </Field>
              <Field data-invalid={!!failure?.fields["name.en"] || undefined}>
                <FieldLabel htmlFor={`${fieldId}-en`}>{m.studio_new_name_en()}</FieldLabel>
                <Input
                  id={`${fieldId}-en`}
                  dir="ltr"
                  lang="en"
                  maxLength={NEW_PAGE_LIMITS.name}
                  autoComplete="off"
                  aria-invalid={!!failure?.fields["name.en"]}
                  value={fields.en}
                  onChange={(event) => setFields({ ...fields, en: event.target.value })}
                />
                <FieldError>{failure?.fields["name.en"]}</FieldError>
              </Field>
            </div>

            {/*------ Address ------*/}
            <Field data-invalid={!!pathProblem || undefined}>
              <FieldLabel htmlFor={`${fieldId}-path`}>{m.studio_new_path()}</FieldLabel>
              <Input
                id={`${fieldId}-path`}
                dir="ltr"
                maxLength={NEW_PAGE_LIMITS.path}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={!!pathProblem}
                aria-describedby={`${fieldId}-path-hint`}
                value={fields.path}
                onChange={(event) => setFields({ ...fields, path: event.target.value })}
              />
              <FieldDescription id={`${fieldId}-path-hint`}>{m.studio_new_path_hint()}</FieldDescription>
              <FieldError>{pathProblem}</FieldError>
            </Field>

            {/*------ What It Makes ------*/}
            {ready && wellFormed && (
              // Lines of their own rather than a paragraph: Persian paragraphs are justified, which spreads the words.
              <div className="grid gap-1 rounded-md bg-info-surface px-3 py-2 text-body-sm text-info">
                <span>
                  {m.studio_new_makes()}{" "}
                  <bdi dir="ltr" className="font-mono">
                    {path}
                  </bdi>
                </span>
                <span>
                  {m.studio_new_makes_from({ name: from.name })}{" "}
                  <bdi dir="ltr" className="font-mono">
                    {from.path}
                  </bdi>
                </span>
              </div>
            )}
            <FormAlert message={failure?.message ?? undefined} />

            <DialogFooter>
              <Button type="submit" variant="edit" disabled={!ready || choose.isPending}>
                {choose.isPending && <Spinner data-icon="inline-start" />}
                {m.studio_new_begin()}
              </Button>
              <DialogClose render={<Button type="button" variant="edit-quiet" />}>
                {m.article_action_cancel()}
              </DialogClose>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
