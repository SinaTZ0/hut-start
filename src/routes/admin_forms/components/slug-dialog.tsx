import { useState, type ReactElement } from "react";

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
import { todayInTehran } from "#/lib/university/semester";
import { m } from "#/paraglide/messages";

/*===== Slug Suggestion =====*/

/**
 * The address a copy is offered: the original's with this Jalali year in place of its own (`food-1404` → `food-1405`), or
 * with the year added. The plan suggests a year in every address, since the same survey runs again each term.
 */
export function nextSlug(slug: string): string {
  const year = String(todayInTehran()[0]);
  const withYear = slug.replace(/(^|-)1[34]\d\d(?=-|$)/, `$1${year}`);
  return withYear === slug && !slug.includes(year) ? `${slug}-${year}` : withYear;
}

/*===== Slug Dialog =====*/

/**
 * Asks for a form's address, for a new form or a copy. The server checks it (format, and that no form has ever had it) and
 * its word shows under the field.
 */
export function SlugDialog({
  trigger,
  title,
  description,
  confirm,
  initial,
  pending,
  error,
  onSubmit,
  onOpenChange,
}: {
  trigger: ReactElement;
  title: string;
  description: string;
  confirm: string;
  initial: string;
  pending: boolean;
  error: string | undefined;
  onSubmit: (slug: string) => void;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [slug, setSlug] = useState(initial);
  const example = `survey-${todayInTehran()[0]}`;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setSlug(initial);
        onOpenChange?.(next);
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent>
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit(slug);
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>

          <Field data-invalid={!!error || undefined}>
            <FieldLabel htmlFor="form-slug">{m.form_admin_slug_label()}</FieldLabel>
            <div dir="ltr" className="flex items-center gap-1">
              <span className="text-body-sm text-muted-foreground">/form/</span>
              <Input
                id="form-slug"
                autoComplete="off"
                spellCheck={false}
                placeholder={example}
                aria-invalid={!!error}
                aria-describedby="form-slug-hint"
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
              />
            </div>
            <FieldDescription id="form-slug-hint">{m.form_admin_slug_hint({ example })}</FieldDescription>
            <FieldError>{error}</FieldError>
          </Field>

          <DialogFooter>
            <Button type="submit" variant="edit" disabled={pending || slug.trim() === ""}>
              {confirm}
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
