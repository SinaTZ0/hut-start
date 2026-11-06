import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { cn } from "#/lib/utils";
import {
  radioGroupClasses,
  radioGroupDotClasses,
  radioGroupIndicatorClasses,
  radioGroupItemClasses,
  radioGroupRowClasses,
} from "./radio-group.styles";

/*===== Radio Group =====*/

export type RadioGroupProps = RadioGroupPrimitive.Props & {
  /** `stack`, one under another (the default), or `row`, side by side and wrapping. */
  layout?: "stack" | "row";
};
export type RadioGroupItemProps = RadioPrimitive.Root.Props;

function RadioGroup({ className, layout = "stack", ...props }: RadioGroupProps) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      data-layout={layout}
      className={cn(layout === "row" ? radioGroupRowClasses : radioGroupClasses, className)}
      {...props}
    />
  );
}

/*===== Item =====*/

function RadioGroupItem({ className, ...props }: RadioGroupItemProps) {
  return (
    <RadioPrimitive.Root data-slot="radio-group-item" className={cn(radioGroupItemClasses, className)} {...props}>
      <RadioPrimitive.Indicator data-slot="radio-group-indicator" className={radioGroupIndicatorClasses}>
        <span className={radioGroupDotClasses} />
      </RadioPrimitive.Indicator>
    </RadioPrimitive.Root>
  );
}

export { RadioGroup, RadioGroupItem };
