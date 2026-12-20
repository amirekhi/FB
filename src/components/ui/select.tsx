import * as React from "react"
import * as SelectPrimitive from "@radix-ui/react-select"
import { Check, ChevronDown, ChevronUp, Folder } from "lucide-react"

import { cn } from "@/lib/utils"

const Select = SelectPrimitive.Root

const SelectGroup = SelectPrimitive.Group

const SelectValue = SelectPrimitive.Value

const SelectTrigger = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      "flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900/60 px-3 py-0 text-sm leading-5 text-slate-900 dark:text-slate-100 shadow-none placeholder:text-slate-400 dark:placeholder:text-slate-400 [&_[data-placeholder]]:text-slate-400 dark:[&_[data-placeholder]]:text-slate-400 ring-offset-background dark:ring-offset-slate-900 focus:outline-none focus:ring-1 focus:ring-violet-300 dark:focus:ring-violet-500 focus:ring-offset-1 focus:border-violet-400 dark:focus:border-violet-500 data-[state=open]:outline-none data-[state=open]:ring-1 data-[state=open]:ring-violet-300 dark:data-[state=open]:ring-violet-500 data-[state=open]:ring-offset-1 data-[state=open]:border-violet-400 dark:data-[state=open]:border-violet-500 cursor-pointer disabled:cursor-not-allowed data-disabled:cursor-not-allowed disabled:opacity-90 data-disabled:opacity-90 disabled:bg-slate-100 dark:disabled:bg-slate-800/55 disabled:text-slate-800 dark:disabled:text-slate-200 [&>div]:min-w-0 [&>div]:flex-1 [&>div]:overflow-hidden [&>div]:leading-5 transition-colors",
      className
    )}
    {...props}
  >
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="h-4 w-4 shrink-0 text-slate-600 dark:text-slate-300 opacity-70" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
))
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName

const SelectScrollUpButton = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.ScrollUpButton>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.ScrollUpButton>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.ScrollUpButton
    ref={ref}
    className={cn(
      "flex cursor-default items-center justify-center py-1 data-[state=hidden]:hidden",
      className
    )}
    {...props}
  >
    <ChevronUp className="h-4 w-4" />
  </SelectPrimitive.ScrollUpButton>
))
SelectScrollUpButton.displayName = SelectPrimitive.ScrollUpButton.displayName

const SelectScrollDownButton = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.ScrollDownButton>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.ScrollDownButton>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.ScrollDownButton
    ref={ref}
    className={cn(
      "flex cursor-default items-center justify-center py-1 data-[state=hidden]:hidden",
      className
    )}
    {...props}
  >
    <ChevronDown className="h-4 w-4" />
  </SelectPrimitive.ScrollDownButton>
))
SelectScrollDownButton.displayName =
  SelectPrimitive.ScrollDownButton.displayName

const SelectContent = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content> & {
    searchSlot?: React.ReactNode;
  }
>(({ className, children, position = "popper", searchSlot, dir, ...props }, ref) => {
  const resolvedDir =
    dir ??
    (typeof document !== "undefined"
      ? document.documentElement.getAttribute("dir") ?? undefined
      : undefined);

  return (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      dir={resolvedDir}
      className={cn(
        // Above elevated stack3 dialog content; also above nested elevated maximize
        // dialogs (stack 4 + stackDepth bump). Matches DIALOG_PORTAL_OVERLAY_Z.
        "relative z-10150 max-h-96 min-w-32 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-lg data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        position === "popper" &&
          "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
        searchSlot && "p-0",
        className
      )}
      position={position}
      {...props}
    >
      <div className="flex flex-col max-h-96">
        {searchSlot && (
          <div className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 rounded-t-xl">
            {searchSlot}
          </div>
        )}
        <SelectPrimitive.Viewport
          className={cn(
            "overflow-y-auto",
            // No top padding when search is present so sticky group labels sit flush under the search bar.
            searchSlot ? "px-1 pb-1 pt-0" : "p-1",
            // Cap height to available popper space (and 24rem); do NOT tie height to trigger — that hid the list.
            searchSlot
              ? "max-h-[min(calc(24rem-4.5rem),var(--radix-select-content-available-height,calc(24rem-4.5rem)))]"
              : "max-h-[min(24rem,var(--radix-select-content-available-height,24rem))]",
            position === "popper" && "w-full min-w-(--radix-select-trigger-width)"
          )}
          style={{
            scrollbarWidth: 'thin',
            scrollbarColor: 'rgba(156, 163, 175, 0.5) transparent',
          }}
        >
          {children}
        </SelectPrimitive.Viewport>
      </div>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
  );
});
SelectContent.displayName = SelectPrimitive.Content.displayName

const SelectLabel = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Label> & {
    icon?: React.ReactNode;
  }
>(({ className, icon, children, ...props }, ref) => (
  <SelectPrimitive.Label
    ref={ref}
    className={cn(
      "mx-1 my-0.5 flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 pe-2 ps-3 text-sm font-normal leading-5 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
      className
    )}
    {...props}
  >
    {icon || <Folder className="h-4 w-4 shrink-0" />}
    <span className="min-w-0 flex-1 leading-5 [overflow-wrap:anywhere]">{children}</span>
  </SelectPrimitive.Label>
))
SelectLabel.displayName = SelectPrimitive.Label.displayName

const SelectItem = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
      className={cn(
        "relative flex w-full cursor-pointer select-none items-center rounded-lg py-2 ps-8 pe-3 text-start text-sm leading-5 outline-none focus:bg-violet-50 dark:focus:bg-violet-900/30 focus:text-violet-900 dark:focus:text-violet-200 hover:bg-slate-50 dark:hover:bg-slate-700 data-disabled:pointer-events-none data-disabled:opacity-50 data-disabled:cursor-default data-[highlighted]:bg-violet-50 dark:data-[highlighted]:bg-violet-900/30 data-[highlighted]:text-violet-900 dark:data-[highlighted]:text-violet-200 transition-colors",
        className
      )}
    {...props}
  >
    <span className="absolute start-2 flex h-3.5 w-3.5 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="h-4 w-4" />
      </SelectPrimitive.ItemIndicator>
    </span>

    <SelectPrimitive.ItemText className="min-w-0 flex-1 leading-5">{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
))
SelectItem.displayName = SelectPrimitive.Item.displayName

const SelectSeparator = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Separator
    ref={ref}
    className={cn("-mx-1 my-1 h-px bg-slate-200 dark:bg-slate-700", className)}
    {...props}
  />
))
SelectSeparator.displayName = SelectPrimitive.Separator.displayName

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
}
