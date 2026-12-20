'use client';

import React, { useId, useMemo } from 'react';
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
import type { InfographicSequencePyramidSimpleProps } from '../types';

/**
 * Continuous pyramid taper: near-point tip at the top → full width at the base.
 * Insets are clamped so the peak never collapses to a zero-area path.
 */
function pyramidInsets(index: number, n: number): { top: number; bottom: number } {
  const tipInset = 46;
  const top = tipInset * (1 - index / Math.max(n, 1));
  const bottom = tipInset * (1 - (index + 1) / Math.max(n, 1));
  return {
    top: Math.min(Math.max(top, 0), 46),
    bottom: Math.min(Math.max(bottom, 0), 46),
  };
}

function TrapezoidBand({
  color,
  topInset,
  bottomInset,
  icon,
  bandKey,
}: {
  color: string;
  topInset: number;
  bottomInset: number;
  icon?: string;
  bandKey: string | number;
}) {
  const reactId = useId().replace(/:/g, '');
  const gradId = `pyr-${reactId}-${bandKey}`;
  const d = `M ${topInset} 0 L ${100 - topInset} 0 L ${100 - bottomInset} 100 L ${bottomInset} 100 Z`;

  return (
    <div className="relative h-14 w-full @md:h-[4.25rem]">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
        aria-hidden
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.92} />
            <stop offset="100%" stopColor={color} stopOpacity={1} />
          </linearGradient>
        </defs>
        {/* Solid fill first — survives broken gradient url() / invalid paint servers. */}
        <path d={d} fill={color} />
        <path d={d} fill={`url(#${gradId})`} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <InfographicIcon
          icon={icon}
          className="h-5 w-5 drop-shadow-sm @md:h-6 @md:w-6"
          style={{ color: '#fff' }}
        />
      </div>
    </div>
  );
}

export function InfographicSequencePyramidSimple({
  config,
  className,
}: InfographicSequencePyramidSimpleProps) {
  const items = config.sequences;
  const n = Math.max(items.length, 1);

  const rows = useMemo(
    () =>
      items.map((item, index) => {
        const insets = pyramidInsets(index, n);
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
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-stretch gap-4 @md:grid-cols-[minmax(0,1.35fr)_minmax(12rem,38%)] @md:gap-5">
          {/* Text cards — keep vertical gap for readability */}
          <ol className="order-2 flex flex-col gap-2.5 @md:order-1 @md:gap-3">
            {rows.map((row) => (
              <li key={`${row.item.label}-${row.index}`} className="min-h-0 flex-1">
                <InfographicItemTooltip
                  label={row.item.label}
                  desc={row.item.desc}
                  value={row.item.value}
                  index={row.index}
                  className="flex h-full"
                >
                  <button
                    type="button"
                    className="flex h-full w-full flex-col justify-center rounded-2xl border px-4 py-3.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 @md:px-5 @md:text-end"
                    style={{
                      borderColor: `${row.color}40`,
                      backgroundColor: infographicSolidWash(row.color, 0.9),
                    }}
                    aria-label={
                      row.item.desc
                        ? `${row.item.label}. ${row.item.desc}`
                        : row.item.label
                    }
                  >
                    <div className={cn('mb-1.5 flex items-center gap-2 @md:justify-end')}>
                      <span
                        className="inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-[10px] font-black text-white"
                        style={{
                          backgroundColor: row.color,
                          fontFamily: CHART_FONT_FAMILY,
                        }}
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
              </li>
            ))}
          </ol>

          {/* Continuous pyramid — no gaps so the tip stays attached */}
          <div
            className="order-1 flex flex-col justify-center gap-0 @md:order-2"
            aria-hidden
          >
            {rows.map((row) => (
              <TrapezoidBand
                key={`band-${row.item.label}-${row.index}`}
                bandKey={row.index}
                color={row.color}
                topInset={row.top}
                bottomInset={row.bottom}
                icon={row.item.icon}
              />
            ))}
          </div>
        </div>
      </TooltipProvider>
    </figure>
  );
}
