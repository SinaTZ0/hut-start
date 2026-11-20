import { cva } from "class-variance-authority";

import { composeStyles, defineStyles, joinStyles } from "../styles";

// Widths are the `sidebar`, `sidebar-icon` and `sidebar-mobile` spacing tokens in src/styles.css, where shadcn sets them
// as inline custom properties. Sides are logical (`start`, `end`), as in the Sheet: the sidebar sits on the right in
// Persian and on the left in English.

/*===== Provider =====*/

const twWrapperStyles = defineStyles({
  layout: "group/sidebar-wrapper flex min-h-svh w-full",
  appearance: "has-data-[variant=inset]:bg-sidebar",
});

/*===== Sidebar =====*/

// `collapsible="none"`: a plain column, never folded.
const twStaticStyles = defineStyles({
  layout: "flex h-full flex-col",
  geometry: "w-sidebar",
  appearance: "bg-sidebar text-sidebar-foreground",
});

// Phones get the sidebar as a Sheet from the same side.
const twMobileStyles = defineStyles({
  geometry: "p-0 data-[side=end]:w-sidebar-mobile data-[side=start]:w-sidebar-mobile",
  appearance: "bg-sidebar text-sidebar-foreground",
});

const twDesktopStyles = defineStyles({
  layout: "group peer hidden md:block",
  appearance: "text-sidebar-foreground",
});

// The sidebar's colours: the admin's pine band, or the page's quiet grey (the studio's list of requests, beside work
// that should hold the eye). `sidebar-quiet` in src/styles.css swaps the `--sidebar*` tokens for the whole sidebar.
const twTone = defineStyles({
  band: { appearance: "" },
  quiet: { appearance: "sidebar-quiet" },
});

// The gap holds the sidebar's room in the page's flow, since the sidebar itself is fixed to the screen's edge.
const twGapStyles = defineStyles({
  layout: "relative",
  geometry: "w-sidebar group-data-[collapsible=offcanvas]:w-0",
  appearance: "bg-transparent",
  interaction: "transition-[width] duration-200 ease-out",
  motion: "motion-reduce:transition-none",
});

const twContainerStyles = defineStyles({
  layout: "fixed inset-y-0 z-10 hidden h-svh md:flex",
  geometry: "w-sidebar",
  interaction: "transition-[inset-inline-start,inset-inline-end,width] duration-200 ease-out",
  stateSide:
    "data-[side=end]:inset-e-0 data-[side=end]:group-data-[collapsible=offcanvas]:-inset-e-sidebar data-[side=start]:inset-s-0 data-[side=start]:group-data-[collapsible=offcanvas]:-inset-s-sidebar",
  motion: "motion-reduce:transition-none",
});

// `floating` and `inset` stand off the edge by 8px on each side, so folded they are 16px wider than the icon column.
const twGapVariant = defineStyles({
  sidebar: { geometry: "group-data-[collapsible=icon]:w-sidebar-icon" },
  floating: { geometry: "group-data-[collapsible=icon]:w-[calc(var(--spacing-sidebar-icon)+(--spacing(4)))]" },
  inset: { geometry: "group-data-[collapsible=icon]:w-[calc(var(--spacing-sidebar-icon)+(--spacing(4)))]" },
});

const twContainerVariant = defineStyles({
  sidebar: {
    geometry:
      "group-data-[collapsible=icon]:w-sidebar-icon group-data-[side=end]:border-s group-data-[side=start]:border-e",
    appearance: "border-sidebar-border",
  },
  floating: { geometry: "p-2 group-data-[collapsible=icon]:w-[calc(var(--spacing-sidebar-icon)+(--spacing(4))+2px)]" },
  inset: { geometry: "p-2 group-data-[collapsible=icon]:w-[calc(var(--spacing-sidebar-icon)+(--spacing(4))+2px)]" },
});

const twInnerStyles = defineStyles({
  layout: "flex size-full flex-col",
  appearance: "bg-sidebar",
  stateFloating:
    "group-data-[variant=floating]:rounded-lg group-data-[variant=floating]:shadow-sm group-data-[variant=floating]:ring-1 group-data-[variant=floating]:ring-sidebar-border",
});

/*===== Rail =====*/

// A 16px strip centred on the sidebar's inner edge: hovering draws the edge, clicking folds or opens the sidebar.
const twRailStyles = defineStyles({
  layout:
    "absolute inset-y-0 z-20 hidden w-4 group-data-[side=end]:-inset-s-2 group-data-[side=start]:-inset-e-2 after:absolute after:inset-y-0 after:inset-s-1/2 after:w-0.5 sm:flex",
  interaction: "cursor-ew-resize transition-colors duration-200 ease-out",
  hover: "hover:after:bg-sidebar-border",
  stateOffcanvas:
    "group-data-[collapsible=offcanvas]:after:inset-s-full hover:group-data-[collapsible=offcanvas]:bg-sidebar",
  motion: "motion-reduce:transition-none",
});

/*===== Inset =====*/

// The page beside the sidebar. `min-w-0` lets wide tables and editors shrink to the room left instead of pushing out.
const twInsetStyles = defineStyles({
  layout: "relative flex w-full min-w-0 flex-1 flex-col",
  appearance: "bg-background",
  stateInset:
    "md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ms-0 md:peer-data-[variant=inset]:rounded-lg md:peer-data-[variant=inset]:shadow-sm md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ms-2",
});

/*===== Header, Footer, Content =====*/

const twInputStyles = defineStyles({
  geometry: "h-9 w-full",
  appearance: "bg-transparent shadow-none",
});

const twEdgeStyles = defineStyles({
  layout: "flex flex-col gap-2",
  geometry: "p-2",
});

const twSeparatorStyles = defineStyles({
  geometry: "mx-2 w-auto",
  appearance: "bg-sidebar-border",
});

const twContentStyles = defineStyles({
  layout:
    "scrollbar-none flex min-h-0 flex-1 flex-col gap-2 overflow-auto group-data-[collapsible=icon]:overflow-hidden",
});

/*===== Groups =====*/

const twGroupStyles = defineStyles({
  layout: "relative flex w-full min-w-0 flex-col",
  geometry: "p-2",
});

// Folded, the label slides up out of the way and fades, so the icons close up without a jump.
const twGroupLabelStyles = defineStyles({
  layout: "flex h-8 shrink-0 items-center",
  geometry: "rounded-sm px-3 group-data-[collapsible=icon]:-mt-8",
  typography: "text-caption font-bold",
  appearance: "text-sidebar-muted",
  interaction: "outline-hidden transition-[margin,opacity] duration-200 ease-out",
  focus: "ring-sidebar-ring focus-visible:ring-2",
  state: "group-data-[collapsible=icon]:opacity-0",
  icon: "[&>svg]:size-3.5 [&>svg]:shrink-0",
  motion: "motion-reduce:transition-none",
});

// The hit area grows by 8px on each side on touch screens (`after:-inset-2`).
const twGroupActionStyles = defineStyles({
  layout:
    "absolute inset-e-3 top-3.5 flex aspect-square w-5 items-center justify-center group-data-[collapsible=icon]:hidden after:absolute after:-inset-2 md:after:hidden",
  geometry: "rounded-sm p-0",
  appearance: "text-sidebar-foreground",
  interaction: "outline-hidden transition-colors duration-200 ease-out",
  hover: "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
  focus: "ring-sidebar-ring focus-visible:ring-2",
  icon: "[&>svg]:size-4 [&>svg]:shrink-0",
});

const twGroupContentStyles = defineStyles({
  geometry: "w-full",
  typography: "text-body-sm",
});

/*===== Menu =====*/

const twMenuStyles = defineStyles({ layout: "flex w-full min-w-0 flex-col gap-0.5" });
const twMenuItemStyles = defineStyles({ layout: "group/menu-item relative" });

// Rows are 40px, the tap-target floor. Folded, each becomes a 40px square holding its icon, centred in the
// `sidebar-icon` column. The current page takes the `sidebar-accent` wash, bold text, and `sidebar-primary` on its icon
// and on a short bar at its start edge (`before:`), which stays on the folded square too.
const twMenuButtonBase = defineStyles({
  layout:
    "peer/menu-button group/menu-button relative flex w-full items-center gap-2.5 overflow-hidden before:absolute before:inset-y-2.5 before:inset-s-0 before:w-0.75 before:rounded-e-full",
  geometry:
    "rounded-sm px-3 py-2 group-has-data-[sidebar=menu-action]/menu-item:pe-8 group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-3!",
  typography: "text-start text-body-sm",
  interaction: "outline-hidden transition-[width,height,padding,background-color,color] duration-200 ease-out",
  focus: "ring-sidebar-ring focus-visible:ring-2",
  active: "active:bg-sidebar-accent active:text-sidebar-accent-foreground",
  disabled:
    "disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45",
  state:
    "data-open:hover:bg-sidebar-accent data-open:hover:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:font-bold data-active:text-sidebar-accent-foreground data-active:before:bg-sidebar-primary data-active:[&_svg]:text-sidebar-primary",
  icon: "[&_svg]:size-4 [&_svg]:shrink-0 [&>span:last-child]:truncate",
  motion: "motion-reduce:transition-none",
});

const twMenuButtonVariant = defineStyles({
  default: {
    hover: "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
  },
  // A hairline frame, no fill of its own: the sidebar is a pine band, where shadcn's `bg-background` would be a white box.
  outline: {
    appearance: "shadow-[0_0_0_1px_var(--sidebar-border)]",
    hover:
      "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:shadow-[0_0_0_1px_var(--sidebar-accent)]",
  },
});

// `lg` holds a 40px tile at its start (the app's emblem, an avatar), flush with the folded column, so the tile stays
// put when the sidebar folds.
const twMenuButtonSize = defineStyles({
  default: { geometry: "h-10" },
  sm: { geometry: "h-8", typography: "text-caption" },
  lg: { geometry: "h-14 ps-0 group-data-[collapsible=icon]:p-0!" },
});

const twMenuActionStyles = defineStyles({
  layout:
    "absolute inset-e-1 top-1.5 flex aspect-square w-5 items-center justify-center group-data-[collapsible=icon]:hidden peer-data-[size=default]/menu-button:top-2.5 peer-data-[size=lg]/menu-button:top-4.5 peer-data-[size=sm]/menu-button:top-1.5 after:absolute after:-inset-2 md:after:hidden",
  geometry: "rounded-sm p-0",
  appearance: "text-sidebar-foreground peer-hover/menu-button:text-sidebar-accent-foreground",
  interaction: "outline-hidden transition-colors duration-200 ease-out",
  hover: "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
  focus: "ring-sidebar-ring focus-visible:ring-2",
  icon: "[&>svg]:size-4 [&>svg]:shrink-0",
});

// `showOnHover`: hidden on computers until its row is hovered or focused; always shown on touch screens.
const twMenuActionHoverStyles = defineStyles({
  state:
    "group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 peer-data-active/menu-button:text-sidebar-accent-foreground aria-expanded:opacity-100 md:opacity-0",
});

const twMenuBadgeStyles = defineStyles({
  layout:
    "pointer-events-none absolute inset-e-1 flex h-5 min-w-5 items-center justify-center group-data-[collapsible=icon]:hidden peer-data-[size=default]/menu-button:top-2.5 peer-data-[size=lg]/menu-button:top-4.5 peer-data-[size=sm]/menu-button:top-1.5",
  geometry: "rounded-sm px-1",
  typography: "text-caption font-bold tabular-nums",
  appearance:
    "text-sidebar-foreground peer-hover/menu-button:text-sidebar-accent-foreground peer-data-active/menu-button:text-sidebar-accent-foreground",
  interaction: "select-none",
});

const twMenuSkeletonStyles = defineStyles({
  layout: "flex h-10 items-center gap-2.5",
  geometry: "rounded-sm px-3",
});

const twMenuSkeletonIconStyles = defineStyles({ geometry: "size-4" });
const twMenuSkeletonTextStyles = defineStyles({ geometry: "h-4 max-w-3/4 flex-1" });

/*===== Sub Menu =====*/

// A nested list hangs from a hairline under its parent's icon, and disappears when the sidebar folds.
const twMenuSubStyles = defineStyles({
  layout:
    "mx-4.5 flex min-w-0 translate-x-px flex-col gap-0.5 group-data-[collapsible=icon]:hidden rtl:-translate-x-px",
  geometry: "border-s px-2.5 py-0.5",
  appearance: "border-sidebar-border",
});

const twMenuSubItemStyles = defineStyles({ layout: "group/menu-sub-item relative" });

const twMenuSubButtonStyles = defineStyles({
  layout:
    "flex min-w-0 -translate-x-px items-center gap-2 overflow-hidden group-data-[collapsible=icon]:hidden rtl:translate-x-px",
  geometry: "h-8 rounded-sm px-3",
  typography: "data-[size=md]:text-body-sm data-[size=sm]:text-caption",
  appearance: "text-sidebar-foreground",
  interaction: "outline-hidden transition-colors duration-200 ease-out",
  hover: "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
  focus: "ring-sidebar-ring focus-visible:ring-2",
  active: "active:bg-sidebar-accent active:text-sidebar-accent-foreground",
  disabled:
    "disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45",
  state: "data-active:bg-sidebar-accent data-active:font-bold data-active:text-sidebar-accent-foreground",
  icon: "[&>span:last-child]:truncate [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-sidebar-accent-foreground",
});

/*===== Exports =====*/

export const sidebarWrapperClasses = joinStyles(twWrapperStyles);
export const sidebarStaticClasses = joinStyles(twStaticStyles);
export const sidebarMobileClasses = joinStyles(twMobileStyles);
export const sidebarDesktopClasses = joinStyles(twDesktopStyles);
export const sidebarToneClasses = composeStyles(twTone);
export const sidebarGapClasses = joinStyles(twGapStyles);
export const sidebarGapVariantClasses = composeStyles(twGapVariant);
export const sidebarContainerClasses = joinStyles(twContainerStyles);
export const sidebarContainerVariantClasses = composeStyles(twContainerVariant);
export const sidebarInnerClasses = joinStyles(twInnerStyles);
export const sidebarRailClasses = joinStyles(twRailStyles);
export const sidebarInsetClasses = joinStyles(twInsetStyles);
export const sidebarInputClasses = joinStyles(twInputStyles);
export const sidebarEdgeClasses = joinStyles(twEdgeStyles);
export const sidebarSeparatorClasses = joinStyles(twSeparatorStyles);
export const sidebarContentClasses = joinStyles(twContentStyles);
export const sidebarGroupClasses = joinStyles(twGroupStyles);
export const sidebarGroupLabelClasses = joinStyles(twGroupLabelStyles);
export const sidebarGroupActionClasses = joinStyles(twGroupActionStyles);
export const sidebarGroupContentClasses = joinStyles(twGroupContentStyles);
export const sidebarMenuClasses = joinStyles(twMenuStyles);
export const sidebarMenuItemClasses = joinStyles(twMenuItemStyles);
export const sidebarMenuActionClasses = joinStyles(twMenuActionStyles);
export const sidebarMenuActionHoverClasses = joinStyles(twMenuActionHoverStyles);
export const sidebarMenuBadgeClasses = joinStyles(twMenuBadgeStyles);
export const sidebarMenuSkeletonClasses = joinStyles(twMenuSkeletonStyles);
export const sidebarMenuSkeletonIconClasses = joinStyles(twMenuSkeletonIconStyles);
export const sidebarMenuSkeletonTextClasses = joinStyles(twMenuSkeletonTextStyles);
export const sidebarMenuSubClasses = joinStyles(twMenuSubStyles);
export const sidebarMenuSubItemClasses = joinStyles(twMenuSubItemStyles);
export const sidebarMenuSubButtonClasses = joinStyles(twMenuSubButtonStyles);

export { twMenuButtonVariant, twMenuButtonSize };

export const sidebarMenuButtonVariants = cva(joinStyles(twMenuButtonBase), {
  variants: {
    variant: composeStyles(twMenuButtonVariant),
    size: composeStyles(twMenuButtonSize),
  },
  defaultVariants: { variant: "default", size: "default" },
});
