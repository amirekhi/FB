import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-full text-xs font-semibold transition-all duration-200 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 active:scale-95",
  {
    variants: {
      variant: {
        default: "bg-slate-800 text-white shadow-sm hover:bg-slate-900 hover:shadow-md dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white",
        destructive:
          "bg-red-500 text-white shadow-sm hover:bg-red-600 hover:shadow-md dark:bg-red-600 dark:text-white dark:hover:bg-red-700",
        outline:
          "border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50 hover:shadow-md dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-700",
        secondary:
          "bg-slate-100 text-slate-900 hover:bg-slate-200 shadow-sm hover:shadow-md dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600",
        ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100",
        link: "text-slate-700 underline-offset-4 hover:underline hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100",
        gradient: "bg-gradient-to-r from-slate-700 to-slate-900 dark:from-slate-200 dark:to-white hover:from-slate-800 hover:to-black dark:hover:from-white dark:hover:to-slate-100 text-white dark:text-slate-900 shadow-sm",
        square:
          "h-10 min-h-10 w-10 min-w-10 p-0 shrink-0 gap-0 rounded-full border border-slate-200/80 bg-slate-100 shadow-none [&_svg]:block [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 hover:border-slate-300/90 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.06] dark:hover:border-white/14 dark:hover:bg-white/[0.1] text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-slate-50",
        squareGradient:
          "h-10 min-h-10 w-10 min-w-10 p-0 shrink-0 gap-0 rounded-full border border-slate-200/80 bg-slate-100 shadow-none [&_svg]:block [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 hover:border-slate-300/90 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.06] dark:hover:border-white/14 dark:hover:bg-white/[0.1] text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-slate-50",
        squareAmber:
          "h-10 min-h-10 w-10 min-w-10 p-0 shrink-0 gap-0 rounded-full border-2 border-amber-200/90 bg-amber-100 shadow-none [&_svg]:block [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 hover:border-amber-300 hover:bg-amber-50 dark:border-amber-500/35 dark:bg-amber-500/15 dark:hover:border-amber-400/45 dark:hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 hover:text-amber-900 dark:hover:text-amber-100",
        squareSky:
          "h-10 min-h-10 w-10 min-w-10 p-0 shrink-0 gap-0 rounded-full border-2 border-sky-200/90 bg-sky-100 shadow-none [&_svg]:block [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 hover:border-sky-300 hover:bg-sky-50 dark:border-sky-500/35 dark:bg-sky-500/15 dark:hover:border-sky-400/45 dark:hover:bg-sky-500/25 text-sky-800 dark:text-sky-200 hover:text-sky-900 dark:hover:text-sky-100",
        squareCyan:
          "h-10 min-h-10 w-10 min-w-10 p-0 shrink-0 gap-0 rounded-full border-2 border-cyan-400 bg-cyan-500 shadow-sm [&_svg]:block [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 hover:border-cyan-500 hover:bg-cyan-600 dark:border-cyan-400 dark:bg-cyan-500 dark:hover:border-cyan-300 dark:hover:bg-cyan-400 text-white hover:text-white dark:text-white dark:hover:text-white",
        squareViolet:
          "h-10 min-h-10 w-10 min-w-10 p-0 shrink-0 gap-0 rounded-full border-2 border-violet-400 bg-violet-500 shadow-sm [&_svg]:block [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 hover:border-violet-500 hover:bg-violet-600 dark:border-violet-400 dark:bg-violet-500 dark:hover:border-violet-300 dark:hover:bg-violet-400 text-white hover:text-white dark:text-white dark:hover:text-white",
      },
      size: {
        default: "h-10 px-6 py-2",
        xs: "h-6 w-6 rounded-full",
        sm: "h-9 rounded-full px-4 text-xs",
        lg: "h-12 rounded-full px-8 text-base",
        icon: "h-10 w-10 p-0 rounded-full",
        "icon-sm": "h-8 w-8 p-0 rounded-full",
        xl: "h-14 rounded-full px-10 text-lg",
      },
    },
    compoundVariants: [
      {
        variant: ["square", "squareGradient", "squareAmber", "squareSky", "squareCyan", "squareViolet"],
        size: ["default", "sm", "lg", "xs", "xl", "icon", "icon-sm"],
        class: "h-10 min-h-10 w-10 min-w-10 p-0 px-0",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  tooltipText?: string
  tooltipSide?: "top" | "right" | "bottom" | "left"
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, tooltipText, tooltipSide = "top", ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    const isIconSized = size === "icon" || size === "icon-sm" || size === "xs"
    const button = (
      <Comp
        className={cn(
          buttonVariants({ variant, size }),
          isIconSized ? "gap-0" : "gap-2",
          // Apply consumer classes last so dark-mode overrides (e.g. nav Today) win.
          className
        )}
        ref={ref}
        {...props}
      />
    )
    if (!tooltipText) return button
    return (
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          {/*
           * asChild merges tooltip trigger behaviour onto the <span>.
           * The span always receives pointer events even when the inner
           * button has disabled:pointer-events-none, and avoids the
           * invalid <button><button> nesting error.
           */}
          <TooltipTrigger asChild>
            <span tabIndex={-1} className="inline-flex focus:outline-none">
              {button}
            </span>
          </TooltipTrigger>
          <TooltipContent side={tooltipSide}>{tooltipText}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
