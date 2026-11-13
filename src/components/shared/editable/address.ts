import { useMutation } from "@tanstack/react-query";

import type { ContentField } from "#/lib/content/field";
import type { ContentAddress } from "#/lib/content/path";
import { orpc } from "#/orpc/client";
import type { EditField } from "#/orpc/edit/field";
import { editFieldOf, type EditTarget } from "#/orpc/edit/fields";

/*===== Where an Edit Goes =====*/
// A control is given either a place in a page's stored document (`contentAt`, `src/lib/content/path.ts`) or, on the
// pages not moved to the store yet, a per-table target with its row's `id` (`src/orpc/edit/`). The per-table targets go
// once every page is rebuilt (docs/future-plan/flat-pages/plan.md, step 3).

export type EditAddress<Target extends EditTarget = EditTarget> = Target | ContentAddress;

/** The field behind an address: what the control shows and how it's called. */
export function addressField(target: EditAddress): EditField | ContentField {
  return typeof target === "string" ? editFieldOf(target) : target.field;
}

/** What an address is called in an error: its target or its page and path. */
export function addressName(target: EditAddress): string {
  return typeof target === "string" ? target : `${target.page}:${target.path}`;
}

/**
 * A list's item (`duties[2]`), or one part of it (`files[1].title`). The field stays the list's: it's what the control
 * shows, and the server finds the part's own.
 */
export function itemAddress({ target, index, key }: { target: ContentAddress; index: number; key?: string }) {
  return { ...target, path: `${target.path}[${index}]${key ? `.${key}` : ""}` };
}

type Callbacks = { onSuccess?: () => unknown; onError?: (error: unknown) => void; onSettled?: () => void };

function wrap(callbacks: Callbacks) {
  return {
    onSuccess: () => callbacks.onSuccess?.(),
    onError: (error: unknown) => callbacks.onError?.(error),
    onSettled: () => callbacks.onSettled?.(),
  };
}

/**
 * Writes one typed value. `id` is the row of a per-table target, `index` the item of a list; a stored page's address
 * names both in its path.
 */
export function useValueWrite(callbacks: Callbacks) {
  const table = useMutation(orpc.edit.field.mutationOptions(wrap(callbacks)));
  const store = useMutation(orpc.page.set.mutationOptions(wrap(callbacks)));
  return {
    isPending: table.isPending || store.isPending,
    mutate: ({ target, id, index, value }: { target: EditAddress; id?: string; index?: number; value: string }) => {
      if (typeof target === "string") table.mutate({ target, id: id ?? "", index, value });
      else {
        const at = index === undefined ? target : itemAddress({ target, index });
        store.mutate({ page: at.page, path: at.path, value });
      }
    },
  };
}

/** Puts a file in a file's place, or in a list of files at `index` (one past the last adds one, with `title`). */
export function useFileWrite(callbacks: Callbacks) {
  const table = useMutation(orpc.edit.file.mutationOptions(wrap(callbacks)));
  const store = useMutation(orpc.page.file.mutationOptions(wrap(callbacks)));
  return {
    isPending: table.isPending || store.isPending,
    mutate: ({
      target,
      id,
      index,
      title,
      file,
    }: {
      target: EditAddress;
      id?: string;
      index?: number;
      title?: string;
      file: File;
    }) => {
      if (typeof target === "string") table.mutate({ target, id: id ?? "", index, title, file });
      else {
        const at = index === undefined ? target : itemAddress({ target, index });
        store.mutate({ page: at.page, path: at.path, title, file });
      }
    },
  };
}
