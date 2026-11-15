import { useState, type ReactNode } from "react";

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
import { m } from "#/paraglide/messages";

/*===== Confirm Action =====*/

/** A button for something that can't be taken back, which asks first. */
export function ConfirmAction({
  label,
  question,
  detail,
  variant,
  icon,
  disabled,
  confirmVariant = "destructive",
  onConfirm,
}: {
  label: string;
  question: string;
  detail: string;
  variant: "destructive" | "secondary" | "ghost";
  icon?: ReactNode;
  disabled: boolean;
  /** The confirming button's look: red for what's lost, the admin's own green for a change that loses nothing. */
  confirmVariant?: "destructive" | "edit";
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant={variant} size="xs" disabled={disabled} />}>
        {icon}
        {label}
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{question}</DialogTitle>
          <DialogDescription>{detail}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant={confirmVariant}
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            {label}
          </Button>
          <DialogClose render={<Button variant="edit-quiet" />}>{m.article_action_cancel()}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
