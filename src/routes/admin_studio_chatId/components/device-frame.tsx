import { ChevronDownIcon, LaptopIcon, RotateCcwSquareIcon, SmartphoneIcon, TabletIcon } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, type ReactNode, type Ref, useEffect, useState } from "react";

import { Button } from "#/components/primitive/button/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/primitive/dropdown-menu/dropdown-menu";
import { Input } from "#/components/primitive/input/input";
import { cn } from "#/lib/utils";
import { m } from "#/paraglide/messages";

import {
  clampCustom,
  CUSTOM_ID,
  CUSTOM_MAX,
  CUSTOM_MIN,
  DEVICES,
  type Device,
  type DeviceKind,
  KIND_DEFAULTS,
  type useDeviceChoice,
} from "../devices";

/*===== Device Frame =====*/
// Ported from the prototype (`../sdk-page-builder/src/routes/home/device-frame.tsx`).

/*------ Fit ------*/

/** Room left around a phone or tablet in the panel, in CSS pixels. A desktop's window takes the panel's whole width. */
const STAGE_PADDING = 24;

/** How each kind of device is drawn, in the device's own CSS pixels: the bezel around the screen and the corners. */
const SHAPES: Record<DeviceKind, { bezel: number; outerRadius: number; screenRadius: number }> = {
  phone: { bezel: 12, outerRadius: 48, screenRadius: 36 },
  tablet: { bezel: 16, outerRadius: 32, screenRadius: 16 },
  // A window across the panel: no bezel, no corners.
  desktop: { bezel: 0, outerRadius: 0, screenRadius: 0 },
  custom: { bezel: 0, outerRadius: 8, screenRadius: 8 },
};

/** A device laid out in the panel: its screen at its real size, the whole device scaled down to fit. */
export type DeviceLayout = {
  device: Device;
  /** The screen, in the device's CSS pixels: what the page is laid out in. */
  width: number;
  height: number;
  /** At most 1: devices are shrunk to fit, never enlarged. */
  scale: number;
};

type Size = { width: number; height: number };

/**
 * Lays `device` out in a panel of `stage`'s size; `null` for Responsive, where the page fills the panel. A desktop is
 * fitted to the panel's width only, and its window is as tall as the panel lets it be at that scale: the page is laid
 * out at the desktop's width, and the admin sees as much of it as fits. Phones, tablets and Custom keep their size.
 */
export function fitDevice({
  device,
  landscape,
  stage,
}: {
  device: Device | null;
  landscape: boolean;
  stage: Size;
}): DeviceLayout | null {
  if (device === null) return null;
  const [width, height] = landscape ? [device.height, device.width] : [device.width, device.height];
  if (device.kind === "desktop") {
    const scale = Math.max(Math.min(1, stage.width / width), 0.05);
    return { device, width, height: Math.max(1, Math.floor(stage.height / scale)), scale };
  }
  const { bezel } = SHAPES[device.kind];
  const scale = Math.min(
    1,
    (stage.width - 2 * STAGE_PADDING) / (width + 2 * bezel),
    (stage.height - 2 * STAGE_PADDING) / (height + 2 * bezel),
  );
  // Before the panel is measured (or squeezed to nothing), a sliver rather than a negative size.
  return { device, width, height, scale: Math.max(scale, 0.05) };
}

/** The size of `element`, kept up to date as the panel is resized; zero until it is shown. */
export function useElementSize(element: HTMLElement | null): Size {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useEffect(() => {
    if (element === null) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return size;
}

/** A device's name as the bar and the menu show it. */
function deviceName(device: Device | null): string {
  if (device === null) return m.studio_device_responsive();
  return device.kind === "custom" ? m.studio_device_custom() : device.name;
}

/*===== Device Stage =====*/

/**
 * Shows `children` (the page's frame) on the device `layout` lays out: in a phone's or tablet's bezel, or a window for a
 * desktop, centred on the panel and scaled to fit it. Responsive (`layout` null) fills the panel.
 *
 * The elements stay the same whichever device is shown, so the frame is never mounted again: the page is resized, as a
 * window is, and keeps running.
 *
 * `screenRef` is the screen's box as it appears, scaled: what Select area crops the tab's capture to. `overlay` (the
 * glows, the compile error, the capture overlay) lies over it.
 *
 * The device is scaled from its start corner (top right in Persian), which `start-0` and the origin keep together.
 */
export function DeviceStage({
  layout,
  stageRef,
  screenRef,
  overlay,
  children,
}: {
  layout: DeviceLayout | null;
  stageRef: Ref<HTMLDivElement>;
  screenRef?: Ref<HTMLDivElement>;
  overlay: ReactNode;
  children: ReactNode;
}) {
  const shape = layout && SHAPES[layout.device.kind];
  const vars = layout &&
    shape && {
      "--scale": layout.scale,
      "--bezel": `${shape.bezel}px`,
      "--outer-radius": `${shape.outerRadius}px`,
      "--screen-radius": `${shape.screenRadius}px`,
      "--outer-width": `${layout.width + 2 * shape.bezel}px`,
      "--outer-height": `${layout.height + 2 * shape.bezel}px`,
      "--fit-width": `${(layout.width + 2 * shape.bezel) * layout.scale}px`,
      "--fit-height": `${(layout.height + 2 * shape.bezel) * layout.scale}px`,
      "--screen-inset": `${shape.bezel * layout.scale}px`,
      "--screen-width": `${layout.width * layout.scale}px`,
      "--screen-height": `${layout.height * layout.scale}px`,
    };

  return (
    <div
      ref={stageRef}
      className={cn(
        "relative flex min-h-0 flex-1 flex-col",
        layout && "items-center justify-center overflow-hidden bg-device-stage",
      )}
    >
      {/*------ Fitted Box ------*/}
      {/* The device's size once scaled: what it takes up in the panel, so it can be centred. */}
      <div
        className={
          layout ? "relative h-(--fit-height) w-(--fit-width) shrink-0" : "relative flex min-h-0 flex-1 flex-col"
        }
        style={(vars ?? undefined) as CSSProperties | undefined}
      >
        {/*------ Device ------*/}
        {/* At its real size, scaled from its start corner, so the page inside is laid out at the device's width. */}
        <div
          className={cn(
            "flex min-h-0 flex-col",
            layout === null
              ? "flex-1"
              : "absolute start-0 top-0 h-(--outer-height) w-(--outer-width) origin-top-left scale-(--scale) rounded-(--outer-radius) p-(--bezel) shadow-md ring-1 ring-device-edge rtl:origin-top-right",
            layout && layout.device.kind !== "desktop" && "bg-device",
          )}
        >
          {/*------ Screen ------*/}
          <div
            className={cn(
              "flex min-h-0 flex-1 flex-col",
              layout && "overflow-hidden rounded-(--screen-radius) bg-background",
            )}
          >
            {children}
          </div>
        </div>

        {/*------ Screen Box ------*/}
        {/* Where the screen appears, unscaled. Lets the pointer through to the page, but for the overlay. */}
        <div
          ref={screenRef}
          className={
            layout
              ? "pointer-events-none absolute start-(--screen-inset) top-(--screen-inset) h-(--screen-height) w-(--screen-width)"
              : "pointer-events-none absolute inset-0"
          }
        >
          {overlay}
        </div>
      </div>
    </div>
  );
}

/*===== Device Controls =====*/

const KINDS: { kind: keyof typeof KIND_DEFAULTS; label: () => string; icon: typeof SmartphoneIcon }[] = [
  { kind: "phone", label: m.studio_device_phone, icon: SmartphoneIcon },
  { kind: "tablet", label: m.studio_device_tablet, icon: TabletIcon },
  { kind: "desktop", label: m.studio_device_desktop, icon: LaptopIcon },
];

const GROUPS: { kind: DeviceKind; label: () => string }[] = [
  { kind: "phone", label: m.studio_device_phones },
  { kind: "tablet", label: m.studio_device_tablets },
  { kind: "desktop", label: m.studio_device_desktops },
];

/** The menu's value for Responsive, which has no device. */
const RESPONSIVE = "responsive";

/**
 * Picks the device the preview shows, like Chrome's device toolbar: Phone, Tablet and Desktop buttons (pressed again,
 * back to Responsive), rotate, a menu of every device, and the size the page is laid out at with the zoom it is shown
 * at. `stage` is the panel's size, shown for Responsive. Custom shows its width and height as fields to type in, and
 * rotate swaps them. Placed in the preview's bar, which lays them out.
 *
 * The buttons first and rotate always there: a bar that moved them would shift them under the pointer as the device's
 * name and size change.
 */
export function DeviceControls({
  choice,
  layout,
  stage,
}: {
  choice: ReturnType<typeof useDeviceChoice>;
  layout: DeviceLayout | null;
  stage: Size;
}) {
  const { device } = choice;
  const custom = device?.kind === "custom" ? device : null;
  // Custom's size is in its fields: only the zoom is left to show.
  const size = custom
    ? null
    : layout
      ? { width: layout.width, height: layout.height }
      : { width: Math.round(stage.width), height: Math.round(stage.height) };
  const zoom = layout ? Math.round(layout.scale * 100) : null;

  return (
    <>
      {/*------ Kinds ------*/}
      <div className="flex shrink-0 gap-0.5">
        {KINDS.map(({ kind, label, icon: Icon }) => {
          const pressed = device?.kind === kind;
          return (
            <Button
              key={kind}
              variant={pressed ? "outline" : "ghost"}
              size="icon-xs"
              aria-label={label()}
              title={pressed ? m.studio_device_pressed({ label: label() }) : label()}
              aria-pressed={pressed}
              onClick={() => choice.pick(pressed ? null : KIND_DEFAULTS[kind])}
            >
              <Icon />
            </Button>
          );
        })}
      </div>

      {/*------ Rotate ------*/}
      <Button
        variant={choice.landscape ? "outline" : "ghost"}
        size="icon-xs"
        aria-label={m.studio_device_rotate()}
        title={
          device === null
            ? m.studio_device_rotate_none()
            : custom
              ? m.studio_device_swap()
              : choice.landscape
                ? m.studio_device_upright()
                : m.studio_device_sideways()
        }
        aria-pressed={choice.landscape}
        disabled={device === null}
        onClick={choice.rotate}
      >
        <RotateCcwSquareIcon />
      </Button>

      {/*------ Device Menu ------*/}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="xs" aria-label={m.studio_device_menu({ name: deviceName(device) })} />}
        >
          {deviceName(device)}
          <ChevronDownIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-80">
          <DropdownMenuRadioGroup
            value={device?.id ?? RESPONSIVE}
            onValueChange={(value) => {
              if (value === RESPONSIVE) choice.pick(null);
              else if (value === CUSTOM_ID || DEVICES.some((option) => option.id === value)) {
                choice.pick(value as string);
              }
            }}
          >
            <DropdownMenuRadioItem value={RESPONSIVE} closeOnClick>
              <span className="flex min-w-0 flex-col">
                <span>{m.studio_device_responsive()}</span>
                <span className="text-caption text-muted-foreground">{m.studio_device_responsive_detail()}</span>
              </span>
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value={CUSTOM_ID} closeOnClick>
              <span className="flex min-w-0 flex-col">
                <span>{m.studio_device_custom()}</span>
                <span className="text-caption text-muted-foreground">{m.studio_device_custom_detail()}</span>
              </span>
            </DropdownMenuRadioItem>
            {GROUPS.map(({ kind, label }) => (
              <DropdownMenuGroup key={kind}>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>{label()}</DropdownMenuLabel>
                {DEVICES.filter((option) => option.kind === kind).map((option) => (
                  <DropdownMenuRadioItem key={option.id} value={option.id} closeOnClick>
                    <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
                      <span dir="ltr" className="truncate">
                        {option.name}
                      </span>
                      <span className="shrink-0 text-caption whitespace-nowrap text-muted-foreground tabular-nums">
                        {m.studio_device_size({ width: option.width, height: option.height })}
                      </span>
                    </span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuGroup>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      {/*------ Custom Size ------*/}
      {custom && (
        <div className="flex items-center gap-1 text-caption text-muted-foreground">
          <SizeField
            label={m.studio_device_width()}
            value={custom.width}
            onCommit={(width) => choice.resize({ width, height: custom.height })}
          />
          ×
          <SizeField
            label={m.studio_device_height()}
            value={custom.height}
            onCommit={(height) => choice.resize({ width: custom.width, height })}
          />
        </div>
      )}

      {/*------ Size ------*/}
      <span className="min-w-0 truncate text-caption text-muted-foreground tabular-nums">
        {size && m.studio_device_size(size)}
        {size && zoom !== null && " · "}
        {zoom !== null && m.studio_device_zoom({ zoom })}
      </span>
    </>
  );
}

/*===== Size Field =====*/

/**
 * One side of Custom's size. The page follows the number as it is typed, once it is within `CUSTOM_MIN`..`CUSTOM_MAX`
 * (typing 1200 passes through 120, not 1); leaving the field or Enter holds it within them, and Escape puts back the
 * size it had when the field was focused or Enter was last pressed.
 */
function SizeField({ label, value, onCommit }: { label: string; value: number; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  // Changed from outside (rotate, another device): the field shows it, unless it's what was just typed.
  const [shown, setShown] = useState(value);
  // What Escape goes back to.
  const [before, setBefore] = useState(value);
  if (value !== shown) {
    setShown(value);
    if (Number(draft) !== value) setDraft(String(value));
  }

  const commit = () => {
    const typed = Number.parseInt(draft, 10);
    const next = Number.isNaN(typed) ? value : clampCustom(typed);
    setDraft(String(next));
    setBefore(next);
    if (next !== value) onCommit(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") commit();
    if (event.key === "Escape") {
      // Not the full-window preview's Escape as well.
      event.preventDefault();
      setDraft(String(before));
      if (before !== value) onCommit(before);
    }
  };

  return (
    <Input
      variant="compact"
      type="number"
      inputMode="numeric"
      dir="ltr"
      min={CUSTOM_MIN}
      max={CUSTOM_MAX}
      aria-label={label}
      title={m.studio_device_size_range({ label, min: CUSTOM_MIN, max: CUSTOM_MAX })}
      value={draft}
      className="w-18"
      onChange={(event) => {
        setDraft(event.target.value);
        const typed = Number(event.target.value);
        if (Number.isInteger(typed) && typed >= CUSTOM_MIN && typed <= CUSTOM_MAX) onCommit(typed);
      }}
      onFocus={() => setBefore(value)}
      onBlur={commit}
      onKeyDown={onKeyDown}
    />
  );
}
