import type { Meta, StoryObj } from "@storybook/react-vite";
import { CheckIcon, CircleAlertIcon } from "lucide-react";

import { Spinner } from "../spinner/spinner";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "./trace";

/*===== Meta =====*/
const meta = {
  title: "Primitive/Trace",
  component: Trace,
} satisfies Meta<typeof Trace>;

export default meta;
type Story = StoryObj<typeof meta>;

/*===== Stories =====*/
export const Steps: Story = {
  render: () => (
    <Trace className="max-w-xl">
      <TraceLine>
        <TraceIcon>
          <CheckIcon className="text-success" />
        </TraceIcon>
        <TraceTitle>خواندن src/content/labs.ts</TraceTitle>
      </TraceLine>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine status="error">
            <TraceIcon>
              <CircleAlertIcon />
            </TraceIcon>
            <TraceTitle>اجرای pnpm typecheck</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <pre dir="ltr" className="font-mono text-caption">
            src/routes/labs.tsx(12,3): error TS2322
          </pre>
        </TraceCollapsibleContent>
      </TraceCollapsible>
      <TraceLine status="running">
        <TraceIcon>
          <Spinner />
        </TraceIcon>
        <TraceTitle>نگاه به صفحه در تلفن همراه</TraceTitle>
      </TraceLine>
    </Trace>
  ),
};
