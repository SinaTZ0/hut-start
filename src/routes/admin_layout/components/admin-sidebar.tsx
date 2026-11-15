import { useQuery } from "@tanstack/react-query";
import { Link, type LinkProps, useMatchRoute } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  CalendarDaysIcon,
  ClipboardListIcon,
  FileTextIcon,
  GalleryHorizontalIcon,
  InboxIcon,
  LogOutIcon,
  type LucideIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  PenLineIcon,
  PhoneIcon,
  WandSparklesIcon,
} from "lucide-react";
import type { CSSProperties } from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "#/components/primitive/sidebar/sidebar";
import { LogoMark } from "#/components/shared/logo-mark/logo-mark";
import { useSignOut } from "#/hooks/use-sign-out";
import { formatNumber } from "#/lib/locale";
import { PAGE_DRAWINGS } from "#/lib/university/drawings";
import { cn } from "#/lib/utils";
import { orpc } from "#/orpc/client";
import type { Viewer } from "#/orpc/session/contract";
import { m } from "#/paraglide/messages";

/*===== Sections =====*/

type Section = {
  to: LinkProps["to"];
  label: () => string;
  icon: LucideIcon;
  /** Shows how many messages wait in the inbox. */
  counted?: boolean;
};
type SectionGroup = { label: () => string; sections: Section[] };

// Message functions, not strings: this module is evaluated once per server process (docs/frontend/i18n.md).
const GROUPS: SectionGroup[] = [
  {
    label: m.admin_sidebar_group_home,
    sections: [
      { to: "/admin/articles", label: m.article_admin_title, icon: PenLineIcon },
      { to: "/admin/hero", label: m.admin_sidebar_hero, icon: GalleryHorizontalIcon },
    ],
  },
  {
    label: m.admin_sidebar_group_forms,
    sections: [
      { to: "/admin/forms", label: m.nav_admin_forms, icon: ClipboardListIcon },
      { to: "/admin/inbox", label: m.inbox_title, icon: InboxIcon, counted: true },
    ],
  },
  {
    label: m.admin_sidebar_group_site,
    sections: [
      { to: "/admin/pages", label: m.admin_sidebar_pages, icon: FileTextIcon },
      { to: "/admin/phonebook", label: m.phonebook_admin_title, icon: PhoneIcon },
      { to: "/admin/calendar", label: m.calendar_admin_title, icon: CalendarDaysIcon },
      { to: "/admin/studio", label: m.studio_title, icon: WandSparklesIcon },
    ],
  },
];

// The tile classes shared by the emblem and the viewer's initial: a 40px glass square, flush with the folded column.
const TILE = "grid size-10 shrink-0 place-items-center rounded-sm border border-sidebar-border bg-sidebar-accent";

/*===== Admin Sidebar =====*/

/**
 * The admin's way between tools, a pine band like the site's own bands, with a hub of gears drawn at its foot. It folds
 * to a column of icons (the toggle under the emblem, a click on its edge, or Ctrl+B) to give the writing page and the
 * form builder the room.
 */
export function AdminSidebar({ viewer }: { viewer: Viewer }) {
  const matchRoute = useMatchRoute();
  // The layout's loader has it in the cache already, so the server's render shows it too.
  const { data: inbox } = useQuery(orpc.inbox.counts.queryOptions());
  const waiting = inbox ? inbox.feedback + inbox.consultation : 0;

  return (
    <Sidebar side="start" collapsible="icon">
      {/*===== Drawing =====*/}
      {/* First in the column, so the positioned sections after it paint over it. Folded, the column is too narrow
          for it. Its subject keeps to the end side, so English mirrors it. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-96 overflow-hidden mask-t-from-45% transition-opacity duration-200 ease-out group-data-[collapsible=icon]:opacity-0 motion-reduce:transition-none"
      >
        <div
          style={{ "--art": `url("${PAGE_DRAWINGS.hub}")` } as CSSProperties}
          className="absolute -inset-e-16 -bottom-6 aspect-500/457 w-84 mask-art text-art-menu-glass ltr:-scale-x-100"
        />
      </div>

      {/*===== Header =====*/}
      <SidebarHeader className="relative">
        {/* 44px plus the header's padding: the hairline under it meets the editors' top bar (`h-admin-bar`). */}
        <div className="flex h-11 items-center gap-2.5">
          <span className={cn(TILE, "text-sidebar-accent-foreground")}>
            <LogoMark className="size-6" />
          </span>
          <span className="grid min-w-0 group-data-[collapsible=icon]:hidden">
            <span className="truncate font-bold text-sidebar-accent-foreground">{m.admin_sidebar_title()}</span>
            <span className="truncate text-caption text-sidebar-muted">{m.site_name()}</span>
          </span>
        </div>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarGroup className="relative">
        <FoldToggle />
      </SidebarGroup>

      {/*===== Tools =====*/}
      <SidebarContent className="relative">
        <nav aria-label={m.admin_sidebar_label()}>
          {GROUPS.map((group, index) => (
            <SidebarGroup key={group.label()}>
              {/* Numbered in gold and ruled, as the department pages set their sections. */}
              <SidebarGroupLabel>
                <span className="me-2 text-sidebar-primary tabular-nums">
                  {formatNumber(index + 1, { minimumIntegerDigits: 2 })}
                </span>
                {group.label()}
                <span aria-hidden className="ms-3 h-1.5 flex-1 ruler text-sidebar-border" />
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.sections.map(({ to, label, icon: Icon, counted }) => (
                    <SidebarMenuItem key={to}>
                      {/* Fuzzy, so an article or a form open in its editor keeps its list marked. */}
                      <SidebarMenuButton
                        render={<Link to={to} />}
                        isActive={Boolean(matchRoute({ to, fuzzy: true }))}
                        tooltip={label()}
                      >
                        <Icon />
                        <span>{label()}</span>
                      </SidebarMenuButton>
                      {counted && waiting > 0 && (
                        <SidebarMenuBadge>
                          <span aria-hidden>{formatNumber(waiting)}</span>
                          <span className="sr-only">{m.inbox_waiting({ count: waiting })}</span>
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>

      {/*===== Footer =====*/}
      <SidebarSeparator className="relative" />
      <SidebarFooter className="relative">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className={cn(TILE, "font-bold text-sidebar-accent-foreground")}>
            {viewer.name.trim().charAt(0).toUpperCase()}
          </span>
          <span className="grid min-w-0 group-data-[collapsible=icon]:hidden">
            <span className="truncate text-body-sm font-bold text-sidebar-accent-foreground">{viewer.name}</span>
            <span dir="ltr" className="truncate text-start text-caption text-sidebar-muted">
              {viewer.email}
            </span>
          </span>
        </div>
        <FooterMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

/*===== Fold Toggle =====*/

/** Folds or opens the sidebar, right under the emblem, where it stays put in both states. */
function FoldToggle() {
  const { open, toggleSidebar } = useSidebar();
  const label = open ? m.common_sidebar_collapse() : m.common_sidebar_expand();
  // The icons draw a panel on the right: the sidebar's side in Persian. English mirrors them.
  const Icon = open ? PanelRightCloseIcon : PanelRightOpenIcon;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          variant="outline"
          onClick={toggleSidebar}
          aria-expanded={open}
          aria-keyshortcuts="Control+B"
          tooltip={label}
        >
          <Icon className="ltr:-scale-x-100" />
          {/* Truncated by hand: the row's own rule truncates only its last child, here the shortcut, so folded the label
              would show past the icon. */}
          <span className="truncate">{label}</span>
          <kbd
            aria-hidden
            dir="ltr"
            className="ms-auto rounded-xs border border-sidebar-border px-1.5 font-sans text-caption text-sidebar-muted group-data-[collapsible=icon]:hidden"
          >
            Ctrl B
          </kbd>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/*===== Footer Menu =====*/

function FooterMenu() {
  const signOut = useSignOut();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton render={<Link to="/" />} tooltip={m.article_admin_back_to_site()}>
          <ArrowRightIcon className="ltr:rotate-180" />
          <span>{m.article_admin_back_to_site()}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
      <SidebarMenuItem>
        <SidebarMenuButton disabled={signOut.isPending} onClick={() => signOut.mutate()} tooltip={m.nav_sign_out()}>
          <LogOutIcon />
          <span>{m.nav_sign_out()}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
