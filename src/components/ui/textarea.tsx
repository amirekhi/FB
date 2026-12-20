import React from "react"
import { cn } from "@/lib/utils"
import { FORM_TEXTAREA_BASE_CLASSES } from "@/gradian-ui/shared/configs/ui-config"

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          FORM_TEXTAREA_BASE_CLASSES,
          "flex min-h-[80px]",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)

Textarea.displayName = "Textarea"
