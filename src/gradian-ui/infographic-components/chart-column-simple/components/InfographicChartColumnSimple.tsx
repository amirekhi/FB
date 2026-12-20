'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React, { useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicChartColumnSimpleProps } from '../types';

export function InfographicChartColumnSimple({
  config,
  className,
}: InfographicChartColumnSimpleProps) {
  const { values } = config;
  const maxValue = useMemo(
    () => Math.max(...values.map((v) => v.value), 1),
    [values],
  );

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
        <ol className="flex items-end justify-between gap-2 @sm:gap-4 @md:gap-6">
          {values.map((row, index) => {
            const heightPct = Math.max(8, (row.value / maxValue) * 100);
            const fill = infographicStepColor(index, row.color);
            return (
              <li
                key={`${row.label}-${index}`}
                className="flex min-w-0 flex-1 flex-col items-center"
              >
                <InfographicItemTooltip
                  label={row.label}
                  desc={row.desc}
                  value={row.value}
                  index={index}
                  className="flex w-full flex-col items-center"
                >
                  <button
                    type="button"
                    className="flex w-full flex-col items-center outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 rounded-md"
                    aria-label={row.desc ? `${row.label}: ${row.value}. ${row.desc}` : `${row.label}: ${row.value}`}
                  >
                    <span
                      className="mb-2 text-sm font-bold tabular-nums text-slate-900 dark:text-slate-50 @sm:text-base"
                      style={{ fontFamily: CHART_FONT_FAMILY }}
                    >
                      {row.value}
                    </span>
                    <div className="flex h-40 w-full max-w-[4.5rem] items-end justify-center @sm:h-48 @md:h-56 @md:max-w-[5.5rem]">
                      <div
                        className="w-full rounded-t-2xl transition-[height] duration-500 ease-out"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: fill,
                          minHeight: '1.25rem',
                        }}
                      />
                    </div>
                    <p
                      className="mt-3 text-center text-sm font-semibold text-slate-800 dark:text-slate-100"
                      style={{ fontFamily: CHART_FONT_FAMILY }}
                    >
                      {row.label}
                    </p>
                    {row.desc ? (
                      <p
                        className="mt-1 line-clamp-3 max-w-[9rem] text-center text-[11px] leading-snug text-slate-500 dark:text-slate-400 @sm:max-w-[11rem] @sm:text-xs"
                        style={{ fontFamily: CHART_FONT_FAMILY }}
                      >
                        {row.desc}
                      </p>
                    ) : null}
                  </button>
                </InfographicItemTooltip>
              </li>
            );
          })}
        </ol>
      </TooltipProvider>
    </figure>
  );
}
