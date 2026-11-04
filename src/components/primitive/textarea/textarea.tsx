import { cn } from "#/lib/utils";
import type { ComponentProps } from "react";
import { bareTextareaClasses, textareaClasses } from "./textarea.styles";

/*===== Textarea =====*/

export type TextareaProps = ComponentProps<"textarea"> & { variant?: "default" | "bare" };

function Textarea({ className, variant = "default", ...props }: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      {...props}
      className={cn(variant === "bare" ? bareTextareaClasses : textareaClasses, className)}
    />
  );
}

export { Textarea };
