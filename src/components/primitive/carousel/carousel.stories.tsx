import type { Meta, StoryObj } from "@storybook/react-vite";

import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "./carousel";
import { twVariant } from "./carousel.styles";

/*===== Meta =====*/
const meta = {
  title: "Primitive/Carousel",
  component: Carousel,
  argTypes: {
    orientation: { control: "inline-radio", options: ["horizontal", "vertical"] },
    variant: { control: "inline-radio", options: Object.keys(twVariant) },
  },
  args: { orientation: "horizontal", variant: "plain" },
  render: (args) => (
    <div className="mx-auto max-w-md px-14">
      <Carousel {...args}>
        <CarouselContent>
          {["۱", "۲", "۳", "۴", "۵"].map((label) => (
            <CarouselItem key={label} className="basis-2/3">
              <div className="grid aspect-3/2 place-items-center rounded-md bg-muted text-h2 text-heading">{label}</div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
    </div>
  ),
} satisfies Meta<typeof Carousel>;

export default meta;
type Story = StoryObj<typeof meta>;

/*===== Stories =====*/

// In Persian the slides run right to left: "next" points left, and so does the arrow key that moves to it.
export const Playground: Story = {};

/** The hero's card: the pine glass (over the hero's photo there), with the arrows in its foot rather than outside the slides. */
export const Glass: Story = {
  args: { variant: "glass" },
  render: (args) => (
    <div className="grid place-items-center bg-band-deep p-12 text-on-band">
      <Carousel {...args} opts={{ loop: true }} className="w-80">
        <CarouselContent>
          {["۱", "۲", "۳"].map((label) => (
            <CarouselItem key={label}>
              <div className="grid aspect-2/1 place-items-center rounded-sm bg-band-deep text-h2">{label}</div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <div className="flex justify-end gap-1.5 pt-2">
          <CarouselPrevious variant="tool-glass" size="icon-xs" className="static my-0" />
          <CarouselNext variant="tool-glass" size="icon-xs" className="static my-0" />
        </div>
      </Carousel>
    </div>
  ),
};
