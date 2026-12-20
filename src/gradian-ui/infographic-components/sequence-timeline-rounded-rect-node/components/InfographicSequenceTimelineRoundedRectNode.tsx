'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { INFOGRAPHIC_STEP_PALETTE, infographicStepColor } from '../../shared/palette';
import type { InfographicSequenceTimelineRoundedRectNodeProps } from '../types';

export function InfographicSequenceTimelineRoundedRectNode({
  config,
  className,
}: InfographicSequenceTimelineRoundedRectNodeProps) {
  const items = config.sequences;
  const gradient = items
    .map((_, i) => infographicStepColor(i))
    .concat(INFOGRAPHIC_STEP_PALETTE[0]!)
    .join(', ');

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <ol className="relative mx-auto max-w-2xl space-y-4 ps-0">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-2 start-[4.25rem] w-0.5 -translate-x-1/2 rounded-full @sm:start-[5rem]"
          style={{ background: `linear-gradient(180deg, ${gradient})` }}
        />
        {items.map((item, index) => {
          const color = infographicStepColor(index, item.color);
          return (
            <li
              key={`${item.label}-${index}`}
              className="relative grid grid-cols-[3.5rem_1.25rem_1fr] items-center gap-2 @sm:grid-cols-[4.5rem_1.5rem_1fr] @sm:gap-3"
            >
              <p
                className="text-end text-[11px] font-bold uppercase tracking-wide text-slate-800 dark:text-slate-200 @sm:text-xs"
                style={{ fontFamily: CHART_FONT_FAMILY }}
              >
                Step {index + 1}
              </p>
              <span
                className="relative z-[1] mx-auto h-3 w-3 rounded-full ring-4 ring-white dark:ring-slate-950"
                style={{ backgroundColor: color }}
              />
              <InfographicItemTooltip
                label={item.label}
                desc={item.desc}
                value={item.value}
                time={item.time}
                index={index}
                className="min-w-0"
              >
                <button
                  type="button"
                  className="w-full rounded-full border-2 px-4 py-2.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 @sm:px-5"
                  style={{
                    borderColor: color,
                    backgroundColor: infographicSolidWash(color),
                  }}
                  aria-label={item.desc ? `${item.label}. ${item.desc}` : item.label}
                >
                  <p
                    className="text-sm font-semibold text-slate-900 dark:text-slate-50"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {item.label}
                  </p>
                  {item.desc ? (
                    <p
                      className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400"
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
      </ol>
      </TooltipProvider>
    </figure>
  );
}
