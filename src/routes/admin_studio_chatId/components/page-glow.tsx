import { useEffect, useState } from "react";

import { cn } from "#/lib/utils";

import type { Transcript } from "../transcript-model";

/*===== Page Glow =====*/
// Ported from the prototype (`../sdk-page-builder/src/routes/home/page-glow.tsx`); the CSS is `glow-ring` and the
// `glow-*` animations in `src/styles.css`.

/*------ Page Change ------*/

/** The tools that change a file of the page (`summarize` in transcript-model.ts names the same ones). */
const WRITING_TOOLS = new Set(["write", "edit", "str_replace_editor"]);

/**
 * What the newest turn is doing to the page, from the chat's transcript and whether a turn is `running` (counting a
 * message sent but not yet in the box's events):
 * - `creating`: no earlier turn of the request changed a file, and a turn is running, from the moment the message is
 *   sent (in the prototype, a chat's first page; here, the request's first change);
 * - `editing`: there is a page, and the running turn has started writing or editing its files;
 * - `null`: neither.
 */
export function pageChange({
  transcript,
  running,
  pending,
}: {
  transcript: Transcript;
  running: boolean;
  /** A message sent but not yet a turn: the turn it starts is the newest. */
  pending: boolean;
}): "creating" | "editing" | null {
  if (!running) return null;
  // The running turn, and the turns before it. A sent message's turn isn't in the transcript yet.
  const current = pending ? undefined : transcript.turns.at(-1);
  const earlier = pending ? transcript.turns : transcript.turns.slice(0, -1);
  if (!earlier.some((turn) => (turn.files?.length ?? 0) > 0)) return "creating";
  const writes = current?.items.some((item) => item.kind === "step" && WRITING_TOOLS.has(item.tool));
  return writes ? "editing" : null;
}

/*------ Phase ------*/

/**
 * Where a glow is:
 * - `writing`: the page is being changed;
 * - `landing`: the change has just ended, while the glow fades;
 * - `idle`: nothing to show.
 */
export type GlowPhase = "idle" | "writing" | "landing";

/** How long the first page's glow takes to fade once its turn ends (`--animate-glow-out`). */
const FIRST_LANDING_MS = 900;
/** How long the edit border takes to fade (`--animate-ring-out`). */
const EDIT_LANDING_MS = 600;

/**
 * The two glows, from what the newest turn is doing to the page (`pageChange`):
 * - `first`: a ring with a soft glow while a chat's first page is made, flaring as its turn ends;
 * - `edit`: a thin border while a later turn changes the page, fading as it ends.
 */
export function usePageGlow(change: "creating" | "editing" | null) {
  const first = useGlowPhase({ active: change === "creating", landingMs: FIRST_LANDING_MS });
  const edit = useGlowPhase({ active: change === "editing", landingMs: EDIT_LANDING_MS });
  return { first, edit };
}

/**
 * `writing` while `active`, then `landing` for `landingMs`. Worked out during render, so the frame where it changes
 * already shows the new phase.
 */
function useGlowPhase({ active, landingMs }: { active: boolean; landingMs: number }): GlowPhase {
  const [phase, setPhase] = useState<GlowPhase>("idle");
  const next: GlowPhase = active ? "writing" : phase === "writing" ? "landing" : phase;
  if (next !== phase) setPhase(next);

  useEffect(() => {
    if (phase !== "landing") return;
    const timer = setTimeout(() => setPhase("idle"), landingMs);
    return () => clearTimeout(timer);
  }, [phase, landingMs]);

  return next;
}

/*------ Ring ------*/

/** The ring (`glow-ring` in styles.css): its padding is the band's width. */
const RING = "absolute inset-0 rounded-(--screen-radius) glow-ring animate-glow-spin motion-reduce:animate-none";

/** Fills its positioned parent and lets the pointer through, rounded to the device's screen (`DeviceStage`). */
const LAYER = "pointer-events-none absolute inset-0 overflow-hidden rounded-(--screen-radius)";

/*------ First Page Glow ------*/

/** A ring of moving colour around the preview's edge while a chat's first page is made, with a soft glow inside it. */
export function FirstPageGlow({ phase, className }: { phase: GlowPhase; className?: string }) {
  if (phase === "idle") return null;

  return (
    <div aria-hidden className={cn(LAYER, phase === "writing" ? "animate-glow-in" : "animate-glow-out", className)}>
      {/* The glow is the same ring, wider and blurred by a wrapper: a mask applies after the element's own filter. */}
      <div className="absolute inset-0 opacity-80 blur-xl">
        <div className={cn(RING, "p-5")} />
      </div>
      <div className={cn(RING, "p-0.75")} />
    </div>
  );
}

/*------ Edit Border ------*/

/** The same moving colour as a thin border, no glow, while a later change is made to the page; it fades as it ends. */
export function EditBorder({ phase }: { phase: GlowPhase }) {
  if (phase === "idle") return null;

  return (
    <div aria-hidden className={cn(LAYER, phase === "writing" ? "animate-glow-in" : "animate-ring-out")}>
      <div className={cn(RING, "p-1")} />
    </div>
  );
}
