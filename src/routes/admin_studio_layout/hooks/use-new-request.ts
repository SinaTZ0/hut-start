import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { toast } from "#/components/primitive/toast/toast";
import { describeApiFailure } from "#/lib/api-error";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";

/*===== New Request =====*/

/** Makes an empty request and opens it: New request in the studio's list and in a request's switcher. */
export function useNewRequest() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation(
    orpc.studio.create.mutationOptions({
      onSuccess: ({ id }) => void navigate({ to: "/admin/studio/$chatId", params: { chatId: id } }),
      onError: (error) => {
        const { message } = describeApiFailure({ error, fallback: m.studio_action_failed() });
        toast.add({ title: message ?? m.studio_action_failed(), type: "error" });
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: orpc.studio.requests.key() }),
    }),
  );
}
