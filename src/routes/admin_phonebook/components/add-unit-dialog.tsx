import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { useState } from "react";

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
import { FormAlert } from "#/components/shared/form-alert/form-alert";
import { LocalizedField } from "#/components/shared/localized-field/localized-field";
import { describeApiFailure } from "#/lib/api-error";
import type { LocalizedText } from "#/lib/localized-text";
import { orpc } from "#/orpc/client";
import { DIRECTORY_LIMITS, type DirectoryGroup } from "#/orpc/directory/constants";
import { m } from "#/paraglide/messages";
import { DirectoryGroupSelect } from "#/components/shared/directory-group-select/directory-group-select";

/*===== Add Unit Dialog =====*/

const EMPTY_NAME: LocalizedText = { fa: "" };

/** Asks for a new unit's name and division, adds it at the end of the division and opens it to add its people. */
export function AddUnitDialog() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(EMPTY_NAME);
  const [group, setGroup] = useState<DirectoryGroup>("admin");

  const create = useMutation(
    orpc.directory.createUnit.mutationOptions({
      onSuccess: async ({ id }) => {
        await queryClient.invalidateQueries({ queryKey: orpc.directory.key() });
        setOpen(false);
        await navigate({ to: "/admin/phonebook/$unitId", params: { unitId: id } });
      },
    }),
  );
  const failure = create.error
    ? describeApiFailure({ error: create.error, fallback: m.phonebook_admin_failed() })
    : null;
  const nameProblem = failure?.fields["name.fa"] ?? failure?.fields["name.en"];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setName(EMPTY_NAME);
          create.reset();
        }
      }}
    >
      <DialogTrigger render={<Button variant="edit" size="sm" />}>
        <PlusIcon data-icon="inline-start" />
        {m.phonebook_admin_add_unit()}
      </DialogTrigger>
      <DialogContent>
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate({ group, name });
          }}
        >
          <DialogHeader>
            <DialogTitle>{m.phonebook_admin_add_unit()}</DialogTitle>
            <DialogDescription>{m.phonebook_admin_add_unit_detail()}</DialogDescription>
          </DialogHeader>

          <LocalizedField
            label={m.phonebook_admin_unit_name()}
            value={name}
            onChange={setName}
            max={DIRECTORY_LIMITS.name}
            problem={nameProblem}
          />
          <DirectoryGroupSelect value={group} onChange={setGroup} />
          <FormAlert message={nameProblem ? undefined : (failure?.message ?? undefined)} />

          <DialogFooter>
            <Button type="submit" variant="edit" disabled={create.isPending || name.fa.trim() === ""}>
              {m.phonebook_admin_add_unit()}
            </Button>
            <DialogClose render={<Button type="button" variant="edit-quiet" />}>
              {m.article_action_cancel()}
            </DialogClose>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
