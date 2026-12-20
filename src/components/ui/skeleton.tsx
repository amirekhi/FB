import { cn } from "@/lib/utils"

/**
 * Loading bone. Uses opacity pulse (GPU-friendly) — not a per-instance translateX
 * shimmer overlay, which janks when dozens of skeletons mount together.
 */
function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        // Light: slate-200 reads on white cards / page bg.
        "animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none dark:bg-slate-700/55",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
