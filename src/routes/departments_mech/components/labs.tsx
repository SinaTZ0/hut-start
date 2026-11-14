import { useMutation } from "@tanstack/react-query";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { type CSSProperties, useState } from "react";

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
import { toast } from "#/components/primitive/toast/toast";
import { TextLink } from "#/components/shared/text-link/text-link";
import { describeApiFailure } from "#/lib/api-error";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import type { Drawings } from "#/lib/university/drawings";
import { RuledHeading, sectionNumber } from "#/components/shared/ruled-heading/ruled-heading";
import { baseLocale, getLocale } from "#/paraglide/runtime";
import { useEditing, useRefreshAfterEdit } from "#/components/shared/editable/edit-mode";
import { Editable, EditablePersonName, EditablePhone } from "#/components/shared/editable/editable";
import { EditableText } from "#/components/shared/editable/editable-text";
import { at, LABS_ID, type LabsContent, labsAt, type Member, memberPath, SLUG } from "../content";

const LABS_HREF = `/departments/${SLUG}/labs`;

/*===== Labs =====*/

/**
 * The labs and workshops, numbered, on a pine band under the department's lab drawing, with who to call to book one.
 */
export function Labs({
  title,
  labs,
  contact,
  drawings,
}: {
  title: string;
  /** The labs page's. */
  labs: LabsContent["labs"]["items"];
  /** The office's first staff member, who runs the labs' bookings. */
  contact: Member | undefined;
  drawings: Drawings | null;
}) {
  const editing = useEditing();

  return (
    <section
      id="department-labs"
      aria-labelledby="department-labs-title"
      className="relative isolate scroll-mt-6 overflow-hidden bg-band text-on-band"
    >
      {drawings && (
        <div
          aria-hidden
          style={{ "--art": `url("${drawings.lab}")` } as CSSProperties}
          className="pointer-events-none absolute inset-0 -z-10 art-band ltr:-scale-x-100"
        />
      )}

      <div className="mx-auto max-w-site px-gutter py-section">
        <RuledHeading
          id="department-labs-title"
          number={4}
          title={<Editable target={at("labs.title")} value={title} />}
          tone="band"
        />

        <div className="mt-12 grid gap-12 lg:grid-cols-12">
          <ol className="grid gap-x-10 sm:grid-cols-2 lg:col-span-8">
            {labs.map((lab, index) => (
              <li key={lab.id} className="flex items-baseline gap-4 border-b border-band-line py-4">
                <span aria-hidden className="w-6 shrink-0 text-body-sm text-on-band-muted">
                  {sectionNumber(index + 1)}
                </span>
                <span className="min-w-0 grow text-h4">
                  <Editable target={labsAt(`labs.items[id=${lab.id}].name`)} value={lab.name} />
                </span>
                {editing && <RemoveLab id={lab.id} name={lab.name} />}
              </li>
            ))}
            {/* A new lab has only Persian to start from, so it's added from the Persian page. */}
            {editing && getLocale() === baseLocale && <AddLab number={labs.length + 1} />}
          </ol>

          {contact ? (
            <div className="self-start rounded-lg border border-band-line bg-band-hover p-7 lg:col-span-4">
              <p className="text-body-sm text-on-band-muted">{m.department_labs_contact()}</p>
              <p className="mt-2 text-h4 text-on-band">
                <EditablePersonName
                  target={at(`${memberPath(contact)}.name`)}
                  honorificTarget={at(`${memberPath(contact)}.honorific`)}
                  person={contact}
                />
              </p>
              {(contact.jobTitle || editing) && (
                <p className="mt-1 text-on-band-soft">
                  <Editable target={at(`${memberPath(contact)}.jobTitle`)} value={contact.jobTitle} />
                </p>
              )}
              {(contact.phone || editing) && (
                <EditablePhone
                  target={at(`${memberPath(contact)}.phone`)}
                  value={contact.phone}
                  className="mt-6 block text-end text-stat-sm text-highlight underline-offset-8 hover:underline"
                />
              )}
              {
                <TextLink href={LABS_HREF} tone="highlight" className="mt-6">
                  {m.department_labs_page()}
                </TextLink>
              }
            </div>
          ) : (
            // With no one to call, the card would hold only the link, so the link stands alone.
            <TextLink href={LABS_HREF} tone="highlight" className="self-start lg:col-span-4 lg:mt-4">
              {m.department_labs_page()}
            </TextLink>
          )}
        </div>
      </div>
    </section>
  );
}

/*===== Add Lab =====*/

/** A button that becomes a new row to type the lab's name in. Leaving it empty adds nothing. */
function AddLab({ number }: { number: number }) {
  const refresh = useRefreshAfterEdit();
  const [adding, setAdding] = useState(false);
  const add = useMutation(
    orpc.page.add.mutationOptions({
      onSuccess: refresh,
      onError: (error) => {
        const { message } = describeApiFailure({ error, fallback: m.department_lab_add_failed() });
        toast.add({ title: message ?? m.department_lab_add_failed(), type: "error" });
      },
      onSettled: () => setAdding(false),
    }),
  );

  if (!adding) {
    return (
      <li className="py-4">
        <Button variant="edit" size="sm" onClick={() => setAdding(true)}>
          <PlusIcon data-icon="inline-start" />
          {m.department_lab_add()}
        </Button>
      </li>
    );
  }

  return (
    <li className="flex items-baseline gap-4 border-b border-band-line py-4">
      <span aria-hidden className="w-6 shrink-0 text-body-sm text-on-band-muted">
        {sectionNumber(number)}
      </span>
      <EditableText
        value=""
        label={m.department_edit_label_lab_name()}
        focusOnMount
        pending={add.isPending}
        className="min-w-0 grow text-h4"
        onCommit={(name) => add.mutate({ page: LABS_ID, path: "labs.items", values: { name } })}
        onLeaveUnchanged={() => setAdding(false)}
      />
    </li>
  );
}

/*===== Remove Lab =====*/

/** Asks first: there's no undo, and more than the name goes. */
function RemoveLab({ id, name }: { id: string; name: string }) {
  const refresh = useRefreshAfterEdit();
  const [open, setOpen] = useState(false);
  const remove = useMutation(
    orpc.page.remove.mutationOptions({
      onSuccess: refresh,
      onError: (error) => {
        const { message } = describeApiFailure({ error, fallback: m.department_lab_remove_failed() });
        toast.add({ title: message ?? m.department_lab_remove_failed(), type: "error" });
        setOpen(false);
      },
    }),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="edit"
            size="icon-sm"
            aria-label={m.department_lab_remove_label({ name })}
            className="shrink-0 self-center"
          />
        }
      >
        <Trash2Icon />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{m.department_lab_remove_title({ name })}</DialogTitle>
          <DialogDescription>{m.department_lab_remove_details()}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>{m.department_lab_remove_cancel()}</DialogClose>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => remove.mutate({ page: LABS_ID, path: `labs.items[id=${id}]` })}
          >
            {m.department_lab_remove_confirm()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
