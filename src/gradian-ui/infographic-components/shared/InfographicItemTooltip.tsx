'use client';

import React from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { resolveInfographicTextDir } from './infographic-dir.util';
import { formatInfographicStepNumber } from './parse-infographic-component-syntax.util';

export type InfographicItemTooltipProps = {
  label: string;
  desc?: string;
  value?: string | number;
  time?: string;
  /** Zero-based step index — shows as 01, 02, … when provided. */
  index?: number;
  side?: 'top' | 'bottom' | 'left' | 'right';
  delayDuration?: number;
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
};

export function InfographicItemTooltipBody({
  label,
  desc,
  value,
  time,
  index,
}: Omit<InfographicItemTooltipProps, 'children' | 'side' | 'delayDuration' | 'className' | 'contentClassName'>) {
  return (
    <div
      dir={resolveInfographicTextDir(label, desc, time, value != null ? String(value) : undefined)}
      className="flex min-w-[10rem] max-w-xs flex-col gap-1 text-center"
      style={{ fontFamily: CHART_FONT_FAMILY }}
    >
      {index != null || time ? (
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
          {index != null ? formatInfographicStepNumber(index) : null}
          {index != null && time ? ' · ' : null}
          {time ?? null}
        </span>
      ) : null}
      <span className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-50">
        {label}
      </span>
      {value != null && value !== '' ? (
        <span className="text-base font-semibold tabular-nums tracking-tight text-slate-900 dark:text-slate-50">
          {value}
        </span>
      ) : null}
      {desc ? (
        <span className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">{desc}</span>
      ) : null}
    </div>
  );
}

/**
 * Shared hover/focus tooltip for infographic items (labels, cards, hotspots).
 * Always shows full label + optional desc/value — use when UI truncates or wraps.
 */
export function InfographicItemTooltip({
  label,
  desc,
  value,
  time,
  index,
  side = 'top',
  delayDuration = 160,
  className,
  contentClassName,
  children,
}: InfographicItemTooltipProps) {
  const trigger = className
    ? (
        <span className={cn('inline-flex max-w-full outline-none', className)}>
          {children}
        </span>
      )
    : children;

  return (
    <Tooltip delayDuration={delayDuration}>
      <TooltipTrigger asChild>{trigger}</TooltipTrigger>
      <TooltipContent
        side={side}
        sideOffset={8}
        className={cn('px-3 py-2.5', contentClassName)}
      >
        <InfographicItemTooltipBody
          label={label}
          desc={desc}
          value={value}
          time={time}
          index={index}
        />
      </TooltipContent>
    </Tooltip>
  );
}
