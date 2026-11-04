import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "#/lib/utils";
import type { ComponentProps } from "react";
import { compactInputClasses, inputClasses } from "./input.styles";

/*===== Input =====*/

export type InputProps = ComponentProps<"input"> & { variant?: "default" | "compact" };

function Input({ className, variant = "default", ...props }: InputProps) {
  return (
    <InputPrimitive
      data-slot="input"
      {...props}
      className={cn(inputClasses, variant === "compact" && compactInputClasses, className)}
    />
  );
}

export { Input };
