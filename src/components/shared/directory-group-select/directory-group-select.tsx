import { useId } from "react";

import { Field, FieldLabel } from "#/components/primitive/field/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/primitive/select/select";
import { GROUP_LABELS } from "#/lib/university/directory-labels";
import { DIRECTORY_GROUPS, type DirectoryGroup } from "#/orpc/directory/constants";
import { m } from "#/paraglide/messages";

/*===== Directory Group Select =====*/

/** The division a phone book unit is listed under, which the public page filters by. Used to add a unit and to edit one. */
export function DirectoryGroupSelect({
  value,
  onChange,
}: {
  value: DirectoryGroup;
  onChange: (group: DirectoryGroup) => void;
}) {
  const id = useId();
  const items = DIRECTORY_GROUPS.map((group) => ({ value: group, label: GROUP_LABELS[group]() }));

  return (
    <Field>
      <FieldLabel htmlFor={id}>{m.phonebook_admin_group()}</FieldLabel>
      <Select items={items} value={value} onValueChange={(next) => next && onChange(next as DirectoryGroup)}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
