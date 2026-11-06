import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { CheckIcon } from "lucide-react";

import { cn } from "#/lib/utils";
import { checkboxClasses, checkboxIndicatorClasses } from "./checkbox.styles";

/*===== Checkbox =====*/

export type CheckboxProps = CheckboxPrimitive.Root.Props;

function Checkbox({ className, ...props }: CheckboxProps) {
  return (
    <CheckboxPrimitive.Root data-slot="checkbox" className={cn(checkboxClasses, className)} {...props}>
      <CheckboxPrimitive.Indicator data-slot="checkbox-indicator" className={checkboxIndicatorClasses}>
        <CheckIcon />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
