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
import type { InfographicSequenceTimelineSimpleProps } from '../types';

export function InfographicSequenceTimelineSimple({
  config,
  className,
}: InfographicSequenceTimelineSimpleProps) {
  const items = config.sequences;

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <ol className="relative mx-auto max-w-xl space-y-0 ps-0">
        {items.map((item, index) => {
          const color = infographicStepColor(index, item.color);
          const nextColor =
            index < items.length - 1
              ? infographicStepColor(index + 1, items[index + 1]?.color)
              : color;
          const isLast = index === items.length - 1;
          return (
            <li
              key={`${item.label}-${index}`}
              className="relative grid grid-cols-[1.25rem_1fr] gap-3 pb-6 last:pb-0 @sm:gap-4"
            >
              <div className="relative flex flex-col items-center">
                <span
                  className="relative z-[1] mt-1.5 h-3 w-3 rounded-full ring-4 ring-white dark:ring-slate-950"
                  style={{ backgroundColor: color }}
                />
                {!isLast ? (
                  <span
                    aria-hidden
                    className="mt-1 w-0.5 flex-1 min-h-[2.5rem] rounded-full"
                    style={{
                      background: `linear-gradient(180deg, ${color}, ${nextColor})`,
                    }}
                  />
                ) : null}
              </div>
              <InfographicItemTooltip
                label={item.label}
                desc={item.desc}
                value={item.value}
                time={item.time}
                index={index}
                className="min-w-0 flex-1 pt-0.5"
              >
                <button
                  type="button"
                  className="flex w-full items-start gap-2 text-start outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 rounded-md"
                  aria-label={item.desc ? `${item.label}. ${item.desc}` : item.label}
                >
                  <InfographicIcon
                    icon={item.icon}
                    className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  />
                  <div className="min-w-0">
                    <p
                      className="text-sm font-bold text-slate-900 dark:text-slate-50"
                      style={{ fontFamily: CHART_FONT_FAMILY }}
                    >
                      {item.label}
                    </p>
                    {item.desc ? (
                      <p
                        className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400 @sm:text-xs"
                        style={{ fontFamily: CHART_FONT_FAMILY }}
                      >
                        {item.desc}
                      </p>
                    ) : null}
                  </div>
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
