import { client } from "#/orpc/client";
import { LOOK_LIMITS, type LookReport, type LookResult } from "#/orpc/studio/contract";

/*===== look --person =====*/
// Ported from the prototype (`../sdk-page-builder/src/routes/home/person-look.ts`). The agent's `look --person`
// (tools/agent-supervisor/box/skills/look) asks for the page as the admin's browser shows it: a second opinion when the
// box's own browser can't reach a site the admin can (some image hosts and font services are blocked where the box
// runs). The request comes as a live `look.request` event to every open tab of the request; this tab opens the page in
// a frame out of sight, at the device's width, and the page's own script (`page-client.mjs`, added by
// `vite-plugins/person-look.ts` in the box) scrolls through it and draws it. The answer goes back through the server to
// the box.
//
// The frame is sandboxed like the preview, without `allow-same-origin` (docs/studio.md → The Preview): the page has no origin
// of its own, so its messages come from `null` and are told apart by the frame's window alone. What goes to it (draw,
// at what size) isn't secret, so it's sent to any origin.

/** A `look.request` event's data. */
export type LookRequest = { id: string; device: keyof typeof DEVICES; path: string; at?: string };

// As `look.mjs`, so a `--person` answer lines up with the sandbox's own screenshots.
const DEVICES = {
  desktop: { width: 1280, height: 800, scale: 1 },
  tablet: { width: 820, height: 1180, scale: 1 },
  phone: { width: 390, height: 844, scale: 2 },
};

/** How long the page may take to load in the frame (a cold dev server compiles it first). */
const READY_TIMEOUT_MS = 25_000;
/**
 * How long scrolling through and drawing it may take: a phone's six slices of /offices/central-lab took 39 s (2026-11-16).
 * The box waits 160 seconds for the whole answer (`LOOK_TIMEOUT_MS` in the bridge).
 */
const DRAW_TIMEOUT_MS = 120_000;

/** The frame's name: the page's script acts only in a frame of this name. */
const FRAME_NAME = "spb-look";

/** One drawing at a time in this tab: the bridge asks for one at a time, too. */
let drawing = false;

/** The request in a `look.request` event's data, or `null` when it isn't one. */
export function readLookRequest(data: unknown): LookRequest | null {
  const value = (data ?? {}) as Record<string, unknown>;
  if (typeof value.id !== "string" || typeof value.path !== "string") return null;
  if (value.device !== "desktop" && value.device !== "tablet" && value.device !== "phone") return null;
  return {
    id: value.id,
    device: value.device,
    path: value.path,
    at: typeof value.at === "string" ? value.at : undefined,
  };
}

/**
 * Draws the page for `request` in this tab and sends the result (or why there's none) to the box. Never throws: a
 * failure is the answer.
 */
export async function answerLookRequest({
  chatId,
  previewUrl,
  request,
}: {
  chatId: string;
  /** The request's preview (its box's dev server through the gateway); null while the box isn't there. */
  previewUrl: string | null;
  request: LookRequest;
}) {
  const send = (result: LookResult) =>
    client.studio.lookResult({ id: chatId, lookId: request.id, result }).catch(() => {
      // The box gave up, or another tab answered first: nothing more to do.
    });

  // A background tab gets no animation frames and slowed timers: what animates in would be drawn half-way or not at
  // all. Saying so at once beats a wrong picture.
  if (document.hidden) {
    return send({
      error: "The person's chat tab is in the background, where the browser pauses the page's animations.",
    });
  }
  if (!previewUrl) return send({ error: "The request's preview isn't up in the person's browser yet." });
  if (drawing) return send({ error: "The person's browser is still drawing the page for the previous look." });

  drawing = true;
  try {
    await send(await drawInFrame({ previewUrl, request }));
  } catch (error) {
    await send({ error: error instanceof Error ? error.message : "The person's browser couldn't draw the page." });
  } finally {
    drawing = false;
  }
}

/*===== Steps =====*/

/** Opens the page in a frame out of sight, has its script draw it, and closes the frame. */
async function drawInFrame({ previewUrl, request }: { previewUrl: string; request: LookRequest }): Promise<LookResult> {
  const device = DEVICES[request.device];
  const frame = document.createElement("iframe");
  frame.name = FRAME_NAME;
  // As the preview: scripts only, no origin of its own.
  frame.setAttribute("sandbox", "allow-scripts");
  frame.referrerPolicy = "no-referrer";
  frame.src = new URL(request.path, previewUrl).href;
  frame.tabIndex = -1;
  frame.setAttribute("aria-hidden", "true");
  // In the window and not `visibility: hidden`: Chrome stops animating frames out of view, and scroll-triggered
  // animations need the page's viewport to be on screen. See-through and behind everything instead.
  Object.assign(frame.style, {
    position: "fixed",
    left: "0",
    top: "0",
    width: `${device.width}px`,
    height: `${device.height}px`,
    border: "0",
    opacity: "0",
    pointerEvents: "none",
    zIndex: "-1",
  });

  const ready = nextMessage({
    frame,
    timeoutMs: READY_TIMEOUT_MS,
    matches: (data) => data.type === "spb-look:ready",
  });
  document.body.append(frame);
  try {
    await ready.catch(() => {
      // No answer at all: a page from before this existed (its sandbox needs a restart), or one that didn't load.
      throw new Error(
        "The page didn't load in the person's browser, or its sandbox needs a restart for look --person.",
      );
    });
    const drawn = nextMessage({
      frame,
      timeoutMs: DRAW_TIMEOUT_MS,
      matches: (data) => data.type === "spb-look:result" && data.id === request.id,
    });
    frame.contentWindow?.postMessage(
      { type: "spb-look:capture", id: request.id, at: request.at, viewportHeight: device.height, scale: device.scale },
      "*",
    );
    const data = await drawn.catch(() => {
      throw new Error("The person's browser took too long to draw the page.");
    });
    return readDrawing(data);
  } finally {
    frame.remove();
  }
}

/**
 * The frame's next message that `matches`, from the page in it and nothing else (its origin is `null`, so its window
 * is what tells it apart).
 * @throws when none comes within `timeoutMs`.
 */
function nextMessage({
  frame,
  timeoutMs,
  matches,
}: {
  frame: HTMLIFrameElement;
  timeoutMs: number;
  matches: (data: Record<string, unknown>) => boolean;
}): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return;
      const data = (event.data ?? {}) as Record<string, unknown>;
      if (!matches(data)) return;
      done();
      resolve(data);
    };
    const timer = setTimeout(() => {
      done();
      reject(new Error("timed out"));
    }, timeoutMs);
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
    };
    window.addEventListener("message", onMessage);
  });
}

/**
 * The page script's answer as the server takes it: PNG files, and the report cut to the server's limits. The slices
 * past `LOOK_LIMITS` (their number, or all of them together) are left out, and the notes say so.
 */
function readDrawing(data: Record<string, unknown>): LookResult {
  if (typeof data.error === "string") return { error: data.error.slice(0, 500) };
  const drawn = (Array.isArray(data.shots) ? data.shots : []).flatMap(
    (shot: { label?: unknown; blob?: unknown }, index) =>
      shot.blob instanceof Blob && typeof shot.label === "string"
        ? [
            {
              label: shot.label.slice(0, 200),
              file: new File([shot.blob], `look-${index + 1}.png`, { type: "image/png" }),
            },
          ]
        : [],
  );
  const shots: typeof drawn = [];
  let total = 0;
  for (const shot of drawn) {
    if (shots.length === LOOK_LIMITS.maxShots || shot.file.size > LOOK_LIMITS.maxShotBytes) break;
    if (total + shot.file.size > LOOK_LIMITS.maxBytes) break;
    total += shot.file.size;
    shots.push(shot);
  }
  const report = (data.report ?? {}) as Partial<Record<keyof LookReport, unknown>>;
  const notes = cutList(report.notes);
  if (shots.length < drawn.length) {
    notes.push(
      `${drawn.length - shots.length} of ${drawn.length} slices were too large to send; use --at for the rest`,
    );
  }
  return {
    shots,
    report: {
      title: cutText(report.title, 300),
      width: Number(report.width) || 0,
      height: Number(report.height) || 0,
      userAgent: cutText(report.userAgent, 500),
      brokenImages: cutList(report.brokenImages),
      failedLoads: cutList(report.failedLoads),
      consoleErrors: cutList(report.consoleErrors),
      notes: notes.slice(0, 50),
    },
  };
}

/** A string cut to `max` characters, `""` when it isn't one. */
function cutText(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

/** The strings of a list, as many and as long as the server takes. */
function cutList(value: unknown): string[] {
  return (Array.isArray(value) ? value : [])
    .filter((entry): entry is string => typeof entry === "string")
    .slice(0, 50)
    .map((entry) => entry.slice(0, 600));
}
