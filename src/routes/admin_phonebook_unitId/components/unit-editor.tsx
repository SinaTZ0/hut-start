import { ORPCError } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBlocker, useNavigate } from "@tanstack/react-router";
import { PlusIcon, SaveIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { toast } from "#/components/primitive/toast/toast";
import { ConfirmAction } from "#/components/shared/confirm-action/confirm-action";
import { DirectoryGroupSelect } from "#/components/shared/directory-group-select/directory-group-select";
import { FormAlert } from "#/components/shared/form-alert/form-alert";
import { LocalizedField } from "#/components/shared/localized-field/localized-field";
import { describeApiFailure } from "#/lib/api-error";
import { type LocalizedText, localize } from "#/lib/localized-text";
import { orpc } from "#/orpc/client";
import { DIRECTORY_LIMITS, type DirectoryGroup, type DirectoryRole } from "#/orpc/directory/constants";
import type { AdminUnit } from "#/orpc/directory/contract";
import { m } from "#/paraglide/messages";
import { PersonRow } from "./person-row";

/*===== Draft =====*/
// What the page holds while the admin types. Extensions stay as typed («۵۲۶ ۵۵۱») until they're sent; the server reads
// them (either kind of digits, any spacing) and says which one it can't.

export type DraftPerson = {
  /** For React only: a person has no id of their own, since a save writes the unit's people afresh. */
  key: string;
  name: LocalizedText;
  role: DirectoryRole | null;
  extensions: string;
};

type Draft = { name: LocalizedText; group: DirectoryGroup; people: DraftPerson[] };

function draftOf(unit: AdminUnit): Draft {
  return {
    name: unit.name,
    group: unit.group,
    people: unit.entries.map((entry) => ({
      key: crypto.randomUUID(),
      name: entry.name,
      role: entry.role,
      extensions: entry.extensions.join(" "),
    })),
  };
}

/** The draft as the server takes it, and as it's compared to tell whether anything changed. */
function inputOf(draft: Draft) {
  return {
    name: draft.name,
    group: draft.group,
    entries: draft.people.map((person) => ({
      name: person.name,
      role: person.role,
      extensions: person.extensions.split(/[\s,،]+/).filter(Boolean),
    })),
  };
}

/*===== Unit Editor =====*/

/**
 * The unit's name and division, then its people in the page's order. Nothing is kept until **Save**, which writes the
 * whole unit; a save made in another tab since this one read it is refused rather than overwritten.
 */
export function UnitEditor({ unit }: { unit: AdminUnit }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => draftOf(unit));
  const [saved] = useState(() => JSON.stringify(inputOf(draftOf(unit))));
  const dirty = JSON.stringify(inputOf(draft)) !== saved;

  useBlocker({
    shouldBlockFn: () => dirty && !window.confirm(m.phonebook_admin_leave_unsaved()),
    enableBeforeUnload: () => dirty,
  });

  /*------ Saving ------*/
  const unitKey = orpc.directory.unit.queryKey({ input: { id: unit.id } });
  const refreshLists = () => queryClient.invalidateQueries({ queryKey: orpc.directory.key() });
  /** Back to the list once the unit is gone. Whatever was typed went with it, and its query is dropped, not read again. */
  const leave = async () => {
    await navigate({ to: "/admin/phonebook", ignoreBlocker: true });
    queryClient.removeQueries({ queryKey: unitKey });
    await refreshLists();
  };
  const save = useMutation(
    orpc.directory.saveUnit.mutationOptions({
      onSuccess: async (next) => {
        // The new version's `updatedAt` starts the editor afresh (the route keys it), now matching what's stored.
        queryClient.setQueryData(unitKey, next);
        toast.add({ title: m.phonebook_admin_saved(), type: "success" });
        await refreshLists();
      },
      onError: async (error) => {
        if (!(error instanceof ORPCError)) return;
        if (error.code === "CONFLICT") {
          toast.add({ title: m.phonebook_admin_conflict(), type: "error" });
          await queryClient.invalidateQueries({ queryKey: unitKey });
        } else if (error.code === "NOT_FOUND") {
          toast.add({ title: m.phonebook_admin_unit_gone(), type: "error" });
          await leave();
        }
      },
    }),
  );
  const remove = useMutation(
    orpc.directory.removeUnit.mutationOptions({
      onSuccess: async () => {
        toast.add({ title: m.phonebook_admin_removed({ name: localize(unit.name) }), type: "success" });
        await leave();
      },
    }),
  );
  const pending = save.isPending || remove.isPending;

  const failure = save.error ?? remove.error;
  const described = failure ? describeApiFailure({ error: failure, fallback: m.phonebook_admin_failed() }) : null;
  const problems = described?.fields ?? {};
  const problemAt = (prefix: string) =>
    problems[prefix] ?? Object.entries(problems).find(([path]) => path.startsWith(`${prefix}.`))?.[1];

  /*------ Changing People ------*/
  const setPeople = (people: DraftPerson[]) => setDraft((old) => ({ ...old, people }));
  const change = (key: string, next: Partial<DraftPerson>) =>
    setPeople(draft.people.map((person) => (person.key === key ? { ...person, ...next } : person)));
  const move = (at: number, by: -1 | 1) => {
    const people = [...draft.people];
    const [moved] = people.splice(at, 1);
    if (moved) people.splice(at + by, 0, moved);
    setPeople(people);
  };
  const add = () =>
    setPeople([...draft.people, { key: crypto.randomUUID(), name: { fa: "" }, role: "staff", extensions: "" }]);

  return (
    <form
      className="grid gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ id: unit.id, updatedAt: unit.updatedAt, ...inputOf(draft) });
      }}
    >
      {/*===== Unit =====*/}
      <div className="grid gap-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid gap-1">
            <h1 dir="auto" className="text-h2 text-heading">
              {localize(unit.name)}
            </h1>
            <p className="text-muted-foreground">{m.phonebook_admin_unit_lede()}</p>
          </div>
          <ConfirmAction
            label={m.phonebook_admin_remove_unit()}
            question={m.phonebook_admin_remove_question({ name: localize(unit.name) })}
            detail={m.phonebook_admin_remove_detail({ count: unit.entries.length })}
            variant="destructive"
            icon={<Trash2Icon data-icon="inline-start" />}
            disabled={pending}
            onConfirm={() => remove.mutate({ id: unit.id })}
          />
        </div>
        <div className="grid items-start gap-5 rounded-lg border bg-card p-5 md:grid-cols-2">
          <LocalizedField
            label={m.phonebook_admin_unit_name()}
            value={draft.name}
            onChange={(name) => setDraft((old) => ({ ...old, name }))}
            max={DIRECTORY_LIMITS.name}
            problem={problemAt("name")}
          />
          <DirectoryGroupSelect value={draft.group} onChange={(group) => setDraft((old) => ({ ...old, group }))} />
        </div>
      </div>

      {/*===== People =====*/}
      <section aria-labelledby="unit-people" className="grid gap-3">
        <div className="grid gap-0.5">
          <h2 id="unit-people" className="text-h4 text-heading">
            {m.phonebook_admin_people({ count: draft.people.length })}
          </h2>
          <p className="text-body-sm text-muted-foreground">{m.phonebook_admin_people_hint()}</p>
        </div>
        {draft.people.length > 0 && (
          <ol className="grid gap-2.5">
            {draft.people.map((person, at) => (
              <PersonRow
                key={person.key}
                person={person}
                number={at + 1}
                first={at === 0}
                last={at === draft.people.length - 1}
                nameProblem={problemAt(`entries.${at}.name`)}
                extensionsProblem={problemAt(`entries.${at}.extensions`)}
                onChange={(next) => change(person.key, next)}
                onMove={(by) => move(at, by)}
                onRemove={() => setPeople(draft.people.filter((each) => each.key !== person.key))}
              />
            ))}
          </ol>
        )}
        <Button
          type="button"
          variant="edit-outline"
          className="w-fit"
          disabled={draft.people.length >= DIRECTORY_LIMITS.entries}
          onClick={add}
        >
          <PlusIcon data-icon="inline-start" />
          {m.phonebook_admin_add_person()}
        </Button>
      </section>

      {/*===== Save =====*/}
      <div className="sticky bottom-0 -mx-gutter grid gap-3 border-t bg-background/95 px-gutter py-4 backdrop-blur">
        <FormAlert
          message={
            problems.entries ??
            described?.message ??
            // The rows it names may be far up the page.
            (Object.keys(problems).length > 0 ? m.phonebook_admin_check_fields() : undefined)
          }
        />
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="edit" disabled={pending || !dirty}>
            <SaveIcon data-icon="inline-start" />
            {m.phonebook_admin_save()}
          </Button>
          <span className="text-body-sm text-muted-foreground">
            {dirty ? m.phonebook_admin_unsaved() : m.phonebook_admin_no_changes()}
          </span>
        </div>
      </div>
    </form>
  );
}
