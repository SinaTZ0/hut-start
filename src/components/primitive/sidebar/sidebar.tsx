import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { type VariantProps } from "class-variance-authority";
import { PanelLeftIcon } from "lucide-react";
import { type ComponentProps, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { useIsMobile } from "#/hooks/use-mobile";
import { cn } from "#/lib/utils";
import { m } from "#/paraglide/messages";

import { Button } from "../button/button";
import { Input } from "../input/input";
import { Separator } from "../separator/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "../sheet/sheet";
import { Skeleton } from "../skeleton/skeleton";
import { Tooltip, TooltipContent, type TooltipContentProps, TooltipTrigger } from "../tooltip/tooltip";
import {
  sidebarContainerClasses,
  sidebarContainerVariantClasses,
  sidebarContentClasses,
  sidebarDesktopClasses,
  sidebarEdgeClasses,
  sidebarGapClasses,
  sidebarGapVariantClasses,
  sidebarGroupActionClasses,
  sidebarGroupClasses,
  sidebarGroupContentClasses,
  sidebarGroupLabelClasses,
  sidebarInnerClasses,
  sidebarInputClasses,
  sidebarInsetClasses,
  sidebarMenuActionClasses,
  sidebarMenuActionHoverClasses,
  sidebarMenuBadgeClasses,
  sidebarMenuButtonVariants,
  sidebarMenuClasses,
  sidebarMenuItemClasses,
  sidebarMenuSkeletonClasses,
  sidebarMenuSkeletonIconClasses,
  sidebarMenuSkeletonTextClasses,
  sidebarMenuSubButtonClasses,
  sidebarMenuSubClasses,
  sidebarMenuSubItemClasses,
  sidebarMobileClasses,
  sidebarRailClasses,
  sidebarSeparatorClasses,
  sidebarStaticClasses,
  sidebarToneClasses,
  sidebarWrapperClasses,
} from "./sidebar.styles";

// Ported from shadcn's sidebar (src/components/ui/sidebar.tsx) with three changes:
// - `side` is logical (`start` | `end`), like the Sheet's, so one sidebar sits right in Persian and left in English.
// - The open state isn't saved to a cookie: the server would have to read it to render the right width, and the app's
//   server data only comes through procedures. A layout that keeps its provider mounted keeps the state across its pages.
// - Ctrl/⌘+B leaves typing alone: in the writing page it is bold.

const SIDEBAR_KEYBOARD_SHORTCUT = "b";

/*===== Context =====*/

type SidebarContextProps = {
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean) => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
};

const SidebarContext = createContext<SidebarContextProps | null>(null);

function useSidebar() {
  const context = useContext(SidebarContext);
  if (!context) throw new Error("useSidebar must be used within a SidebarProvider.");
  return context;
}

/** Whether a key press belongs to something the person is typing in. */
function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, textarea, select, [contenteditable]"))
  );
}

/*===== Provider =====*/

function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange: setOpenProp,
  className,
  children,
  ...props
}: ComponentProps<"div"> & {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const isMobile = useIsMobile();
  const [openMobile, setOpenMobile] = useState(false);

  // Internal state, unless the parent controls it with `open` and `onOpenChange`.
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = openProp ?? internalOpen;
  const setOpen = useCallback(
    (value: boolean | ((value: boolean) => boolean)) => {
      const next = typeof value === "function" ? value(open) : value;
      if (setOpenProp) setOpenProp(next);
      else setInternalOpen(next);
    },
    [setOpenProp, open],
  );

  const toggleSidebar = useCallback(
    () => (isMobile ? setOpenMobile((current) => !current) : setOpen((current) => !current)),
    [isMobile, setOpen],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== SIDEBAR_KEYBOARD_SHORTCUT || !(event.metaKey || event.ctrlKey)) return;
      if (event.defaultPrevented || isTyping(event.target)) return;
      event.preventDefault();
      toggleSidebar();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  // `data-state="expanded" | "collapsed"` lets the parts style themselves from the sidebar's state.
  const state = open ? "expanded" : "collapsed";

  const contextValue = useMemo<SidebarContextProps>(
    () => ({ state, open, setOpen, isMobile, openMobile, setOpenMobile, toggleSidebar }),
    [state, open, setOpen, isMobile, openMobile, toggleSidebar],
  );

  return (
    <SidebarContext.Provider value={contextValue}>
      <div data-slot="sidebar-wrapper" className={cn(sidebarWrapperClasses, className)} {...props}>
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

/*===== Sidebar =====*/

function Sidebar({
  side = "start",
  variant = "sidebar",
  collapsible = "offcanvas",
  tone = "band",
  className,
  children,
  dir,
  ...props
}: ComponentProps<"div"> & {
  side?: "start" | "end";
  variant?: "sidebar" | "floating" | "inset";
  collapsible?: "offcanvas" | "icon" | "none";
  /** The admin's pine band, or the page's quiet grey. */
  tone?: "band" | "quiet";
}) {
  const { isMobile, state, openMobile, setOpenMobile } = useSidebar();

  if (collapsible === "none") {
    return (
      <div data-slot="sidebar" className={cn(sidebarStaticClasses, sidebarToneClasses[tone], className)} {...props}>
        {children}
      </div>
    );
  }

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent
          dir={dir}
          data-sidebar="sidebar"
          data-slot="sidebar"
          data-mobile="true"
          className={cn(sidebarMobileClasses, sidebarToneClasses[tone])}
          side={side}
          showCloseButton={false}
        >
          <SheetHeader className="sr-only">
            <SheetTitle>{m.common_sidebar()}</SheetTitle>
            <SheetDescription>{m.common_sidebar_description()}</SheetDescription>
          </SheetHeader>
          <div className="flex size-full flex-col">{children}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <div
      className={cn(sidebarDesktopClasses, sidebarToneClasses[tone])}
      data-state={state}
      data-collapsible={state === "collapsed" ? collapsible : ""}
      data-variant={variant}
      data-side={side}
      data-slot="sidebar"
    >
      {/* Holds the sidebar's room in the page, since the sidebar itself is fixed. */}
      <div data-slot="sidebar-gap" className={cn(sidebarGapClasses, sidebarGapVariantClasses[variant])} />
      <div
        data-slot="sidebar-container"
        data-side={side}
        className={cn(sidebarContainerClasses, sidebarContainerVariantClasses[variant], className)}
        {...props}
      >
        <div data-sidebar="sidebar" data-slot="sidebar-inner" className={sidebarInnerClasses}>
          {children}
        </div>
      </div>
    </div>
  );
}

/*===== Toggles =====*/

function SidebarTrigger({ className, onClick, ...props }: ComponentProps<typeof Button>) {
  const { toggleSidebar } = useSidebar();

  return (
    <Button
      data-sidebar="trigger"
      data-slot="sidebar-trigger"
      variant="ghost"
      size="icon-sm"
      className={className}
      onClick={(event) => {
        onClick?.(event);
        toggleSidebar();
      }}
      {...props}
    >
      <PanelLeftIcon className="rtl:-scale-x-100" />
      <span className="sr-only">{m.common_sidebar_toggle()}</span>
    </Button>
  );
}

/** The sidebar's inner edge as a toggle for the mouse. Out of the tab order: the keyboard has the trigger and Ctrl+B. */
function SidebarRail({ className, ...props }: ComponentProps<"button">) {
  const { toggleSidebar } = useSidebar();

  return (
    <button
      type="button"
      data-sidebar="rail"
      data-slot="sidebar-rail"
      aria-label={m.common_sidebar_toggle()}
      tabIndex={-1}
      onClick={toggleSidebar}
      title={m.common_sidebar_toggle()}
      className={cn(sidebarRailClasses, className)}
      {...props}
    />
  );
}

/*===== Inset =====*/

function SidebarInset({ className, ...props }: ComponentProps<"main">) {
  return <main data-slot="sidebar-inset" className={cn(sidebarInsetClasses, className)} {...props} />;
}

/*===== Header, Footer, Content =====*/

function SidebarInput({ className, ...props }: ComponentProps<typeof Input>) {
  return (
    <Input data-slot="sidebar-input" data-sidebar="input" className={cn(sidebarInputClasses, className)} {...props} />
  );
}

function SidebarHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="sidebar-header" data-sidebar="header" className={cn(sidebarEdgeClasses, className)} {...props} />
  );
}

function SidebarFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="sidebar-footer" data-sidebar="footer" className={cn(sidebarEdgeClasses, className)} {...props} />
  );
}

function SidebarSeparator({ className, ...props }: ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="sidebar-separator"
      data-sidebar="separator"
      className={cn(sidebarSeparatorClasses, className)}
      {...props}
    />
  );
}

function SidebarContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-content"
      data-sidebar="content"
      className={cn(sidebarContentClasses, className)}
      {...props}
    />
  );
}

/*===== Groups =====*/

function SidebarGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="sidebar-group" data-sidebar="group" className={cn(sidebarGroupClasses, className)} {...props} />
  );
}

function SidebarGroupLabel({ className, render, ...props }: useRender.ComponentProps<"div"> & ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">({ className: cn(sidebarGroupLabelClasses, className) }, props),
    render,
    state: { slot: "sidebar-group-label", sidebar: "group-label" },
  });
}

function SidebarGroupAction({
  className,
  render,
  ...props
}: useRender.ComponentProps<"button"> & ComponentProps<"button">) {
  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">({ className: cn(sidebarGroupActionClasses, className) }, props),
    render,
    state: { slot: "sidebar-group-action", sidebar: "group-action" },
  });
}

function SidebarGroupContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      className={cn(sidebarGroupContentClasses, className)}
      {...props}
    />
  );
}

/*===== Menu =====*/

function SidebarMenu({ className, ...props }: ComponentProps<"ul">) {
  return <ul data-slot="sidebar-menu" data-sidebar="menu" className={cn(sidebarMenuClasses, className)} {...props} />;
}

function SidebarMenuItem({ className, ...props }: ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      className={cn(sidebarMenuItemClasses, className)}
      {...props}
    />
  );
}

/**
 * A row of the menu, a button or (through `render`) a link. `tooltip` names it beside the folded sidebar, where only
 * its icon shows; give every row one in a sidebar that folds to its icons.
 */
function SidebarMenuButton({
  render,
  isActive = false,
  variant = "default",
  size = "default",
  tooltip,
  className,
  ...props
}: useRender.ComponentProps<"button"> &
  ComponentProps<"button"> & {
    isActive?: boolean;
    tooltip?: string | TooltipContentProps;
  } & VariantProps<typeof sidebarMenuButtonVariants>) {
  const { isMobile, state } = useSidebar();
  const button = useRender({
    defaultTagName: "button",
    props: mergeProps<"button">({ className: cn(sidebarMenuButtonVariants({ variant, size }), className) }, props),
    render: tooltip ? <TooltipTrigger render={render} /> : render,
    state: { slot: "sidebar-menu-button", sidebar: "menu-button", size, active: isActive },
  });

  if (!tooltip) return button;
  const content = typeof tooltip === "string" ? { children: tooltip } : tooltip;

  return (
    <Tooltip>
      {button}
      <TooltipContent side="inline-end" align="center" hidden={state !== "collapsed" || isMobile} {...content} />
    </Tooltip>
  );
}

function SidebarMenuAction({
  className,
  render,
  showOnHover = false,
  ...props
}: useRender.ComponentProps<"button"> & ComponentProps<"button"> & { showOnHover?: boolean }) {
  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(
      { className: cn(sidebarMenuActionClasses, showOnHover && sidebarMenuActionHoverClasses, className) },
      props,
    ),
    render,
    state: { slot: "sidebar-menu-action", sidebar: "menu-action" },
  });
}

function SidebarMenuBadge({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-menu-badge"
      data-sidebar="menu-badge"
      className={cn(sidebarMenuBadgeClasses, className)}
      {...props}
    />
  );
}

/** A loading row. shadcn gives each a random width, which the server and the browser would draw differently. */
function SidebarMenuSkeleton({
  className,
  showIcon = false,
  ...props
}: ComponentProps<"div"> & { showIcon?: boolean }) {
  return (
    <div
      data-slot="sidebar-menu-skeleton"
      data-sidebar="menu-skeleton"
      className={cn(sidebarMenuSkeletonClasses, className)}
      {...props}
    >
      {showIcon && <Skeleton className={sidebarMenuSkeletonIconClasses} data-sidebar="menu-skeleton-icon" />}
      <Skeleton className={sidebarMenuSkeletonTextClasses} data-sidebar="menu-skeleton-text" />
    </div>
  );
}

/*===== Sub Menu =====*/

function SidebarMenuSub({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu-sub"
      data-sidebar="menu-sub"
      className={cn(sidebarMenuSubClasses, className)}
      {...props}
    />
  );
}

function SidebarMenuSubItem({ className, ...props }: ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-sub-item"
      data-sidebar="menu-sub-item"
      className={cn(sidebarMenuSubItemClasses, className)}
      {...props}
    />
  );
}

function SidebarMenuSubButton({
  render,
  size = "md",
  isActive = false,
  className,
  ...props
}: useRender.ComponentProps<"a"> & ComponentProps<"a"> & { size?: "sm" | "md"; isActive?: boolean }) {
  return useRender({
    defaultTagName: "a",
    props: mergeProps<"a">({ className: cn(sidebarMenuSubButtonClasses, className) }, props),
    render,
    state: { slot: "sidebar-menu-sub-button", sidebar: "menu-sub-button", size, active: isActive },
  });
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
};
