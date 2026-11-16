import { useEffect, useRef } from "react";

import { m } from "#/paraglide/messages";

/*===== Tab Capture =====*/
// Ported from the prototype (`../sdk-page-builder/src/routes/home/tab-capture.ts`).
// No page can read its own pixels without asking: it could then read the cross-site content it shows (the preview is a
// frame on another site). The Screen Capture API is the one way that returns real pixels, and it asks the user first.
// Sharing stays on after the first capture, so later ones don't ask again: Chrome shows a "sharing this tab" bar
// meanwhile, and its "Stop sharing" ends it.

/** Options Chrome and Edge read that TypeScript's DOM types don't list yet. */
type TabCaptureOptions = DisplayMediaStreamOptions & {
  video: MediaTrackConstraints & { cursor?: "always" | "motion" | "never" };
  /** Offers this tab first (Chrome shows a short "Share this tab?" dialog instead of the full picker). */
  preferCurrentTab?: boolean;
  selfBrowserSurface?: "include" | "exclude";
  surfaceSwitching?: "include" | "exclude";
  monitorTypeSurfaces?: "include" | "exclude";
};

const OPTIONS: TabCaptureOptions = {
  video: { displaySurface: "browser", cursor: "never" },
  audio: false,
  preferCurrentTab: true,
  selfBrowserSurface: "include",
  // "Share this tab instead" would point the capture at a page the crop doesn't line up with.
  surfaceSwitching: "exclude",
  monitorTypeSurfaces: "exclude",
};

/** How long to wait for a frame the size of the viewport (after the "sharing" bar resized it, say). */
const FRAME_WAIT_MS = 1500;

/** A capture that can't go on, with what to tell the user. */
export class TabCaptureError extends Error {}

/** One frame of this tab, and how many of its pixels make one CSS pixel (zoom and screen density together). */
export type TabFrame = { frame: ImageBitmap; scale: number };

type Session = { stream: MediaStream; video: HTMLVideoElement };

/**
 * Captures this tab. `grab()` asks to share the tab the first time (so it must be called from a click, before any
 * `await`), then returns its current frame; it resolves to `null` when the user declines, and throws a
 * `TabCaptureError` when the capture can't be used. Sharing ends with the component, or with Chrome's "Stop sharing",
 * after which the next `grab()` asks again.
 */
export function useTabCapture() {
  const session = useRef<Promise<Session | null> | null>(null);

  useEffect(() => () => stopSession(session.current), []);

  const grab = async (): Promise<TabFrame | null> => {
    // Started before the first `await`: the browser only shows its prompt while the click is being handled.
    if (session.current === null) {
      const started = start(() => {
        if (session.current === started) session.current = null;
      });
      session.current = started;
    }
    const pending = session.current;
    let open: Session | null;
    try {
      open = await pending;
    } catch (error) {
      // Not shared, or not usable: the next click asks again.
      if (session.current === pending) session.current = null;
      throw error;
    }
    if (open === null) {
      if (session.current === pending) session.current = null;
      return null;
    }
    return currentFrame(open.video);
  };

  return {
    /**
     * Chrome and Edge, which can share the current tab. Firefox and Safari have the API too, but offer only windows and
     * screens; they're told apart by `navigator.userAgentData`, which only Chromium browsers have. One that slips
     * through is still refused once the user has picked (`start`).
     */
    supported:
      typeof navigator !== "undefined" &&
      typeof navigator.mediaDevices?.getDisplayMedia === "function" &&
      "userAgentData" in navigator,
    grab,
  };
}

/*===== Steps =====*/

/** Stops sharing. A session that failed to start has nothing to stop; `grab()` reported why. */
function stopSession(session: Promise<Session | null> | null) {
  void session?.then(
    (open) => open?.stream.getTracks().forEach((track) => track.stop()),
    () => undefined,
  );
}

/** Asks to share the tab, and plays the stream in a video that isn't on the page, to read frames from. */
async function start(onEnded: () => void): Promise<Session | null> {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia(OPTIONS);
  } catch (error) {
    // Declined, or dismissed.
    if (error instanceof DOMException && error.name === "NotAllowedError") return null;
    throw new TabCaptureError(m.studio_capture_start_failed());
  }

  const [track] = stream.getVideoTracks();
  // A window or a screen (all Firefox and Safari offer) doesn't line up with the page.
  if (track === undefined || track.getSettings().displaySurface !== "browser") {
    stream.getTracks().forEach((each) => each.stop());
    throw new TabCaptureError(m.studio_capture_share_this_tab());
  }
  track.addEventListener("ended", onEnded, { once: true });

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  try {
    await video.play();
  } catch {
    stream.getTracks().forEach((each) => each.stop());
    throw new TabCaptureError(m.studio_capture_start_failed());
  }
  return { stream, video };
}

/**
 * The video's current frame, once it shows the viewport as it is now. The tab only sends a frame when something on it
 * changes, so the current one is up to date; but right after sharing starts, Chrome's "sharing" bar shrinks the
 * viewport, and the frames from before that would crop the wrong area.
 */
async function currentFrame(video: HTMLVideoElement): Promise<TabFrame> {
  const deadline = performance.now() + FRAME_WAIT_MS;
  while (!matchesViewport(video)) {
    if (performance.now() > deadline) {
      throw new TabCaptureError(m.studio_capture_mismatch());
    }
    await nextFrame(video);
  }
  return { frame: await createImageBitmap(video), scale: video.videoWidth / window.innerWidth };
}

/** Whether the frame has the viewport's shape: its width and height scale by the same amount, give or take a pixel. */
function matchesViewport(video: HTMLVideoElement): boolean {
  if (video.videoWidth === 0 || video.videoHeight === 0) return false;
  const scale = video.videoWidth / window.innerWidth;
  return Math.abs(video.videoHeight / scale - window.innerHeight) <= 2;
}

/** Resolves on the video's next frame, or after a short wait: an unchanged tab sends none. */
function nextFrame(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 100);
    video.requestVideoFrameCallback(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}
