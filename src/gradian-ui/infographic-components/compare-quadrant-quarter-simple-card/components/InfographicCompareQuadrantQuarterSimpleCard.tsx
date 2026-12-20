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
import type { InfographicCompareQuadrantQuarterSimpleCardProps } from '../types';

export function InfographicCompareQuadrantQuarterSimpleCard({
  config,
  className,
}: InfographicCompareQuadrantQuarterSimpleCardProps) {
  const cells = config.compares.slice(0, 4);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <div className="relative mx-auto max-w-3xl">
        {/* Cross axes — physical LTR coords so RTL does not flip arrow glyphs */}
        <div
          aria-hidden
          dir="ltr"
          className="pointer-events-none absolute inset-0 z-[1] hidden @sm:block"
        >
          <div className="absolute left-1/2 top-3 bottom-3 w-px -translate-x-1/2 border-l border-dashed border-slate-300 dark:border-slate-600" />
          <div className="absolute top-1/2 left-3 right-3 h-px -translate-y-1/2 border-t border-dashed border-slate-300 dark:border-slate-600" />
          <span className="absolute left-1/2 top-1 -translate-x-1/2 text-slate-400">▲</span>
          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-slate-400">▼</span>
          <span className="absolute left-1 top-1/2 -translate-y-1/2 text-slate-400">◀</span>
          <span className="absolute right-1 top-1/2 -translate-y-1/2 text-slate-400">▶</span>
        </div>

        <div className="relative z-[2] grid grid-cols-1 gap-3 @sm:grid-cols-2 @sm:gap-4">
          {cells.map((cell, index) => {
            const fill = infographicStepColor(index, cell.color);
            return (
              <InfographicItemTooltip
                key={`${cell.label}-${index}`}
                label={cell.label}
                desc={cell.desc}
                index={index}
                className="block w-full"
              >
                <button
                  type="button"
                  className="w-full rounded-2xl p-4 text-start shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 @sm:p-5"
                  style={{ backgroundColor: fill }}
                >
                  <div className="mb-3 text-white/95">
                    <InfographicIcon
                      icon={cell.icon}
                      className="h-6 w-6"
                      style={{ color: '#fff' }}
                    />
                  </div>
                  <h4
                    className="text-sm font-bold leading-snug text-slate-900 @sm:text-[15px]"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {cell.label}
                  </h4>
                  {cell.desc ? (
                    <p
                      className="mt-1.5 text-xs leading-relaxed text-slate-800/85 @sm:text-sm"
                      style={{ fontFamily: CHART_FONT_FAMILY }}
                    >
                      {cell.desc}
                    </p>
                  ) : null}
                </button>
              </InfographicItemTooltip>
            );
          })}
        </div>
      </div>
      </TooltipProvider>
    </figure>
  );
}
