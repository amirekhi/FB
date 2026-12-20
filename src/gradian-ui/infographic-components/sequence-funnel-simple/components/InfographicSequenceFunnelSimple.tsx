'use client';

import React, { useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { InfographicIcon } from '../../shared/InfographicIcon';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { formatInfographicStepNumber } from '../../shared/parse-infographic-component-syntax.util';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicSequenceFunnelSimpleProps } from '../types';

/** Continuous funnel taper: wide at top → narrow at bottom. */
function funnelInsets(index: number, n: number): { top: number; bottom: number } {
  const maxInset = 34;
  const top = (index / n) * maxInset;
  const bottom = ((index + 1) / n) * maxInset;
  return { top, bottom };
}

function TrapezoidBand({
  color,
  topInset,
  bottomInset,
  icon,
}: {
  color: string;
  topInset: number;
  bottomInset: number;
  icon?: string;
}) {
  const d = `M ${topInset} 0 L ${100 - topInset} 0 L ${100 - bottomInset} 100 L ${bottomInset} 100 Z`;
  return (
    <div className="relative h-14 w-full @md:h-16">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path d={d} fill={color} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <InfographicIcon icon={icon} className="h-5 w-5 drop-shadow-sm @md:h-6 @md:w-6" style={{ color: '#fff' }} />
      </div>
    </div>
  );
}

export function InfographicSequenceFunnelSimple({
  config,
  className,
}: InfographicSequenceFunnelSimpleProps) {
  const items = config.sequences;
  const n = Math.max(items.length, 1);

  const rows = useMemo(
    () =>
      items.map((item, index) => {
        const insets = funnelInsets(index, n);
        return {
          item,
          index,
          color: infographicStepColor(index, item.color),
          ...insets,
        };
      }),
    [items, n],
  );

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <ol className="mx-auto flex w-full max-w-6xl flex-col gap-2.5 @md:gap-3">
        {rows.map((row) => (
          <li
            key={`${row.item.label}-${row.index}`}
            className="grid grid-cols-1 items-stretch gap-2 @md:grid-cols-[minmax(0,1.35fr)_minmax(12rem,38%)] @md:gap-4"
          >
            <InfographicItemTooltip
              label={row.item.label}
              desc={row.item.desc}
              value={row.item.value}
              index={row.index}
              className="order-2 @md:order-1"
            >
            <button
              type="button"
              className="flex w-full flex-col justify-center rounded-2xl border px-4 py-3.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 @md:px-5 @md:text-end"
              style={{
                borderColor: `${row.color}40`,
                backgroundColor: infographicSolidWash(row.color, 0.9),
              }}
              aria-label={row.item.desc ? `${row.item.label}. ${row.item.desc}` : row.item.label}
            >
              <div className={cn('mb-1.5 flex items-center gap-2 @md:justify-end')}>
                <span
                  className="inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-[10px] font-black text-white"
                  style={{ backgroundColor: row.color, fontFamily: CHART_FONT_FAMILY }}
                >
                  {formatInfographicStepNumber(row.index)}
                </span>
                <p
                  className="text-sm font-bold text-slate-900 dark:text-slate-50"
                  style={{ fontFamily: CHART_FONT_FAMILY }}
                >
                  {row.item.label}
                </p>
              </div>
              {row.item.desc ? (
                <p
                  className="text-[11px] leading-snug text-slate-600 dark:text-slate-400 @md:text-xs"
                  style={{ fontFamily: CHART_FONT_FAMILY }}
                >
                  {row.item.desc}
                </p>
              ) : null}
            </button>
            </InfographicItemTooltip>

            <div className="order-1 @md:order-2">
              <TrapezoidBand
                color={row.color}
                topInset={row.top}
                bottomInset={row.bottom}
                icon={row.item.icon}
              />
            </div>
          </li>
        ))}
      </ol>
      </TooltipProvider>
    </figure>
  );
}
