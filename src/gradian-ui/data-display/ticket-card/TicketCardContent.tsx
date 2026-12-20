"use client";

import React from "react";
import { cn } from "@/gradian-ui/shared/utils";

export interface TicketCardContentItem {
  label: React.ReactNode;
  value: React.ReactNode;
}

export interface TicketCardContentProps {
  /** Array of label/value pairs to display. */
  items: TicketCardContentItem[];
  /** Number of columns in the grid (1, 2, 3, etc.). Default 2. */
  colspan?: number;
  /**
   * Optional mobile column span override.
   * - When null/undefined: mobile uses `colspan`.
   * - When set (e.g. 1): mobile uses that value, and `colspan` applies from `md:` breakpoint upwards.
   */
  mobileColspan?: number | null;
  /** Optional class for the container. */
  className?: string;
}

const SoftRule = () => (
  <div
    className="h-px w-full bg-gradient-to-r from-transparent via-slate-300/80 to-transparent dark:via-slate-600/70"
    aria-hidden="true"
  />
);

const COLSPAN_CLASS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
};

const MD_COLSPAN_CLASS: Record<number, string> = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
};

export function TicketCardContent({
  items,
  colspan = 2,
  mobileColspan = null,
  className,
}: TicketCardContentProps) {
  if (!items.length) return null;

  const singleItem = items.length === 1;
  const effectiveColspan = singleItem ? 1 : colspan;
  const baseCols = COLSPAN_CLASS[effectiveColspan] ?? COLSPAN_CLASS[2];
  const mobileCols =
    mobileColspan != null
      ? COLSPAN_CLASS[mobileColspan] ?? COLSPAN_CLASS[1]
      : baseCols;
  const mdCols =
    mobileColspan != null ? MD_COLSPAN_CLASS[effectiveColspan] ?? MD_COLSPAN_CLASS[2] : '';

  return (
    <div className={cn("space-y-3 px-3 pb-3 sm:space-y-4 sm:px-5 sm:pb-4", className)}>
      <SoftRule />
      <div
        className={cn(
          singleItem ? 'flex justify-center' : cn('grid gap-2.5 sm:gap-3', mobileCols, mdCols),
        )}
      >
        {items.map((item, index) => (
          <div
            key={index}
            className={cn(
              'flex min-w-0 flex-col gap-1.5 rounded-2xl bg-slate-100/90 px-3 py-2.5 text-start shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-800 dark:ring-slate-600/80 sm:px-3.5 sm:py-3',
              singleItem && 'w-full max-w-[14rem] sm:max-w-xs',
            )}
          >
            <div className="min-w-0 text-start text-[11px] font-medium leading-snug text-slate-500 dark:text-slate-400 sm:text-xs">
              {item.label}
            </div>
            <div className="min-w-0 break-words text-start text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100 sm:text-[0.95rem]">
              {item.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
