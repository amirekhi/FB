import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type RichSelectBadgeProps = {
  children: ReactNode;
  className?: string;
};

/** Compact trailing pill for rich select rows (env, status, capability, …). */
export function RichSelectBadge({ children, className }: RichSelectBadgeProps) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full border border-slate-200/80 px-2 py-0.5 text-[10px] uppercase tracking-wide text-slate-500 dark:border-white/[0.1] dark:text-zinc-400",
        className,
      )}
    >
      {children}
    </span>
  );
}
