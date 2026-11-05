import { useMutation, useQueryClient } from "@tanstack/react-query";

import { toast } from "#/components/primitive/toast/toast";
import { describeApiFailure } from "#/lib/api-error";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== Hook =====*/

/**
 * One change to the carousel: sends it, then reloads the menu, the search's "already a slide" marks and the home page,
 * which all show it. A refusal says why (the card is full, the article is a slide already).
 */
export function useHeroChange({ onDone }: { onDone?: () => void } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ send }: { send: () => Promise<unknown>; done?: string }) => send(),
    onSuccess: (_, { done }) => {
      if (done) toast.add({ title: done, type: "success" });
      onDone?.();
    },
    onError: (error) => {
      const { message } = describeApiFailure({ error, fallback: m.hero_admin_failed() });
      toast.add({ title: message ?? m.hero_admin_failed(), type: "error" });
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: orpc.heroSlide.key() }),
        queryClient.invalidateQueries({ queryKey: orpc.homeFeed.get.key() }),
      ]),
  });
}
