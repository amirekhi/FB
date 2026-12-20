import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-1.5 py-0.5 text-xs font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "text-violet-700 border-violet-200 bg-violet-50 hover:bg-violet-100 dark:text-violet-100 dark:border-violet-400/35 dark:bg-violet-500/20 dark:hover:bg-violet-500/30",
        secondary:
          "border-transparent bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700",
        destructive:
          "text-red-700 border-red-200 bg-red-50 hover:bg-red-100 dark:text-red-100 dark:border-red-400/35 dark:bg-red-500/20 dark:hover:bg-red-500/30",
        outline:
          "text-violet-700 border-violet-200 bg-violet-50 hover:bg-violet-100 dark:text-violet-100 dark:border-violet-400/35 dark:bg-violet-500/20 dark:hover:bg-violet-500/30",
        success:
          "text-emerald-700 border-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:text-emerald-100 dark:border-emerald-400/35 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30",
        warning:
          "text-amber-700 border-amber-200 bg-amber-50 hover:bg-amber-100 dark:text-amber-100 dark:border-amber-400/35 dark:bg-amber-500/20 dark:hover:bg-amber-500/30",
        info:
          "text-blue-700 border-blue-200 bg-blue-50 hover:bg-blue-100 dark:text-blue-100 dark:border-blue-400/35 dark:bg-blue-500/20 dark:hover:bg-blue-500/30",
        gradient:
          "text-violet-700 border-violet-200 bg-violet-50 hover:bg-violet-100 dark:text-violet-100 dark:border-violet-400/35 dark:bg-violet-500/20 dark:hover:bg-violet-500/30",
        muted:
          "text-slate-700 border-slate-200 bg-slate-50 hover:bg-slate-100 dark:text-slate-100 dark:border-slate-400/35 dark:bg-slate-500/20 dark:hover:bg-slate-500/30",
        slate:
          "text-slate-700 border-slate-200 bg-slate-50 hover:bg-slate-100 dark:text-slate-100 dark:border-slate-400/35 dark:bg-slate-500/20 dark:hover:bg-slate-500/30",
        gray:
          "text-slate-700 border-slate-200 bg-slate-50 hover:bg-slate-100 dark:text-slate-100 dark:border-slate-400/35 dark:bg-slate-500/20 dark:hover:bg-slate-500/30",
        zinc:
          "text-zinc-700 border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:text-zinc-100 dark:border-zinc-400/35 dark:bg-zinc-500/20 dark:hover:bg-zinc-500/30",
        neutral:
          "text-neutral-700 border-neutral-200 bg-neutral-50 hover:bg-neutral-100 dark:text-neutral-100 dark:border-neutral-400/35 dark:bg-neutral-500/20 dark:hover:bg-neutral-500/30",
        stone:
          "text-stone-700 border-stone-200 bg-stone-50 hover:bg-stone-100 dark:text-stone-100 dark:border-stone-400/35 dark:bg-stone-500/20 dark:hover:bg-stone-500/30",
        red:
          "text-red-700 border-red-200 bg-red-50 hover:bg-red-100 dark:text-red-100 dark:border-red-400/35 dark:bg-red-500/20 dark:hover:bg-red-500/30",
        orange:
          "text-orange-700 border-orange-200 bg-orange-50 hover:bg-orange-100 dark:text-orange-100 dark:border-orange-400/35 dark:bg-orange-500/20 dark:hover:bg-orange-500/30",
        amber:
          "text-amber-700 border-amber-200 bg-amber-50 hover:bg-amber-100 dark:text-amber-100 dark:border-amber-400/35 dark:bg-amber-500/20 dark:hover:bg-amber-500/30",
        yellow:
          "text-yellow-700 border-yellow-200 bg-yellow-50 hover:bg-yellow-100 dark:text-yellow-100 dark:border-yellow-400/35 dark:bg-yellow-500/20 dark:hover:bg-yellow-500/30",
        lime:
          "text-lime-700 border-lime-200 bg-lime-50 hover:bg-lime-100 dark:text-lime-100 dark:border-lime-400/35 dark:bg-lime-500/20 dark:hover:bg-lime-500/30",
        green:
          "text-green-700 border-green-200 bg-green-50 hover:bg-green-100 dark:text-green-100 dark:border-green-400/35 dark:bg-green-500/20 dark:hover:bg-green-500/30",
        emerald:
          "text-emerald-700 border-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:text-emerald-100 dark:border-emerald-400/35 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30",
        teal:
          "text-teal-700 border-teal-200 bg-teal-50 hover:bg-teal-100 dark:text-teal-100 dark:border-teal-400/35 dark:bg-teal-500/20 dark:hover:bg-teal-500/30",
        cyan:
          "text-cyan-700 border-cyan-200 bg-cyan-50 hover:bg-cyan-100 dark:text-cyan-100 dark:border-cyan-400/35 dark:bg-cyan-500/20 dark:hover:bg-cyan-500/30",
        sky:
          "text-sky-700 border-sky-200 bg-sky-50 hover:bg-sky-100 dark:text-sky-100 dark:border-sky-400/35 dark:bg-sky-500/20 dark:hover:bg-sky-500/30",
        blue:
          "text-blue-700 border-blue-200 bg-blue-50 hover:bg-blue-100 dark:text-blue-100 dark:border-blue-400/35 dark:bg-blue-500/20 dark:hover:bg-blue-500/30",
        indigo:
          "text-indigo-700 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 dark:text-indigo-100 dark:border-indigo-400/35 dark:bg-indigo-500/20 dark:hover:bg-indigo-500/30",
        violet:
          "text-violet-700 border-violet-200 bg-violet-50 hover:bg-violet-100 dark:text-violet-100 dark:border-violet-400/35 dark:bg-violet-500/20 dark:hover:bg-violet-500/30",
        purple:
          "text-purple-700 border-purple-200 bg-purple-50 hover:bg-purple-100 dark:text-purple-100 dark:border-purple-400/35 dark:bg-purple-500/20 dark:hover:bg-purple-500/30",
        fuchsia:
          "text-fuchsia-700 border-fuchsia-200 bg-fuchsia-50 hover:bg-fuchsia-100 dark:text-fuchsia-100 dark:border-fuchsia-400/35 dark:bg-fuchsia-500/20 dark:hover:bg-fuchsia-500/30",
        pink:
          "text-pink-700 border-pink-200 bg-pink-50 hover:bg-pink-100 dark:text-pink-100 dark:border-pink-400/35 dark:bg-pink-500/20 dark:hover:bg-pink-500/30",
        rose:
          "text-rose-700 border-rose-200 bg-rose-50 hover:bg-rose-100 dark:text-rose-100 dark:border-rose-400/35 dark:bg-rose-500/20 dark:hover:bg-rose-500/30",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.ComponentPropsWithoutRef<"div">,
    VariantProps<typeof badgeVariants> {}

const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(badgeVariants({ variant }), "text-[0.625rem] leading-snug", className)}
      {...props}
    />
  )
)
Badge.displayName = "Badge"

export { Badge, badgeVariants }
