import { ArrowDownIcon, ArrowUpIcon, Trash2Icon } from "lucide-react";
import { useId } from "react";

import { Button } from "#/components/primitive/button/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "#/components/primitive/field/field";
import { Input } from "#/components/primitive/input/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/primitive/select/select";
import { LocalizedField } from "#/components/shared/localized-field/localized-field";
import { ROLE_LABELS } from "#/lib/university/directory-labels";
import { DIRECTORY_LIMITS, DIRECTORY_ROLES, type DirectoryRole } from "#/orpc/directory/constants";
import { m } from "#/paraglide/messages";
import type { DraftPerson } from "./unit-editor";

/*===== Person Row =====*/

// A shared line (legal affairs, a lab's desk) has no role.
const NO_ROLE = "none";

/** One person or shared line of the unit: the name in both languages, the role, and the extensions, the main one first. */
export function PersonRow({
  person,
  number,
  first,
  last,
  nameProblem,
  extensionsProblem,
  onChange,
  onMove,
  onRemove,
}: {
  person: DraftPerson;
  /** Its place in the unit, for the buttons' names when the row has no name yet. */
  number: number;
  first: boolean;
  last: boolean;
  nameProblem: string | undefined;
  extensionsProblem: string | undefined;
  onChange: (next: Partial<DraftPerson>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const who = person.name.fa.trim() || m.phonebook_admin_person_number({ number });
  const roles = [
    { value: NO_ROLE, label: m.phonebook_admin_no_role() },
    ...DIRECTORY_ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role]() })),
  ];

  return (
    <li className="grid items-start gap-4 rounded-lg border bg-card p-4 md:grid-cols-person-row">
      <LocalizedField
        label={m.phonebook_admin_person_name()}
        value={person.name}
        onChange={(name) => onChange({ name })}
        max={DIRECTORY_LIMITS.name}
        problem={nameProblem}
      />

      <Field>
        <FieldLabel htmlFor={`${id}-role`}>{m.phonebook_admin_role()}</FieldLabel>
        <Select
          items={roles}
          value={person.role ?? NO_ROLE}
          onValueChange={(next) => onChange({ role: !next || next === NO_ROLE ? null : (next as DirectoryRole) })}
        >
          <SelectTrigger id={`${id}-role`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {roles.map((role) => (
              <SelectItem key={role.value} value={role.value}>
                {role.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field data-invalid={!!extensionsProblem || undefined}>
        <FieldLabel htmlFor={`${id}-extensions`}>{m.phonebook_admin_extensions()}</FieldLabel>
        <Input
          id={`${id}-extensions`}
          dir="ltr"
          inputMode="numeric"
          autoComplete="off"
          aria-invalid={!!extensionsProblem}
          aria-describedby={`${id}-extensions-hint`}
          value={person.extensions}
          onChange={(event) => onChange({ extensions: event.target.value })}
        />
        <FieldDescription id={`${id}-extensions-hint`}>{m.phonebook_admin_extensions_hint()}</FieldDescription>
        <FieldError>{extensionsProblem}</FieldError>
      </Field>

      <div className="flex items-center gap-1.5 md:mt-7 max-xl:md:justify-self-start">
        <Button
          type="button"
          variant="edit-outline"
          size="icon-sm"
          aria-label={m.phonebook_admin_move_up({ name: who })}
          disabled={first}
          onClick={() => onMove(-1)}
        >
          <ArrowUpIcon />
        </Button>
        <Button
          type="button"
          variant="edit-outline"
          size="icon-sm"
          aria-label={m.phonebook_admin_move_down({ name: who })}
          disabled={last}
          onClick={() => onMove(1)}
        >
          <ArrowDownIcon />
        </Button>
        <Button
          type="button"
          variant="edit-quiet"
          size="icon-sm"
          aria-label={m.phonebook_admin_remove_person({ name: who })}
          onClick={onRemove}
        >
          <Trash2Icon />
        </Button>
      </div>
    </li>
  );
}
