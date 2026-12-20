'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React, { useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { InfographicIcon } from '../../shared/InfographicIcon';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicSequenceItem } from '../../shared/types';
import type { InfographicListPyramidBadgeCardProps } from '../types';

/** Split items into pyramid rows: 1, then 2, then 3, … */
function pyramidRows(items: InfographicSequenceItem[]): InfographicSequenceItem[][] {
  const rows: InfographicSequenceItem[][] = [];
  let offset = 0;
  let width = 1;
  while (offset < items.length) {
    rows.push(items.slice(offset, offset + width));
    offset += width;
    width += 1;
  }
  return rows;
}

function BadgeCard({
  item,
  index,
}: {
  item: InfographicSequenceItem;
  index: number;
}) {
  const color = infographicStepColor(index, item.color);
  return (
    <div className="flex w-full max-w-[13.5rem] flex-col items-center pt-3">
      <InfographicItemTooltip
        label={item.label}
        desc={item.desc}
        value={item.value}
        index={index}
        className="block w-full"
      >
        <button
          type="button"
          className="relative w-full rounded-2xl px-4 pb-4 pt-5 text-center shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
          style={{ backgroundColor: infographicSolidWash(color) }}
          aria-label={item.desc ? `${item.label}. ${item.desc}` : item.label}
        >
          <span
            className="absolute -top-3 start-3 z-[1] flex h-8 w-8 items-center justify-center rounded-full text-white shadow"
            style={{ backgroundColor: color }}
          >
            <InfographicIcon icon={item.icon} className="h-4 w-4 text-white" style={{ color: '#fff' }} />
          </span>
          <p
            className="text-sm font-bold text-slate-900 dark:text-slate-50"
            style={{ fontFamily: CHART_FONT_FAMILY }}
          >
            {item.label}
          </p>
          {item.value != null ? (
            <p
              className="mt-2 text-3xl font-black tracking-tight text-slate-900 dark:text-slate-50"
              style={{ fontFamily: CHART_FONT_FAMILY }}
            >
              {Math.round(item.value)}
            </p>
          ) : null}
        </button>
      </InfographicItemTooltip>
      {item.desc ? (
        <p
          className="mt-2 max-w-[12rem] text-center text-[11px] leading-snug text-slate-500 dark:text-slate-400"
          style={{ fontFamily: CHART_FONT_FAMILY }}
        >
          {item.desc}
        </p>
      ) : null}
    </div>
  );
}

export function InfographicListPyramidBadgeCard({
  config,
  className,
}: InfographicListPyramidBadgeCardProps) {
  const rows = useMemo(() => pyramidRows(config.sequences), [config.sequences]);
  let runningIndex = 0;

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-5 @sm:gap-6">
        {rows.map((row, rowIndex) => {
          const start = runningIndex;
          runningIndex += row.length;
          return (
            <div
              key={`row-${rowIndex}`}
              className="flex w-full flex-wrap items-start justify-center gap-4 @sm:gap-5"
            >
              {row.map((item, i) => (
                <BadgeCard
                  key={`${item.label}-${start + i}`}
                  item={item}
                  index={start + i}
                />
              ))}
            </div>
          );
        })}
      </div>
      </TooltipProvider>
    </figure>
  );
}
