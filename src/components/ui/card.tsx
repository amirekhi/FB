import * as React from "react"
import { ChevronDown, ChevronUp } from "lucide-react"
import { cn } from "@/lib/utils"

const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      // Hover lift lives on interactive surfaces (AppList / DynamicCard / Hierarchy) —
      // keep the base Card static so consumer hover classes are not diluted.
      "rounded-[1.75rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-card-foreground shadow-sm overflow-hidden",
      className
    )}
    style={{ height: '-webkit-fill-available' }}
    {...props}
  />
))
Card.displayName = "Card"

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-2 p-4", className)}
    {...props}
  />
))
CardHeader.displayName = "CardHeader"

const CardTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      "text-lg font-semibold leading-normal text-slate-900 dark:text-slate-200",
      className
    )}
    {...props}
  />
))
CardTitle.displayName = "CardTitle"

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-sm text-slate-600 dark:text-slate-400 leading-relaxed", className)}
    {...props}
  />
))
CardDescription.displayName = "CardDescription"

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-6 pt-4 border-slate-100 dark:border-slate-700", className)} {...props} />
))
CardContent.displayName = "CardContent"

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center p-6 pt-4", className)}
    {...props}
  />
))
CardFooter.displayName = "CardFooter"

interface CollapsibleCardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  description?: string;
  isCollapsed: boolean;
  onToggle: () => void;
}

const CollapsibleCardHeader = React.forwardRef<
  HTMLDivElement,
  CollapsibleCardHeaderProps
>(({ className, title, description, isCollapsed, onToggle, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50", className)}
    {...props}
  >
    <div className="flex-1">
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      {description && (
        <p className="text-sm text-slate-600 mt-1">{description}</p>
      )}
    </div>
    <button
      onClick={onToggle}
      className="p-1 rounded-lg hover:bg-slate-200 transition-colors"
    >
      {isCollapsed ? (
        <ChevronDown className="h-5 w-5 text-slate-600" />
      ) : (
        <ChevronUp className="h-5 w-5 text-slate-600" />
      )}
    </button>
  </div>
))
CollapsibleCardHeader.displayName = "CollapsibleCardHeader"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent, CollapsibleCardHeader }
