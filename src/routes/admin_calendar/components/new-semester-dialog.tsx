import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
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
import { Field, FieldDescription, FieldError, FieldLabel } from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { FormAlert } from "#/components/shared/form-alert/form-alert";
import { LocalizedField } from "#/components/shared/localized-field/localized-field";
import { describeApiFailure } from "#/lib/api-error";
import type { LocalizedText } from "#/lib/localized-text";
import { CALENDAR_LIMITS } from "#/orpc/calendar/constants";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== New Semester Dialog =====*/

const EMPTY_NAME: LocalizedText = { fa: "" };

/**
 * Asks for the new semester's name and term number, copies the current semester under them and opens the copy, where
 * the admin moves its dates to the new term. The copy isn't shown on the site until it's made current.
 */
export function NewSemesterDialog() {
  const id = useId();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(EMPTY_NAME);
  const [code, setCode] = useState("");

  const create = useMutation(
    orpc.calendar.createSemester.mutationOptions({
      onSuccess: async ({ id: semesterId }) => {
        await queryClient.invalidateQueries({ queryKey: orpc.calendar.semesters.key() });
        setOpen(false);
        await navigate({ to: "/admin/calendar/$semesterId", params: { semesterId } });
      },
    }),
  );
  const failure = create.error
    ? describeApiFailure({ error: create.error, fallback: m.calendar_admin_failed() })
    : null;
  const nameProblem = failure?.fields["name.fa"] ?? failure?.fields["name.en"];
  const codeProblem = failure?.fields.code;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setName(EMPTY_NAME);
          setCode("");
          create.reset();
        }
      }}
    >
      <DialogTrigger render={<Button variant="edit" size="sm" />}>
        <PlusIcon data-icon="inline-start" />
        {m.calendar_admin_new()}
      </DialogTrigger>
      <DialogContent>
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate({ name, code });
          }}
        >
          <DialogHeader>
            <DialogTitle>{m.calendar_admin_new()}</DialogTitle>
            <DialogDescription>{m.calendar_admin_new_detail()}</DialogDescription>
          </DialogHeader>

          <LocalizedField
            label={m.calendar_admin_name()}
            value={name}
            onChange={setName}
            max={CALENDAR_LIMITS.name}
            problem={nameProblem}
          />
          <Field data-invalid={!!codeProblem || undefined}>
            <FieldLabel htmlFor={`${id}-code`}>{m.calendar_admin_code()}</FieldLabel>
            <Input
              id={`${id}-code`}
              dir="ltr"
              inputMode="numeric"
              autoComplete="off"
              maxLength={8}
              className="w-32"
              aria-invalid={!!codeProblem}
              aria-describedby={`${id}-code-hint`}
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
            <FieldDescription id={`${id}-code-hint`}>{m.calendar_admin_code_hint()}</FieldDescription>
            <FieldError>{codeProblem}</FieldError>
          </Field>
          <FormAlert message={failure?.message ?? undefined} />

          <DialogFooter>
            <Button
              type="submit"
              variant="edit"
              disabled={create.isPending || name.fa.trim() === "" || code.trim() === ""}
            >
              {m.calendar_admin_new()}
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
