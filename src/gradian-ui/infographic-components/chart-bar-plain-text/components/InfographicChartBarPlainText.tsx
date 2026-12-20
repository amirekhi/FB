'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React, { useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { niceInfographicTicks } from '../../shared/nice-ticks';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicChartBarPlainTextProps } from '../types';

export function InfographicChartBarPlainText({
  config,
  className,
}: InfographicChartBarPlainTextProps) {
  const { values } = config;
  const maxValue = useMemo(
    () => Math.max(...values.map((v) => v.value), 0),
    [values],
  );
  const ticks = useMemo(() => niceInfographicTicks(maxValue, 6), [maxValue]);
  const axisMax = ticks[ticks.length - 1] || 1;

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
        <div className="space-y-3 @sm:space-y-3.5">
          {values.map((row, index) => {
            const widthPct = Math.max(0, Math.min(100, (row.value / axisMax) * 100));
            const fill = infographicStepColor(index, row.color);
            return (
              <InfographicItemTooltip
                key={`${row.label}-${index}`}
                label={row.label}
                desc={row.desc}
                value={row.value}
                index={index}
                className="block w-full"
              >
                <button
                  type="button"
                  className="grid w-full grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-2 text-start outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 @sm:grid-cols-[4rem_minmax(0,1fr)_auto] @sm:gap-3"
                >
                  <span
                    className="truncate text-right text-xs font-medium text-slate-500 dark:text-slate-400 @sm:text-sm"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {row.label}
                  </span>
                  <div className="relative min-w-0">
                    <div
                      className="h-7 rounded-full transition-[width] duration-500 ease-out @sm:h-8"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: fill,
                        minWidth: row.value > 0 ? '0.75rem' : 0,
                      }}
                    />
                  </div>
                  <span
                    className="min-w-[2rem] text-sm font-bold tabular-nums text-slate-900 dark:text-slate-50 @sm:text-base"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {row.value}
                  </span>
                </button>
              </InfographicItemTooltip>
            );
          })}
        </div>
      </TooltipProvider>

      <div className="mt-3 grid grid-cols-[3.25rem_minmax(0,1fr)_auto] gap-2 @sm:grid-cols-[4rem_minmax(0,1fr)_auto] @sm:gap-3">
        <span aria-hidden />
        <div className="relative border-t border-slate-300 pt-1.5 dark:border-slate-600">
          <div className="pointer-events-none absolute inset-x-0 bottom-full h-[calc(100%+0.75rem)]">
            {ticks.slice(1).map((tick) => (
              <div
                key={tick}
                className="absolute bottom-0 top-0 w-px bg-slate-200/80 dark:bg-slate-700/70"
                style={{ left: `${(tick / axisMax) * 100}%` }}
              />
            ))}
          </div>
          <div className="relative h-5">
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute top-0 -translate-x-1/2 text-[10px] tabular-nums text-slate-400 dark:text-slate-500 @sm:text-xs"
                style={{
                  left: `${(tick / axisMax) * 100}%`,
                  fontFamily: CHART_FONT_FAMILY,
                }}
              >
                {tick}
              </span>
            ))}
          </div>
        </div>
        <span aria-hidden className="min-w-[2rem]" />
      </div>
    </figure>
  );
}
