import type { Meta, StoryObj } from "@storybook/react-vite";

import { Bubble, BubbleContent } from "../bubble/bubble";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "./message-scroller";

/*===== Meta =====*/
const meta = {
  title: "Primitive/MessageScroller",
  component: MessageScroller,
} satisfies Meta<typeof MessageScroller>;

export default meta;
type Story = StoryObj<typeof meta>;

/*===== Stories =====*/
/** Opens at the end; scrolling up shows the button that jumps back. */
export const Transcript: Story = {
  render: () => (
    <MessageScrollerProvider defaultScrollPosition="end">
      <MessageScroller className="h-80 max-w-xl rounded-lg border">
        <MessageScrollerViewport>
          <MessageScrollerContent>
            {Array.from({ length: 12 }, (_, index) => (
              <MessageScrollerItem key={index} messageId={`${index}`}>
                <Bubble variant={index % 2 === 0 ? "default" : "muted"} align={index % 2 === 0 ? "start" : "end"}>
                  <BubbleContent>پیام {index + 1}</BubbleContent>
                </Bubble>
              </MessageScrollerItem>
            ))}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton />
      </MessageScroller>
    </MessageScrollerProvider>
  ),
};
