import type { Meta, StoryObj } from "@storybook/react-vite";

import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "./resizable";

/*===== Meta =====*/
const meta = {
  title: "Primitive/Resizable",
  component: ResizablePanelGroup,
  args: { orientation: "horizontal" },
} satisfies Meta<typeof ResizablePanelGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

/*===== Stories =====*/
export const Playground: Story = {
  render: (args) => (
    <div className="h-64 w-full max-w-2xl rounded-lg border">
      <ResizablePanelGroup {...args}>
        <ResizablePanel defaultSize="40%" minSize={120}>
          <div className="grid h-full place-items-center p-4">گفت‌وگو</div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel minSize="30%">
          <div className="grid h-full place-items-center p-4">پیش‌نمایش</div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  ),
};

export const Stacked: Story = {
  ...Playground,
  args: { orientation: "vertical" },
};
