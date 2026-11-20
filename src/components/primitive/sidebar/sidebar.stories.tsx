import type { Meta, StoryObj } from "@storybook/react-vite";
import { ClipboardListIcon, GalleryHorizontalIcon, LogOutIcon, PenLineIcon, PlusIcon } from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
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
} from "./sidebar";

/*===== Meta =====*/
const meta = {
  title: "Primitive/Sidebar",
  component: Sidebar,
  args: { side: "start", variant: "sidebar", collapsible: "icon", tone: "band" },
  argTypes: {
    side: { control: "inline-radio", options: ["start", "end"] },
    variant: { control: "inline-radio", options: ["sidebar", "floating", "inset"] },
    collapsible: { control: "inline-radio", options: ["offcanvas", "icon", "none"] },
    tone: { control: "inline-radio", options: ["band", "quiet"] },
  },
  parameters: { layout: "fullscreen" },
  // The sidebar is fixed to the screen's edge, so each story fills the canvas with a page beside it.
  render: (args) => (
    <SidebarProvider>
      <Sidebar {...args}>
        <SidebarHeader>
          <p className="px-3 py-2 font-bold text-heading">پنل مدیریت</p>
        </SidebarHeader>
        <SidebarSeparator />
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>صفحه اصلی</SidebarGroupLabel>
            <SidebarGroupAction aria-label="مطلب تازه">
              <PlusIcon />
            </SidebarGroupAction>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton isActive tooltip="مطالب">
                    <PenLineIcon />
                    <span>مطالب</span>
                  </SidebarMenuButton>
                  <SidebarMenuBadge>۱۲</SidebarMenuBadge>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton href="#" isActive>
                        <span>پیش‌نویس‌ها</span>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton href="#">
                        <span>منتشرشده</span>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="اسلایدها">
                    <GalleryHorizontalIcon />
                    <span>اسلایدها</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup>
            <SidebarGroupLabel>فرم‌ها</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="فرم‌ها و نظرسنجی‌ها">
                    <ClipboardListIcon />
                    <span>فرم‌ها و نظرسنجی‌ها</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuSkeleton showIcon />
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarSeparator />
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="خروج">
                <LogOutIcon />
                <span>خروج</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <h1 className="font-bold text-heading">مطالب</h1>
        </header>
        <p className="p-6 text-muted-foreground">لبه نوار، دکمه بالا یا Ctrl+B نوار را جمع و باز می‌کند.</p>
      </SidebarInset>
    </SidebarProvider>
  ),
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

/*===== Stories =====*/
export const Playground: Story = {};

export const Offcanvas: Story = {
  args: { collapsible: "offcanvas" },
};

export const Floating: Story = {
  args: { variant: "floating" },
};

export const Inset: Story = {
  args: { variant: "inset" },
};

/** The page's quiet grey, as the studio's list of requests. */
export const Quiet: Story = {
  args: { tone: "quiet" },
};
