'use client';

import React, { useId } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { INFOGRAPHIC_STEP_PALETTE, infographicStepColor } from '../../shared/palette';
import type { InfographicCompareChild } from '../../shared/types';
import type { InfographicCompareHierarchyLeftRightCircleNodePillBadgeProps } from '../types';

function SideColumn({
  items,
  color,
  align,
}: {
  items: InfographicCompareChild[];
  color: string;
  align: 'start' | 'end';
}) {
  return (
    <ul
      className={cn(
        'flex min-w-0 flex-1 flex-col gap-4',
        align === 'end' ? 'items-end' : 'items-start',
      )}
    >
      {items.slice(0, 4).map((item, index) => (
        <li
          key={`${item.label}-${index}`}
          className={cn(
            'flex w-full max-w-[15rem] flex-col gap-1.5',
            align === 'end' ? 'items-end text-end' : 'items-start text-start',
          )}
        >
          <InfographicItemTooltip
            label={item.label}
            desc={item.desc}
            index={index}
            className="inline-flex max-w-full"
          >
            <button
              type="button"
              className="inline-flex rounded-full border-2 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 dark:bg-slate-950 dark:text-slate-100"
              style={{ borderColor: color, fontFamily: CHART_FONT_FAMILY }}
            >
              {item.label}
            </button>
          </InfographicItemTooltip>
          <span
            className="h-px w-14 @md:w-20"
            style={{
              background: `linear-gradient(${align === 'end' ? '270deg' : '90deg'}, ${color}, transparent)`,
            }}
          />
          {item.desc ? (
            <p
              className="text-[11px] leading-snug text-slate-500 dark:text-slate-400"
              style={{ fontFamily: CHART_FONT_FAMILY }}
            >
              {item.desc}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function VennHub({
  leftLabel,
  rightLabel,
  leftColor,
  rightColor,
}: {
  leftLabel: string;
  rightLabel: string;
  leftColor: string;
  rightColor: string;
}) {
  const uid = useId().replace(/:/g, '');
  const leftFill = `${uid}-left`;
  const rightFill = `${uid}-right`;

  // Labels sit in outer crescents — never in the overlap
  return (
    <div className="relative mx-auto aspect-[1.35/1] w-full max-w-[18rem] shrink-0 @md:max-w-[20rem]">
      <svg viewBox="0 0 360 260" className="h-auto w-full" role="img" aria-hidden>
        <defs>
          <radialGradient id={leftFill} cx="34%" cy="32%" r="72%">
            <stop offset="0%" stopColor={leftColor} stopOpacity="0.88" />
            <stop offset="100%" stopColor={leftColor} stopOpacity="0.72" />
          </radialGradient>
          <radialGradient id={rightFill} cx="66%" cy="32%" r="72%">
            <stop offset="0%" stopColor={rightColor} stopOpacity="0.88" />
            <stop offset="100%" stopColor={rightColor} stopOpacity="0.72" />
          </radialGradient>
        </defs>

        {/* Soft wash behind solid faces — keeps overlap readable, not muddy */}
        <circle cx="128" cy="130" r="102" fill={leftColor} opacity={0.1} />
        <circle cx="232" cy="130" r="102" fill={rightColor} opacity={0.1} />

        {/* Soft faces with mild overlap; labels stay in outer crescents */}
        <circle
          cx="128"
          cy="130"
          r="96"
          fill={`url(#${leftFill})`}
          stroke={leftColor}
          strokeOpacity={0.45}
          strokeWidth={2}
        />
        <circle
          cx="232"
          cy="130"
          r="96"
          fill={`url(#${rightFill})`}
          stroke={rightColor}
          strokeOpacity={0.45}
          strokeWidth={2}
        />

        {/* Inner rings */}
        <circle cx="128" cy="130" r="82" fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.25} />
        <circle cx="232" cy="130" r="82" fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.25} />

        <foreignObject x="42" y="96" width="110" height="70">
          <div className="h-full w-full">
            <InfographicItemTooltip label={leftLabel} className="block h-full w-full">
              <button
                type="button"
                className="flex h-full w-full items-center justify-center px-1 text-center text-[13px] font-bold leading-snug text-slate-900 drop-shadow-[0_1px_0_rgba(255,255,255,0.55)] outline-none focus-visible:ring-2 focus-visible:ring-slate-400/50 dark:text-white"
                style={{ fontFamily: CHART_FONT_FAMILY }}
              >
                {leftLabel}
              </button>
            </InfographicItemTooltip>
          </div>
        </foreignObject>
        <foreignObject x="208" y="96" width="110" height="70">
          <div className="h-full w-full">
            <InfographicItemTooltip label={rightLabel} className="block h-full w-full">
              <button
                type="button"
                className="flex h-full w-full items-center justify-center px-1 text-center text-[13px] font-bold leading-snug text-slate-900 drop-shadow-[0_1px_0_rgba(255,255,255,0.55)] outline-none focus-visible:ring-2 focus-visible:ring-slate-400/50 dark:text-white"
                style={{ fontFamily: CHART_FONT_FAMILY }}
              >
                {rightLabel}
              </button>
            </InfographicItemTooltip>
          </div>
        </foreignObject>
      </svg>
    </div>
  );
}

export function InfographicCompareHierarchyLeftRightCircleNodePillBadge({
  config,
  className,
}: InfographicCompareHierarchyLeftRightCircleNodePillBadgeProps) {
  // Sample / AntV order is Product (left) then Competitor (right)
  const left = config.compares[0];
  const right = config.compares[1] ?? config.compares[0];
  const leftColor = left?.color?.trim() || INFOGRAPHIC_STEP_PALETTE[0]!;
  const rightColor = right?.color?.trim() || INFOGRAPHIC_STEP_PALETTE[3] || infographicStepColor(3);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      {/* Wide: left pills | Venn | right pills — keyed to container, not viewport */}
      <div className="mx-auto hidden max-w-5xl grid-cols-[minmax(0,1fr)_minmax(12rem,18rem)_minmax(0,1fr)] items-start gap-5 @lg:grid @lg:items-center">
        <SideColumn items={left?.children ?? []} color={leftColor} align="end" />
        <VennHub
          leftLabel={left?.label || ''}
          rightLabel={right?.label || ''}
          leftColor={leftColor}
          rightColor={rightColor}
        />
        <SideColumn items={right?.children ?? []} color={rightColor} align="start" />
      </div>

      {/* Narrow / medium: stack Venn then two columns */}
      <div className="mx-auto flex max-w-5xl flex-col gap-6 @lg:hidden">
        <VennHub
          leftLabel={left?.label || ''}
          rightLabel={right?.label || ''}
          leftColor={leftColor}
          rightColor={rightColor}
        />
        <div className="grid grid-cols-1 gap-6 @sm:grid-cols-2">
          <div
            className="rounded-2xl border p-4"
            style={{
              borderColor: `${leftColor}55`,
              backgroundColor: infographicSolidWash(leftColor, 0.9),
            }}
          >
            <p
              className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-50"
              style={{ fontFamily: CHART_FONT_FAMILY }}
            >
              {left?.label}
            </p>
            <SideColumn items={left?.children ?? []} color={leftColor} align="start" />
          </div>
          <div
            className="rounded-2xl border p-4"
            style={{
              borderColor: `${rightColor}55`,
              backgroundColor: infographicSolidWash(rightColor, 0.9),
            }}
          >
            <p
              className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-50"
              style={{ fontFamily: CHART_FONT_FAMILY }}
            >
              {right?.label}
            </p>
            <SideColumn items={right?.children ?? []} color={rightColor} align="start" />
          </div>
        </div>
      </div>
      </TooltipProvider>
    </figure>
  );
}
