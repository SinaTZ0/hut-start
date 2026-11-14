import { useMutation } from "@tanstack/react-query";

import type { ContentField } from "#/lib/content/field";
import type { ContentAddress } from "#/lib/content/path";
import { orpc } from "#/orpc/client";

/*===== Where an Edit Goes =====*/
// A control is given a place in a page's stored document (`contentAt`, `src/lib/content/path.ts`).

export type EditAddress = ContentAddress;

/** The field behind an address: what the control shows and how it's called. */
export function addressField(target: EditAddress): ContentField {
  return target.field;
}

/** What an address is called in an error: its page and path. */
export function addressName(target: EditAddress): string {
  return `${target.page}:${target.path}`;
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

/** Writes one typed value, at `index` for an item of a list. */
export function useValueWrite(callbacks: Callbacks) {
  const store = useMutation(orpc.page.set.mutationOptions(wrap(callbacks)));
  return {
    isPending: store.isPending,
    mutate: ({ target, index, value }: { target: EditAddress; index?: number; value: string }) => {
      const at = index === undefined ? target : itemAddress({ target, index });
      store.mutate({ page: at.page, path: at.path, value });
    },
  };
}

/** Puts a file in a file's place, or in a list of files at `index` (one past the last adds one, with `title`). */
export function useFileWrite(callbacks: Callbacks) {
  const store = useMutation(orpc.page.file.mutationOptions(wrap(callbacks)));
  return {
    isPending: store.isPending,
    mutate: ({ target, index, title, file }: { target: EditAddress; index?: number; title?: string; file: File }) => {
      const at = index === undefined ? target : itemAddress({ target, index });
      store.mutate({ page: at.page, path: at.path, title, file });
    },
  };
}
