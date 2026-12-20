'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React, { useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicChartPieDonutCompactCardProps } from '../types';

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function donutSlicePath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startAngle: number,
  endAngle: number,
): string {
  const large = endAngle - startAngle > 180 ? 1 : 0;
  const o1 = polar(cx, cy, rOuter, startAngle);
  const o2 = polar(cx, cy, rOuter, endAngle);
  const i1 = polar(cx, cy, rInner, endAngle);
  const i2 = polar(cx, cy, rInner, startAngle);
  return [
    `M ${o1.x} ${o1.y}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${o2.x} ${o2.y}`,
    `L ${i1.x} ${i1.y}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${i2.x} ${i2.y}`,
    'Z',
  ].join(' ');
}

function CardRow({
  label,
  value,
  desc,
  color,
  side,
  index,
}: {
  label: string;
  value: number;
  desc?: string;
  color: string;
  side: 'left' | 'right';
  index: number;
}) {
  return (
    <div className={cn('min-w-0', side === 'left' ? 'text-end' : 'text-start')}>
      <InfographicItemTooltip
        label={label}
        desc={desc}
        value={value}
        index={index}
        className="block w-full"
      >
        <button
          type="button"
          className={cn(
            'relative w-full overflow-hidden rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 text-start shadow-[0_10px_30px_-18px_rgba(15,23,42,0.35)] outline-none',
            'focus-visible:ring-2 focus-visible:ring-slate-400/60 dark:border-slate-700/70 dark:bg-slate-900',
            side === 'left' ? 'border-e-[5px]' : 'border-s-[5px]',
          )}
          style={
            side === 'left'
              ? { borderInlineEndColor: color }
              : { borderInlineStartColor: color }
          }
        >
          <div className="relative z-[1] flex items-baseline justify-between gap-3">
            <span
              className="text-sm font-bold text-slate-900 dark:text-slate-50"
              style={{ fontFamily: CHART_FONT_FAMILY }}
            >
              {label}
            </span>
            <span
              className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-50"
              style={{ fontFamily: CHART_FONT_FAMILY }}
            >
              {value}
            </span>
          </div>
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-2 -end-1 text-5xl font-black leading-none text-slate-100 dark:text-slate-800/80"
            style={{ fontFamily: CHART_FONT_FAMILY }}
          >
            {label.slice(0, 2)}
          </span>
        </button>
      </InfographicItemTooltip>
      {desc ? (
        <p
          className={cn(
            'mt-1.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400 @sm:text-xs',
            side === 'left' ? 'ps-2' : 'pe-2',
          )}
          style={{ fontFamily: CHART_FONT_FAMILY }}
        >
          {desc}
        </p>
      ) : null}
    </div>
  );
}

export function InfographicChartPieDonutCompactCard({
  config,
  className,
}: InfographicChartPieDonutCompactCardProps) {
  const { values } = config;
  const total = useMemo(
    () => values.reduce((sum, row) => sum + Math.max(0, row.value), 0) || 1,
    [values],
  );

  const slices = useMemo(() => {
    // Largest-first matches AntV donut card placement (top-left = peak value).
    const ordered = values
      .map((row, sourceIndex) => ({ row, sourceIndex }))
      .sort((a, b) => b.row.value - a.row.value);

    let angle = 0;
    return ordered.map(({ row, sourceIndex }, index) => {
      const portion = (Math.max(0, row.value) / total) * 360;
      const start = angle;
      const end = angle + Math.max(portion, 0.01);
      angle = end;
      const mid = (start + end) / 2;
      const color = infographicStepColor(sourceIndex, row.color);
      const pct = (Math.max(0, row.value) / total) * 100;
      return { row, start, end, mid, color, pct, index };
    });
  }, [values, total]);

  const cx = 120;
  const cy = 120;
  const rOuter = 88;
  const rInner = 52;
  const labelR = (rOuter + rInner) / 2;

  const leftCards = slices.filter((_, i) => i % 2 === 0);
  const rightCards = slices.filter((_, i) => i % 2 === 1);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      {/* Desktop: cards flanking donut */}
      <div className="hidden items-center gap-3 @lg:grid @lg:grid-cols-[1fr_auto_1fr]">
        <div className="flex flex-col gap-5">
          {leftCards.map((slice) => (
            <CardRow
              key={`L-${slice.row.label}-${slice.index}`}
              label={slice.row.label}
              value={slice.row.value}
              desc={slice.row.desc}
              color={slice.color}
              side="left"
              index={slice.index}
            />
          ))}
        </div>

        <div className="relative mx-auto">
          <svg width={240} height={240} viewBox="0 0 240 240" className="overflow-visible">
            {slices.map((slice) => {
              const labelPos = polar(cx, cy, labelR, slice.mid);
              return (
                <g key={`slice-${slice.index}`}>
                  <path
                    d={donutSlicePath(cx, cy, rOuter, rInner, slice.start, slice.end)}
                    fill={slice.color}
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-slate-900"
                    style={{
                      fontFamily: CHART_FONT_FAMILY,
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {slice.pct.toFixed(1)}%
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="flex flex-col gap-5">
          {rightCards.map((slice) => (
            <CardRow
              key={`R-${slice.row.label}-${slice.index}`}
              label={slice.row.label}
              value={slice.row.value}
              desc={slice.row.desc}
              color={slice.color}
              side="right"
              index={slice.index}
            />
          ))}
        </div>
      </div>

      {/* Mobile / tablet: donut then cards */}
      <div className="@lg:hidden">
        <div className="mx-auto mb-5 w-[220px] @sm:w-[240px]">
          <svg viewBox="0 0 240 240" className="h-auto w-full overflow-visible">
            {slices.map((slice) => {
              const labelPos = polar(cx, cy, labelR, slice.mid);
              return (
                <g key={`m-slice-${slice.index}`}>
                  <path
                    d={donutSlicePath(cx, cy, rOuter, rInner, slice.start, slice.end)}
                    fill={slice.color}
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-slate-900"
                    style={{
                      fontFamily: CHART_FONT_FAMILY,
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {slice.pct.toFixed(1)}%
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="grid gap-4 @sm:grid-cols-2">
          {slices.map((slice) => (
            <CardRow
              key={`stack-${slice.row.label}-${slice.index}`}
              label={slice.row.label}
              value={slice.row.value}
              desc={slice.row.desc}
              color={slice.color}
              side="right"
              index={slice.index}
            />
          ))}
        </div>
      </div>
      </TooltipProvider>
    </figure>
  );
}
