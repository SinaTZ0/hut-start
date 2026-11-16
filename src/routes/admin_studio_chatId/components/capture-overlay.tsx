import { type CSSProperties, type PointerEvent, useEffect, useId, useRef, useState } from "react";

import { cn } from "#/lib/utils";
import { m } from "#/paraglide/messages";

/*===== Capture Overlay =====*/
// Ported from the prototype (`../sdk-page-builder/src/routes/home/capture-overlay.tsx`). The selection is measured in
// physical pixels from the overlay's left edge (the still's), so its box is placed with physical `left`, in both
// directions.

/** A drag shorter than this, in CSS pixels, is a click: it takes the whole preview. */
const MIN_DRAG = 4;

/** How dark the area outside the selection gets. */
const DIM = "rgb(0 0 0 / 0.45)";

type Point = { x: number; y: number };
type Box = { x: number; y: number; width: number; height: number };

/**
 * Lies over the preview with `still`, a capture of it, dimmed: the area dragged over shows undimmed, with its size, and
 * releasing it hands that part of the still to `onCapture` as a PNG. A click, or Enter, takes the whole preview; Esc or
 * a right-click cancels. The still keeps the page from moving under the selection (an animation, a carousel).
 *
 * `still` is in the tab's own pixels, so the PNG is as sharp as the screen showed it.
 */
export function CaptureOverlay({
  still,
  onCapture,
  onCancel,
}: {
  still: ImageBitmap;
  onCapture: (file: File) => void;
  onCancel: () => void;
}) {
  const overlay = useRef<HTMLButtonElement>(null);
  const hint = useId();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drag, setDrag] = useState<{ start: Point; end: Point } | null>(null);
  const box = drag && boxOf(drag);

  // Focused, so a screen reader reads the hint, and Enter and Esc reach it.
  useEffect(() => overlay.current?.focus(), []);

  /*------ Drawing ------*/

  // The still, dimmed but for the selection. Drawn rather than laid over with CSS, so the dim has a hole in it.
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    const rect = overlay.current?.getBoundingClientRect();
    if (!context || !rect) return;
    context.drawImage(still, 0, 0);
    context.fillStyle = DIM;
    context.fillRect(0, 0, still.width, still.height);
    if (drag === null) return;
    const area = toStill({ box: boxOf(drag), rect, still });
    context.drawImage(still, area.x, area.y, area.width, area.height, area.x, area.y, area.width, area.height);
  }, [still, drag]);

  /*------ Capture ------*/

  /** Crops `selected` (CSS pixels in the overlay; `null` for all of it) out of the still. */
  const capture = async (selected: Box | null) => {
    const rect = overlay.current?.getBoundingClientRect();
    if (!rect) return;
    const area = toStill({ box: selected ?? { x: 0, y: 0, width: rect.width, height: rect.height }, rect, still });
    const crop = new OffscreenCanvas(area.width, area.height);
    crop.getContext("2d")?.drawImage(still, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
    const blob = await crop.convertToBlob({ type: "image/png" });
    onCapture(new File([blob], fileName(), { type: "image/png" }));
  };

  return (
    // A button: pressing it (Enter, or a click) takes the whole preview, and a drag over it selects part. Captures are
    // made on the pointer's release rather than on `click`, so one never fires both; Enter's `click` is prevented.
    <button
      ref={overlay}
      type="button"
      aria-label={m.studio_capture_label()}
      aria-describedby={hint}
      className="pointer-events-auto absolute inset-0 z-10 block cursor-crosshair touch-none overflow-hidden p-0 text-start outline-none select-none"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onCancel();
        } else if (event.key === "Enter") {
          event.preventDefault();
          void capture(null);
        }
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        // Moves and the release still arrive when the pointer leaves the overlay, or the window.
        event.currentTarget.setPointerCapture(event.pointerId);
        const point = pointIn(event);
        setDrag({ start: point, end: point });
      }}
      onPointerMove={(event) => {
        if (drag !== null) setDrag({ start: drag.start, end: pointIn(event) });
      }}
      onPointerUp={(event) => {
        if (drag === null) return;
        const selected = boxOf({ start: drag.start, end: pointIn(event) });
        setDrag(null);
        void capture(selected.width < MIN_DRAG && selected.height < MIN_DRAG ? null : selected);
      }}
      onPointerCancel={() => setDrag(null)}
    >
      {/*------ Still ------*/}
      <canvas ref={canvas} width={still.width} height={still.height} className="absolute inset-0 block size-full" />

      {/*------ Selection ------*/}
      {box !== null && (
        <span
          className="absolute top-(--box-y) left-(--box-x) h-(--box-height) w-(--box-width) outline-1 outline-white"
          style={
            {
              "--box-x": `${box.x}px`,
              "--box-y": `${box.y}px`,
              "--box-width": `${box.width}px`,
              "--box-height": `${box.height}px`,
            } as CSSProperties
          }
        >
          <span
            // Above the box, or inside it when the box starts at the top edge, where above would be cut off.
            className={cn(
              "absolute left-0 rounded-sm bg-black/70 px-1.5 py-0.5 text-caption whitespace-nowrap text-white tabular-nums",
              box.y < 28 ? "top-1 ms-1" : "-top-6",
            )}
          >
            {m.studio_device_size({ width: Math.round(box.width), height: Math.round(box.height) })}
          </span>
        </span>
      )}

      {/*------ Hint ------*/}
      <span
        id={hint}
        className={cn(
          "pointer-events-none absolute top-3 left-1/2 w-max max-w-9/10 -translate-x-1/2 rounded-md bg-black/70 px-3 py-1.5 text-center text-body-sm text-white",
          box !== null && "hidden",
        )}
      >
        {m.studio_capture_hint()}
      </span>
    </button>
  );
}

/*===== Helpers =====*/

/** The pointer's position in the element handling the event, kept inside it. */
function pointIn(event: PointerEvent<HTMLElement>): Point {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: Math.min(Math.max(event.clientX - rect.left, 0), rect.width),
    y: Math.min(Math.max(event.clientY - rect.top, 0), rect.height),
  };
}

/** The box between two corners, whichever way the drag went. */
function boxOf({ start, end }: { start: Point; end: Point }): Box {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

/**
 * `box` (CSS pixels in the overlay, sized `rect`) in the still's pixels: whole, at least one, and inside the still.
 * Scaled per axis: the still is stretched over the overlay, which may have been resized since (the "sharing" bar).
 */
function toStill({ box, rect, still }: { box: Box; rect: DOMRect; still: ImageBitmap }): Box {
  const scaleX = still.width / rect.width;
  const scaleY = still.height / rect.height;
  const x = Math.min(Math.round(box.x * scaleX), still.width - 1);
  const y = Math.min(Math.round(box.y * scaleY), still.height - 1);
  return {
    x,
    y,
    width: Math.max(1, Math.min(Math.round(box.width * scaleX), still.width - x)),
    height: Math.max(1, Math.min(Math.round(box.height * scaleY), still.height - y)),
  };
}

/** `preview-14-03-22.png`: the local time it was taken, so several captures in one message tell apart. */
function fileName(): string {
  const time = new Date().toTimeString().slice(0, 8).replaceAll(":", "-");
  return `preview-${time}.png`;
}
