'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { INFOGRAPHIC_STEP_PALETTE, infographicStepColor } from '../../shared/palette';
import type { InfographicCompareHierarchyRowLetterCardCompactCardProps } from '../types';

export function InfographicCompareHierarchyRowLetterCardCompactCard({
  config,
  className,
}: InfographicCompareHierarchyRowLetterCardCompactCardProps) {
  const columns = config.compares;

  return (
    <figure
      {...infographicFigureProps(
        config,
        className,
        'rounded-2xl bg-slate-50/80 p-3 @sm:p-5 dark:bg-slate-900/40',
      )}
    >
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <div
        className={cn(
          'grid gap-4',
          columns.length >= 2 ? '@md:grid-cols-2' : 'grid-cols-1',
        )}
      >
        {columns.map((column, index) => {
          const color =
            column.color?.trim() ||
            (index === 0
              ? INFOGRAPHIC_STEP_PALETTE[0]!
              : index === 1
                ? INFOGRAPHIC_STEP_PALETTE[1]!
                : infographicStepColor(index));
          const letter = (column.label.trim()[0] || '?').toUpperCase();
          const footer =
            column.desc ||
            column.children[column.children.length - 1]?.desc;

          return (
            <div key={`${column.label}-${index}`} className="min-w-0">
              <InfographicItemTooltip
                label={column.label}
                desc={column.desc}
                index={index}
                className="mb-3 block w-full"
              >
                <button
                  type="button"
                  className="relative w-full overflow-hidden rounded-xl px-4 py-5 text-center shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
                  style={{ backgroundColor: color }}
                >
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 opacity-25"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(-45deg, transparent, transparent 8px, rgba(15,23,42,0.12) 8px, rgba(15,23,42,0.12) 16px)',
                  }}
                />
                <p
                  className="relative text-5xl font-black tracking-tight text-slate-900 @sm:text-6xl"
                  style={{ fontFamily: CHART_FONT_FAMILY }}
                >
                  {letter}
                </p>
                <p
                  className="relative mt-1 text-xs font-bold uppercase tracking-[0.18em] text-slate-900/85"
                  style={{ fontFamily: CHART_FONT_FAMILY }}
                >
                  {column.label}
                </p>
                </button>
              </InfographicItemTooltip>

              <ul className="space-y-2.5">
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
                        className="w-full rounded-xl border border-slate-200/80 border-s-[4px] bg-white px-3.5 py-3 text-start shadow-[0_8px_24px_-18px_rgba(15,23,42,0.4)] outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 dark:border-slate-700/70 dark:bg-slate-950"
                        style={{ borderInlineStartColor: color }}
                      >
                        <p
                          className="text-sm font-semibold text-slate-900 dark:text-slate-50"
                          style={{ fontFamily: CHART_FONT_FAMILY }}
                        >
                          {child.label}
                        </p>
                      </button>
                    </InfographicItemTooltip>
                  </li>
                ))}
              </ul>

              {footer ? (
                <p
                  className="mt-3 text-center text-[11px] leading-snug text-slate-500 dark:text-slate-400 @sm:text-xs"
                  style={{ fontFamily: CHART_FONT_FAMILY }}
                >
                  {footer}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
      </TooltipProvider>
    </figure>
  );
}
