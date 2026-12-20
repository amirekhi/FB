'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { INFOGRAPHIC_STEP_PALETTE, infographicStepColor } from '../../shared/palette';
import type { InfographicCompareSwotProps } from '../types';

function hexToRgba(hex: string, alpha: number): string {
  const raw = hex.replace('#', '');
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw;
  if (full.length !== 6) return `rgba(148, 163, 184, ${alpha})`;
  const n = Number.parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function InfographicCompareSwot({
  config,
  className,
}: InfographicCompareSwotProps) {
  const columns = config.compares.slice(0, 4);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <div className="overflow-hidden rounded-2xl border border-slate-200/70 dark:border-slate-700/60">
        <div
          className={cn(
            'grid grid-cols-1 @sm:grid-cols-2',
            columns.length >= 4 ? '@lg:grid-cols-4' : '',
          )}
        >
          {columns.map((column, index) => {
            const color =
              column.color?.trim() ||
              INFOGRAPHIC_STEP_PALETTE[index] ||
              infographicStepColor(index);
            const letter = (column.label.trim()[0] || '?').toUpperCase();
            return (
              <section
                key={`${column.label}-${index}`}
                className={cn(
                  'flex min-w-0 flex-col border-slate-200/70 dark:border-slate-700/60',
                  index > 0 && 'border-t @sm:border-t-0',
                  index % 2 === 1 && '@sm:border-s',
                  index >= 2 && '@sm:border-t @lg:border-t-0',
                  index > 0 && '@lg:border-s',
                )}
              >
                <InfographicItemTooltip
                  label={column.label}
                  desc={column.desc}
                  index={index}
                  className="block w-full"
                >
                  <button
                    type="button"
                    className="relative w-full overflow-hidden px-3 py-6 text-center outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 @sm:py-7"
                    style={{ backgroundColor: color }}
                  >
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 opacity-30"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(-45deg, transparent, transparent 7px, rgba(15,23,42,0.14) 7px, rgba(15,23,42,0.14) 14px)',
                    }}
                  />
                  <p
                    className="relative text-4xl font-black tracking-tight text-slate-900 @sm:text-5xl"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {letter}
                  </p>
                  <p
                    className="relative mt-1 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-900/85"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {column.label}
                  </p>
                  </button>
                </InfographicItemTooltip>

                <ul
                  className="flex flex-1 flex-col gap-1.5 px-3 py-3 @sm:gap-2 @sm:px-3.5 @sm:py-4"
                  style={{ backgroundColor: hexToRgba(color, 0.2) }}
                >
                  {column.children.map((child, childIndex) => (
                    <li key={`${child.label}-${childIndex}`}>
                      <InfographicItemTooltip
                        label={child.label}
                        desc={child.desc}
                        index={childIndex}
                        className="block w-full"
                      >
                        <button
                          type="button"
                          className="flex w-full items-start gap-1.5 text-start text-[11px] leading-snug text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 dark:text-slate-100 @sm:text-xs"
                          style={{ fontFamily: CHART_FONT_FAMILY }}
                        >
                          <span
                            className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                            aria-hidden
                          />
                          <span className="font-medium">{child.label}</span>
                        </button>
                      </InfographicItemTooltip>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
      </TooltipProvider>
    </figure>
  );
}
