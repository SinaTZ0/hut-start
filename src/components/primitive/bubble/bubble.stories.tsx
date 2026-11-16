import type { Meta, StoryObj } from "@storybook/react-vite";

import { Bubble, BubbleContent, BubbleGroup } from "./bubble";

/*===== Meta =====*/
const meta = {
  title: "Primitive/Bubble",
  component: Bubble,
  args: { variant: "default", align: "start" },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "secondary", "muted", "tinted", "outline", "ghost", "destructive"],
    },
    align: { control: "inline-radio", options: ["start", "end"] },
  },
  render: (args) => (
    <Bubble {...args}>
      <BubbleContent>صفحه‌ای برای آزمایشگاه‌های دانشکده‌ی کامپیوتر بساز، با عکس هر آزمایشگاه.</BubbleContent>
    </Bubble>
  ),
} satisfies Meta<typeof Bubble>;

export default meta;
type Story = StoryObj<typeof meta>;

/*===== Stories =====*/
export const Playground: Story = {};

export const Conversation: Story = {
  render: () => (
    <BubbleGroup className="max-w-xl">
      <Bubble>
        <BubbleContent>شماره‌ی داخلی آموزش را در دفترچه‌ی تلفن عوض کن.</BubbleContent>
      </Bubble>
      <Bubble variant="muted" align="end">
        <BubbleContent>دفترچه‌ی تلفن را در «مدیریت دفترچه‌ی تلفن» تغییر دهید؛ من به آن دسترسی ندارم.</BubbleContent>
      </Bubble>
    </BubbleGroup>
  ),
};
