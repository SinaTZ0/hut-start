import { getRouteApi } from "@tanstack/react-router";
import { CheckIcon, PencilIcon } from "lucide-react";

import { Button } from "#/components/primitive/button/button";
import { m } from "#/paraglide/messages";
import { useCanEdit, useEditing } from "../hooks/use-edit-mode";

/*===== Edit Button =====*/
const route = getRouteApi("/_site-layout/departments/$departmentSlug");

/**
 * Turns edit mode on and off, for admins and from `md` up: editing is computer work. It floats so that leaving is always
 * in reach, above the tab bar where that still shows.
 */
export function EditButton() {
  const canEdit = useCanEdit();
  const editing = useEditing();
  const navigate = route.useNavigate();
  if (!canEdit) return null;

  return (
    <Button
      variant={editing ? "highlight" : "outline"}
      className="fixed end-6 bottom-20 z-30 hidden md:inline-flex lg:bottom-6"
      onClick={() =>
        void navigate({
          search: (prev) => ({ ...prev, edit: editing ? undefined : 1 }),
          replace: true,
          resetScroll: false,
        })
      }
    >
      {editing ? <CheckIcon data-icon="inline-start" /> : <PencilIcon data-icon="inline-start" />}
      {editing ? m.department_edit_leave() : m.department_edit_enter()}
    </Button>
  );
}
