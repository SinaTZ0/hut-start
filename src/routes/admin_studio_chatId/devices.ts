import { useMemo, useSyncExternalStore } from "react";

/*===== Devices =====*/
// Ported from the prototype (`../sdk-page-builder/src/routes/home/devices.ts`). The screens the preview can show the
// page on, as Chrome's device toolbar lists them: sizes in CSS pixels, portrait. iPhone 12 Pro, iPad Mini and Laptop
// are the phone, tablet and desktop widths the agent's `look` takes its screenshots at, so the three quick buttons show
// the page as the agent sees it.

/** Which button a device lights up (none for `custom`), and the shape it is drawn in. */
export type DeviceKind = "phone" | "tablet" | "desktop" | "custom";

export type Device = {
  id: string;
  /** A product's name, the same in every language; Custom's is a message (`deviceName`). */
  name: string;
  kind: DeviceKind;
  width: number;
  height: number;
};

export const DEVICES: readonly Device[] = [
  /*------ Phones ------*/
  { id: "iphone-se", name: "iPhone SE", kind: "phone", width: 375, height: 667 },
  { id: "iphone-xr", name: "iPhone XR", kind: "phone", width: 414, height: 896 },
  { id: "iphone-12-pro", name: "iPhone 12 Pro", kind: "phone", width: 390, height: 844 },
  { id: "iphone-14-pro-max", name: "iPhone 14 Pro Max", kind: "phone", width: 430, height: 932 },
  { id: "pixel-7", name: "Pixel 7", kind: "phone", width: 412, height: 915 },
  { id: "galaxy-s8-plus", name: "Samsung Galaxy S8+", kind: "phone", width: 360, height: 740 },
  { id: "galaxy-s20-ultra", name: "Samsung Galaxy S20 Ultra", kind: "phone", width: 412, height: 915 },
  { id: "galaxy-z-fold-5", name: "Galaxy Z Fold 5", kind: "phone", width: 344, height: 882 },

  /*------ Tablets ------*/
  { id: "ipad-mini", name: "iPad Mini", kind: "tablet", width: 768, height: 1024 },
  { id: "ipad-air", name: "iPad Air", kind: "tablet", width: 820, height: 1180 },
  { id: "ipad-pro", name: "iPad Pro", kind: "tablet", width: 1024, height: 1366 },

  /*------ Desktops ------*/
  { id: "laptop", name: "Laptop", kind: "desktop", width: 1280, height: 800 },
  { id: "desktop", name: "Desktop", kind: "desktop", width: 1440, height: 900 },
  { id: "full-hd", name: "Full HD", kind: "desktop", width: 1920, height: 1080 },
];

/** The device each quick button picks. */
export const KIND_DEFAULTS: Record<Exclude<DeviceKind, "custom">, string> = {
  phone: "iphone-12-pro",
  tablet: "ipad-mini",
  desktop: "laptop",
};

/*===== Custom Size =====*/

/** The id the device choice and the menu use for Custom: a window of any size the admin types. */
export const CUSTOM_ID = "custom";

/** The sizes Custom accepts, in CSS pixels, each way: smaller than any phone up to past 4K. */
export const CUSTOM_MIN = 50;
export const CUSTOM_MAX = 5000;

type Size = { width: number; height: number };

/** Custom's size before one is typed, when it isn't picked from a device. */
const CUSTOM_DEFAULT: Size = { width: 1024, height: 768 };

/** Custom as a device: a plain window, as a desktop is. */
function customDevice({ width, height }: Size): Device {
  return { id: CUSTOM_ID, name: "", kind: "custom", width, height };
}

/** `value` rounded and held within Custom's limits. */
export function clampCustom(value: number): number {
  return Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(value)));
}

/*===== Choice =====*/

/**
 * The device picked (`null`: Responsive, the whole panel) and whether it is turned on its side. `custom` is Custom's
 * size, kept while another device is picked so going back finds it again.
 */
export type DeviceChoice = { deviceId: string | null; landscape: boolean; custom?: Size };

const STORAGE_KEY = "studio-preview-device";
/**
 * Before the admin picks one: the laptop, the site's desktop layout as most visitors on a computer see it, scaled to the
 * panel (docs/future-plan/cms/studio-rework.md → Rules). The panel is narrower than the 1280 px where the site's header
 * turns into its desktop one, so Responsive would show the tablet layout.
 */
const DEFAULT_CHOICE: DeviceChoice = { deviceId: KIND_DEFAULTS.desktop, landscape: false };

/*------ Store ------*/
// The choice is kept in `localStorage`, read through `useSyncExternalStore`: the server has no storage and renders the
// default, and the browser moves to the stored device once it hydrates. A browser that refuses storage (a private
// window) keeps it in `unsaved` for as long as the page is open.

const listeners = new Set<() => void>();
let unsaved: string | null = null;

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // Another tab picked a device.
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? unsaved;
  } catch {
    return unsaved;
  }
}

function writeStored(choice: DeviceChoice) {
  unsaved = JSON.stringify(choice);
  try {
    localStorage.setItem(STORAGE_KEY, unsaved);
  } catch {
    // Kept in `unsaved` instead.
  }
  for (const listener of listeners) listener();
}

/*------ Hook ------*/

/**
 * The device the preview shows, kept so every request opens on it; the laptop until one is picked. A device no longer
 * listed reads as Responsive.
 */
export function useDeviceChoice() {
  const stored = useSyncExternalStore(subscribe, readStored, () => null);
  const choice = useMemo(() => parseChoice(stored), [stored]);
  const device =
    choice.deviceId === CUSTOM_ID
      ? customDevice(choice.custom ?? CUSTOM_DEFAULT)
      : (DEVICES.find((option) => option.id === choice.deviceId) ?? null);
  // Custom is turned by swapping its sides (`rotate`), so the fields show the size the page gets.
  const landscape = device !== null && device.kind !== "custom" && choice.landscape;
  const save = writeStored;

  return {
    device,
    landscape,
    /**
     * Picks a device, upright; `null` for Responsive. Custom picked from a device, the first time, starts at that
     * device's size as shown, so it can be adjusted from there.
     */
    pick: (deviceId: string | null) => {
      const shown = device && (landscape ? { width: device.height, height: device.width } : device);
      const custom =
        choice.custom ?? (deviceId === CUSTOM_ID && shown ? { width: shown.width, height: shown.height } : undefined);
      save({ deviceId, landscape: false, custom });
    },
    rotate: () =>
      device?.kind === "custom"
        ? save({ ...choice, custom: { width: device.height, height: device.width } })
        : save({ ...choice, landscape: !choice.landscape }),
    /** Sets Custom's size, held within `CUSTOM_MIN`..`CUSTOM_MAX`. */
    resize: (size: Size) =>
      save({ ...choice, custom: { width: clampCustom(size.width), height: clampCustom(size.height) } }),
  };
}

/** A stored choice; the default when there's none or it can't be read. */
function parseChoice(stored: string | null): DeviceChoice {
  try {
    const value: unknown = JSON.parse(stored ?? "null");
    if (typeof value === "object" && value !== null && "deviceId" in value && "landscape" in value) {
      const { deviceId, landscape } = value;
      if ((typeof deviceId === "string" || deviceId === null) && typeof landscape === "boolean") {
        const custom = "custom" in value ? readSize(value.custom) : undefined;
        return { deviceId, landscape, custom };
      }
    }
  } catch {
    // Unreadable: start on the default.
  }
  return DEFAULT_CHOICE;
}

/** A stored Custom size, held within the limits; `undefined` when it isn't one. */
function readSize(value: unknown): Size | undefined {
  if (typeof value !== "object" || value === null || !("width" in value) || !("height" in value)) return undefined;
  const { width, height } = value;
  if (typeof width !== "number" || typeof height !== "number") return undefined;
  if (!Number.isFinite(width) || !Number.isFinite(height)) return undefined;
  return { width: clampCustom(width), height: clampCustom(height) };
}
