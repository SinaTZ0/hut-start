import {
  Maximize2Icon,
  Minimize2Icon,
  RotateCwIcon,
  SquareDashedMousePointerIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { cn } from "#/lib/utils";
import type { BoxState } from "#/orpc/studio/constants";
import { m } from "#/paraglide/messages";

import { useDeviceChoice } from "../devices";
import { TabCaptureError, useTabCapture } from "../hooks/use-tab-capture";
import type { PreviewState } from "../transcript-model";
import { CaptureOverlay } from "./capture-overlay";
import { DeviceControls, DeviceStage, fitDevice, useElementSize } from "./device-frame";
import { EditBorder, FirstPageGlow, usePageGlow } from "./page-glow";
import { PagePicker } from "./page-picker";

/*===== Preview Panel =====*/

/**
 * The site as it is in the request's box: its dev server, framed so it updates itself as the agent saves files (HMR).
 * Above it, one bar: the address field with the page picker (the dev server's state as a dot), the device (a phone's,
 * tablet's or desktop's size; the laptop's by default, scaled to the panel's width), Select area, Reload and Fill the
 * window. A compile error the dev server reports is shown over the page.
 *
 * Ported from the prototype (`../sdk-page-builder/src/routes/home/preview-panel.tsx`). Changed: the frame is sandboxed
 * without `allow-same-origin` (docs/studio.md → The Preview), so the agent's code runs with no origin of
 * its own and can't act with the admin's session; and there is no Open in a new tab, which would run that code
 * unsandboxed. The page's own language switch, in its header, shows it in English.
 *
 * While the request's first change is made, a ring of moving colour glows around the preview's edge and flares as the
 * turn ends; later turns that change files show a thin border of the same colours (`page-glow.tsx`).
 *
 * Select area captures the tab, lets the admin drag over a still of the screen, and hands the PNG to `onCapture` (the
 * message being written).
 *
 * A page's content the agent saves (`page-doc set`) is in the box's database, which HMR doesn't see: the preview
 * reloads after each save. A reload keeps the page the frame was on, which the page's script reports
 * (`spb-preview:location`, from the box's `skills/look/page-client.mjs`).
 *
 * The frame follows the agent: when it looks at another page (`agentPath`), the frame goes there, so a page it builds is
 * shown as it's made rather than the page the request started on. A page link in the chat moves it too (`shown`).
 */
export function PreviewPanel({
  url,
  state,
  blocked,
  submitted,
  preview,
  change,
  contentSaves,
  startPath,
  ownPaths: requestPaths,
  agentPath,
  shown,
  note,
  onCapture,
}: {
  /** The box's dev server through the gateway; null while the box isn't there. */
  url: string | null;
  state: BoxState;
  blocked: boolean;
  /** Submitted to the site: its box was stopped, and no message starts it again. */
  submitted: boolean;
  /** The dev server's state, from the box's events. */
  preview: PreviewState | null;
  /** What the newest turn is doing to the page (`pageChange`). */
  change: "creating" | "editing" | null;
  /** The content saves so far (`Transcript.contentSaves`); null until the history is in, so it doesn't reload then. */
  contentSaves: number | null;
  /** Where the frame starts: the page the request changes or copies, or the home page. */
  startPath: string;
  /** The request's pages, first in the page picker: a copy's new page and the page it changes or copies, if any. */
  ownPaths: (string | null | undefined)[];
  /** The page the agent last looked at (`Transcript.agentPath`); null until the history is in or it looks at one. */
  agentPath: string | null;
  /** A page a link in the chat asked for; a new object each click. */
  shown: { path: string; n: number } | null;
  /** A line about the page under the bar: a copy request's page while it's made, and until the agent builds on it. */
  note?: string;
  onCapture: (file: File) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const page = useFramePage({ frame, startPath, agentPath, shown });
  // The request's own pages, first in the picker: the one it was opened on and the one the agent last looked at.
  const ownPaths = [...new Set([...requestPaths, agentPath].filter((path) => path != null))];
  const choice = useDeviceChoice();
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const stageSize = useElementSize(stage);
  const layout = fitDevice({ device: choice.device, landscape: choice.landscape, stage: stageSize });
  const expanded = useExpanded();
  const glow = usePageGlow(change);
  const ready = url !== null && !blocked && state === "running" && preview !== null && preview.status !== "starting";
  // The frame is loaded once the dev server is up; until then it would show the gateway's error page.
  const [loaded, setLoaded] = useState(ready);
  if (ready && !loaded) setLoaded(true);
  // Stopped, gone or blocked while open: its dev server is gone until the box runs again.
  const gone = url === null || blocked || (state !== "running" && state !== "starting");
  if (gone && loaded) setLoaded(false);
  // The dev server came back (the box restarted): a fresh frame, since the old one may hold the gateway's error page
  // from while it was down.
  const [wasReady, setWasReady] = useState(ready);
  if (ready !== wasReady) {
    setWasReady(ready);
    if (ready && loaded) page.reload();
  }
  // The agent saved a page's content: a fresh frame shows it.
  const [seenSaves, setSeenSaves] = useState(contentSaves);
  if (contentSaves !== seenSaves) {
    setSeenSaves(contentSaves);
    if (seenSaves !== null && loaded) page.reload();
  }
  // The screen as it appears: what a capture is cropped to, and the overlay covers.
  const screen = useRef<HTMLDivElement>(null);
  const capture = usePreviewCapture({ loaded, screen, onCapture });

  return (
    <section
      aria-label={m.studio_preview()}
      data-expanded={expanded.on || undefined}
      className={cn("flex h-full flex-col", expanded.on && "fixed inset-0 z-50 bg-background")}
    >
      {/*------ Bar ------*/}
      {/* One row, like a browser's: the address with the page picker, the device, then Select area, Reload and Fill. */}
      <div className="flex h-12 shrink-0 items-center gap-1.5 border-b bg-card px-2">
        <h2 className="sr-only">{m.studio_preview()}</h2>
        {loaded && url !== null ? (
          <>
            <PagePicker
              current={page.current}
              own={ownPaths}
              status={<DevServerDot preview={preview} />}
              onPick={page.go}
            />
            <DeviceControls choice={choice} layout={layout} stage={stageSize} />
          </>
        ) : (
          state === "running" && !blocked && <DevServerDot preview={preview} />
        )}
        <div className="ms-auto flex shrink-0 gap-0.5 border-s ps-1.5">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={m.studio_preview_select()}
            title={capture.unavailable ?? m.studio_preview_select()}
            aria-pressed={capture.still !== null}
            disabled={capture.unavailable !== undefined}
            // Pressed again, it cancels.
            onClick={capture.still === null ? capture.begin : capture.cancel}
          >
            <SquareDashedMousePointerIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={m.studio_preview_reload()}
            title={m.studio_preview_reload()}
            disabled={!loaded}
            onClick={page.reload}
          >
            <RotateCwIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={expanded.on ? m.studio_preview_collapse() : m.studio_preview_expand()}
            title={expanded.on ? m.studio_preview_collapse_hint() : m.studio_preview_expand()}
            aria-pressed={expanded.on}
            onClick={expanded.toggle}
          >
            {expanded.on ? <Minimize2Icon /> : <Maximize2Icon />}
          </Button>
        </div>
      </div>

      {/*------ Note ------*/}
      {note && (
        <output className="block shrink-0 border-b bg-info-surface px-3 py-1.5 text-body-sm text-info">{note}</output>
      )}

      {/*------ Capture Error ------*/}
      {capture.error && (
        <p role="alert" className="shrink-0 border-b px-3 py-2 text-body-sm text-destructive">
          {capture.error}
        </p>
      )}

      {/*------ Page ------*/}
      {loaded && url !== null ? (
        <>
          <DeviceStage
            layout={layout}
            stageRef={setStage}
            screenRef={screen}
            overlay={
              <>
                <FirstPageGlow phase={glow.first} />
                <EditBorder phase={glow.edit} />
                {preview?.status === "error" && preview.error && <BuildError error={preview.error} />}
                {capture.still && (
                  <CaptureOverlay still={capture.still} onCapture={capture.attach} onCancel={capture.cancel} />
                )}
              </>
            }
          >
            <iframe
              ref={frame}
              key={page.key}
              title={m.studio_preview_frame()}
              src={new URL(page.path, url).href}
              // Scripts, forms and dialogs run, with no origin of their own: no cookies, no storage, and the API's
              // origin check refuses their calls to the site. No `allow-same-origin`, `allow-popups` or
              // `allow-top-navigation`: the agent's code can't act as the admin, open windows or move this tab.
              sandbox="allow-scripts allow-forms allow-modals"
              referrerPolicy="no-referrer"
              className="min-h-0 w-full flex-1 bg-white"
            />
          </DeviceStage>
        </>
      ) : (
        <div className="relative isolate flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
          {/* The first message may start the box: the glow starts here, behind the words, and carries on over the page. */}
          <FirstPageGlow phase={glow.first} className="-z-10" />
          {blocked || state === "failed" || state === "gone" || state === "unknown" ? (
            <p className="text-body-sm text-muted-foreground">{m.studio_preview_none()}</p>
          ) : state === "stopped" ? (
            <p className="text-body-sm text-muted-foreground">
              {submitted ? m.studio_preview_submitted() : m.studio_preview_stopped()}
            </p>
          ) : (
            <>
              <Spinner />
              <p className="text-body-sm text-muted-foreground">{m.studio_preview_waiting()}</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}

/*===== Frame Page =====*/

/**
 * The page the frame is sent to (`path`), and its `key`: each change mounts a fresh frame; `current` is where the frame
 * says it is (the address field), and `go` sends it to a page the admin picked. The frame starts on
 * `agentPath` or `startPath`, goes to `agentPath` each time the agent moves to another page, and to the page a link in
 * the chat asks for (`shown`). Reload opens the page the frame last said it's on (`spb-preview:location`).
 *
 * Where the frame says it is never changes `path`: an address that follows the frame would reload it on each move,
 * and a report from the page being left would send it back there. A fresh frame is a new window, so the page it
 * replaced can't report into it. Only a path is taken, so a report can't point the frame at another site.
 */
function useFramePage({
  frame,
  startPath,
  agentPath,
  shown,
}: {
  frame: RefObject<HTMLIFrameElement | null>;
  startPath: string;
  agentPath: string | null;
  shown: { path: string; n: number } | null;
}) {
  const [page, setPage] = useState({ path: agentPath ?? startPath, key: 0 });
  const [location, setLocation] = useState<string | null>(null);
  const go = (path: string) => {
    setLocation(null);
    setPage((last) => ({ path, key: last.key + 1 }));
  };
  // Only a change moves the frame, so the admin can browse elsewhere while the agent keeps to one page.
  const [followed, setFollowed] = useState(agentPath);
  if (agentPath !== followed) {
    setFollowed(agentPath);
    if (agentPath !== null) go(agentPath);
  }
  const [clicked, setClicked] = useState(shown);
  if (shown !== clicked) {
    setClicked(shown);
    if (shown !== null) go(shown.path);
  }
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source === null || event.source !== frame.current?.contentWindow) return;
      const data = (event.data ?? {}) as { type?: unknown; path?: unknown };
      if (data.type !== "spb-preview:location" || typeof data.path !== "string") return;
      if (data.path.startsWith("/") && !data.path.startsWith("//")) setLocation(data.path);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [frame]);
  return { ...page, current: location ?? page.path, go, reload: () => go(location ?? page.path) };
}

/*===== Preview Capture =====*/

/**
 * Select area: captures the tab (`useTabCapture`), crops the frame to the `screen`, and shows that still in the overlay
 * to select from; the selection goes to `onCapture`.
 *
 * `unavailable` says why the button is off: nothing to capture yet, or a browser that can't capture the tab.
 */
function usePreviewCapture({
  loaded,
  screen,
  onCapture,
}: {
  loaded: boolean;
  screen: RefObject<HTMLDivElement | null>;
  onCapture: (file: File) => void;
}) {
  const tab = useTabCapture();
  const [still, setStill] = useState<ImageBitmap | null>(null);
  const [error, setError] = useState<string>();

  const unavailable = !loaded
    ? m.studio_preview_select_none()
    : !tab.supported
      ? m.studio_preview_select_unsupported()
      : undefined;
  // Gone with the page (the box stopped): there is nothing left to select from.
  if (still !== null && !loaded) setStill(null);

  // A still's pixels are freed when it is replaced or closed, and with the panel.
  useEffect(() => () => still?.close(), [still]);
  const close = () => setStill(null);

  /** Called from the button's click: `grab()` may need to ask to share the tab, which needs the click. */
  const begin = () => {
    setError(undefined);
    void tab
      .grab()
      .then(async (grabbed) => {
        if (grabbed === null || screen.current === null) return grabbed?.frame.close();
        const { frame, scale } = grabbed;
        // The screen in the frame's pixels, kept inside it.
        const rect = screen.current.getBoundingClientRect();
        const x = Math.max(0, Math.round(rect.left * scale));
        const y = Math.max(0, Math.round(rect.top * scale));
        const width = Math.min(Math.round(rect.width * scale), frame.width - x);
        const height = Math.min(Math.round(rect.height * scale), frame.height - y);
        const cropped = await createImageBitmap(frame, x, y, width, height);
        frame.close();
        setStill(cropped);
      })
      .catch((caught: unknown) => {
        setError(caught instanceof TabCaptureError ? caught.message : m.studio_preview_capture_failed());
      });
  };

  const attach = (file: File) => {
    close();
    onCapture(file);
  };

  return { still, error, unavailable, begin, cancel: close, attach };
}

/*===== Dev Server Dot =====*/

/** The box's dev server as a dot before the address, its state in words for the pointer and screen readers. */
function DevServerDot({ preview }: { preview: PreviewState | null }) {
  if (preview === null || preview.status === "starting") {
    return (
      <span className="shrink-0 text-info" title={m.studio_preview_starting()}>
        <Spinner />
        <span className="sr-only">{m.studio_preview_starting()}</span>
      </span>
    );
  }
  const error = preview.status === "error";
  const label = error ? m.studio_preview_build_error() : m.studio_preview_live();
  return (
    <span title={label} className={cn("size-2 shrink-0 rounded-full", error ? "bg-destructive" : "bg-success")}>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/*===== Build Error =====*/

/** The dev server's compile error over the page; it goes away once the file is fixed. */
function BuildError({ error }: { error: string }) {
  return (
    <div
      role="alert"
      className="pointer-events-auto absolute inset-x-0 bottom-0 max-h-1/2 overflow-auto border-t bg-background p-4"
    >
      <p className="mb-2 flex items-center gap-2 text-body-sm font-semibold text-destructive">
        <TriangleAlertIcon aria-hidden className="size-4" />
        {m.studio_preview_build_error_title()}
      </p>
      <pre dir="ltr" className="text-start font-mono text-caption whitespace-pre-wrap">
        {error}
      </pre>
    </div>
  );
}

/*===== Expanded =====*/

/** Whether the panel fills the browser window; Escape leaves it. Only a class changes, so the frame doesn't reload. */
function useExpanded() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (!on) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) setOn(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [on]);

  return { on, toggle: () => setOn((value) => !value) };
}
