"use client"

import * as React from "react"
import * as TooltipPrimitive from "@radix-ui/react-tooltip"

import { cn } from "@/lib/utils"

const TooltipProvider = TooltipPrimitive.Provider

const Tooltip = TooltipPrimitive.Root

const TooltipTrigger = TooltipPrimitive.Trigger

function resolveDocumentDir(): "rtl" | "ltr" | undefined {
  if (typeof document === "undefined") return undefined
  const rootDir =
    document.documentElement?.getAttribute("dir") ||
    document.body?.getAttribute("dir") ||
    ""
  if (rootDir === "rtl" || rootDir === "ltr") return rootDir
  return undefined
}

const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 4, dir, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      // Portals escape dialog/local dir scopes; inherit page dir unless overridden.
      dir={dir ?? resolveDocumentDir()}
      className={cn(
        "z-10150 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 !bg-white dark:!bg-slate-800 opacity-100 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 shadow-md dark:shadow-lg animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        className
      )}
      {...props}
    />
  </TooltipPrimitive.Portal>
))
TooltipContent.displayName = TooltipPrimitive.Content.displayName

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }

