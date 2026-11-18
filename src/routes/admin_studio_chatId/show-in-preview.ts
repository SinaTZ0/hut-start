import { createContext, useContext } from "react";

/*===== Show in Preview =====*/
// How a link in the agent's answer to one of the site's pages (`[صفحه …](/aerospace)`) reaches the preview beside the
// chat: the chat page provides it, `markdown.tsx`'s links call it. Without a provider the link is shown as text.

/** Opens a path of the site (`/aerospace`) in the request's preview. */
export type ShowInPreview = (path: string) => void;

export const ShowInPreviewContext = createContext<ShowInPreview | null>(null);

export function useShowInPreview(): ShowInPreview | null {
  return useContext(ShowInPreviewContext);
}

/** A path on the site itself: one `/` and no scheme, so it can't name another site (`//host`). */
export function isSitePath(url: string): boolean {
  return url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\");
}
