import * as ResizablePrimitive from "react-resizable-panels";

import { cn } from "#/lib/utils";

import { resizableGripClasses, resizableGroupClasses, resizableHandleClasses } from "./resizable.styles";

/*===== Resizable =====*/
// Panels side by side (or stacked) with a handle to drag between them, over `react-resizable-panels`.

function ResizablePanelGroup({ className, ...props }: ResizablePrimitive.GroupProps) {
  return (
    <ResizablePrimitive.Group
      data-slot="resizable-panel-group"
      className={cn(resizableGroupClasses, className)}
      {...props}
    />
  );
}

function ResizablePanel(props: ResizablePrimitive.PanelProps) {
  return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />;
}

/** The divider between two panels; `withHandle` shows a grip on it. */
function ResizableHandle({
  withHandle,
  className,
  ...props
}: ResizablePrimitive.SeparatorProps & { withHandle?: boolean }) {
  return (
    <ResizablePrimitive.Separator
      data-slot="resizable-handle"
      className={cn(resizableHandleClasses, className)}
      {...props}
    >
      {withHandle && <div className={resizableGripClasses} />}
    </ResizablePrimitive.Separator>
  );
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup };
