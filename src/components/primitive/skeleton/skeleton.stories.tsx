import type { Meta, StoryObj } from "@storybook/react-vite";

import { Skeleton } from "./skeleton";

/*===== Meta =====*/
const meta = {
  title: "Primitive/Skeleton",
  component: Skeleton,
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

/*===== Stories =====*/
export const Row: Story = {
  render: (args) => (
    <div className="flex max-w-sm items-center gap-3">
      <Skeleton {...args} className="size-10" />
      <div className="grid flex-1 gap-2">
        <Skeleton {...args} className="h-4 w-3/4" />
        <Skeleton {...args} className="h-3 w-1/2" />
      </div>
    </div>
  ),
};
