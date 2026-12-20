'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { InfographicIcon } from '../../shared/InfographicIcon';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicListGridProgressCardProps } from '../types';

export function InfographicListGridProgressCard({
  config,
  className,
}: InfographicListGridProgressCardProps) {
  const items = config.sequences;

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <ul className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @lg:grid-cols-3">
        {items.map((item, index) => {
          const color = infographicStepColor(index, item.color);
          const pct = Math.max(0, Math.min(100, item.value ?? 0));
          return (
            <li key={`${item.label}-${index}`}>
            <InfographicItemTooltip
              label={item.label}
              desc={item.desc}
              value={`${Math.round(pct)}%`}
              index={index}
              className="block w-full"
            >
            <button
              type="button"
              className="w-full rounded-2xl border border-slate-200/80 bg-white p-4 text-start shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 dark:border-slate-800 dark:bg-slate-900/60"
              aria-label={item.desc ? `${item.label}. ${item.desc}` : item.label}
            >
              <div className="flex items-center gap-2">
                <InfographicIcon
                  icon={item.icon}
                  className="h-5 w-5 text-slate-400"
                />
                <p
                  className="text-sm font-semibold text-slate-800 dark:text-slate-100"
                  style={{ fontFamily: CHART_FONT_FAMILY }}
                >
                  {item.label}
                </p>
              </div>
              <p
                className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50"
                style={{ fontFamily: CHART_FONT_FAMILY }}
              >
                {Math.round(pct)}%
              </p>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full transition-[width] duration-700 ease-out"
                  style={{ width: `${pct}%`, backgroundColor: color }}
                />
              </div>
              {item.desc ? (
                <p
                  className="mt-3 text-[11px] leading-snug text-slate-500 dark:text-slate-400"
                  style={{ fontFamily: CHART_FONT_FAMILY }}
                >
                  {item.desc}
                </p>
              ) : null}
            </button>
            </InfographicItemTooltip>
            </li>
          );
        })}
      </ul>
      </TooltipProvider>
    </figure>
  );
}
