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
import type { InfographicListGridCompactCardProps } from '../types';

export function InfographicListGridCompactCard({
  config,
  className,
}: InfographicListGridCompactCardProps) {
  const items = config.sequences;

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <ul className="grid grid-cols-1 gap-x-4 gap-y-6 @sm:grid-cols-2 @lg:grid-cols-3">
        {items.map((item, index) => {
          const color = infographicStepColor(index, item.color);
          return (
            <li key={`${item.label}-${index}`} className="flex flex-col">
              <InfographicItemTooltip
                label={item.label}
                desc={item.desc}
                value={item.value}
                index={index}
                className="block w-full"
              >
                <button
                  type="button"
                  className="relative w-full overflow-hidden rounded-xl bg-white text-start shadow-sm ring-1 ring-slate-200/70 outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 dark:bg-slate-900 dark:ring-slate-700"
                  aria-label={item.desc ? `${item.label}. ${item.desc}` : item.label}
                >
                <span
                  aria-hidden
                  className="absolute inset-y-0 start-0 w-1.5"
                  style={{ backgroundColor: color }}
                />
                <div className="flex items-start justify-between gap-3 px-4 py-3 ps-5">
                  <div className="flex min-w-0 items-center gap-2">
                    <InfographicIcon
                      icon={item.icon}
                      className="h-4 w-4 shrink-0 text-slate-400"
                    />
                    <p
                      className="truncate text-sm font-bold text-slate-900 dark:text-slate-50"
                      style={{ fontFamily: CHART_FONT_FAMILY }}
                    >
                      {item.label}
                    </p>
                  </div>
                  {item.value != null ? (
                    <p
                      className="shrink-0 text-2xl font-black tracking-tight text-slate-900 dark:text-slate-50"
                      style={{ fontFamily: CHART_FONT_FAMILY }}
                    >
                      {Math.round(item.value)}
                    </p>
                  ) : null}
                </div>
                </button>
              </InfographicItemTooltip>
              {item.desc ? (
                <p
                  className="mt-2 px-1 text-center text-[11px] leading-snug text-slate-500 dark:text-slate-400"
                  style={{ fontFamily: CHART_FONT_FAMILY }}
                >
                  {item.desc}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      </TooltipProvider>
    </figure>
  );
}
