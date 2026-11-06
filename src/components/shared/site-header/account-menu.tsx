import { Link } from "@tanstack/react-router";
import {
  ClipboardListIcon,
  GalleryHorizontalIcon,
  LogOutIcon,
  NotebookTextIcon,
  PenLineIcon,
  UserIcon,
} from "lucide-react";

import { Button, type ButtonProps } from "#/components/primitive/button/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/primitive/dropdown-menu/dropdown-menu";
import { useSignOut } from "#/hooks/use-sign-out";
import type { Viewer } from "#/orpc/session/contract";
import { m } from "#/paraglide/messages";

/*===== Account Menu =====*/

export type AccountMenuProps = {
  viewer: Viewer;
  /**
   * `tab`: a phone tab bar item, labelled, with the menu opening above it. Anything else is the header's round icon
   * button in that `tool` variant.
   */
  variant?: ButtonProps["variant"];
};

/** The signed-in viewer's menu: who they are, their notes or (an admin) the admin's tools, and signing out. */
export function AccountMenu({ viewer, variant = "tool" }: AccountMenuProps) {
  const signOut = useSignOut();

  return (
    <DropdownMenu>
      {variant === "tab" ? (
        <DropdownMenuTrigger render={<Button variant="tab" size="tab" />}>
          <UserIcon />
          {m.nav_account()}
        </DropdownMenuTrigger>
      ) : (
        <DropdownMenuTrigger render={<Button variant={variant} size="icon-sm" aria-label={m.nav_account()} />}>
          <UserIcon />
        </DropdownMenuTrigger>
      )}
      <DropdownMenuContent
        side={variant === "tab" ? "top" : "bottom"}
        align={variant === "tab" ? "center" : "end"}
        className="min-w-56"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block text-foreground">{viewer.name}</span>
            <span dir="ltr" className="block text-start">
              {viewer.email}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {/* Notes are the template's example, for ordinary accounts; an admin's menu holds only the admin's tools. */}
        {viewer.role !== "admin" && (
          <DropdownMenuItem render={<Link to="/notes" />}>
            <NotebookTextIcon />
            {m.nav_notes()}
          </DropdownMenuItem>
        )}
        {viewer.role === "admin" && (
          // Writing is computer work: the pages themselves say so to a phone, so the menu doesn't offer them there.
          <>
            <DropdownMenuItem className="hidden md:flex" render={<Link to="/admin/articles" />}>
              <PenLineIcon />
              {m.nav_admin_articles()}
            </DropdownMenuItem>
            <DropdownMenuItem className="hidden md:flex" render={<Link to="/admin/hero" />}>
              <GalleryHorizontalIcon />
              {m.nav_admin_hero()}
            </DropdownMenuItem>
            <DropdownMenuItem className="hidden md:flex" render={<Link to="/admin/forms" />}>
              <ClipboardListIcon />
              {m.nav_admin_forms()}
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem disabled={signOut.isPending} onClick={() => signOut.mutate()}>
          <LogOutIcon />
          {m.nav_sign_out()}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
