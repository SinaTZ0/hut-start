import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "../button/button";
import { Message, MessageContent, MessageFooter } from "./message";

/*===== Meta =====*/
const meta = {
  title: "Primitive/Message",
  component: Message,
  render: (args) => (
    <Message {...args} className="max-w-xl">
      <MessageContent>
        <p>صفحه‌ی آزمایشگاه‌ها ساخته شد و در منوی دانشکده پیوند دارد.</p>
        <MessageFooter>
          <Button variant="outline" size="sm">
            دوباره بفرستید
          </Button>
        </MessageFooter>
      </MessageContent>
    </Message>
  ),
} satisfies Meta<typeof Message>;

export default meta;
type Story = StoryObj<typeof meta>;

/*===== Stories =====*/
export const Playground: Story = {};
