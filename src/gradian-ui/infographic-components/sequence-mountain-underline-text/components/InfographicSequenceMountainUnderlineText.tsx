'use client';

import React, { useId, useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { formatInfographicStepNumber } from '../../shared/parse-infographic-component-syntax.util';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicSequenceMountainUnderlineTextProps } from '../types';

function PeakGlyph({
  color,
  heightRatio,
  gradientId,
}: {
  color: string;
  heightRatio: number;
  gradientId: string;
}) {
  const h = 48 + heightRatio * 40;
  const w = 72;
  const baseY = h - 2;
  const peakY = 6;
  const d = `M 4 ${baseY} L ${w / 2} ${peakY} L ${w - 4} ${baseY} Z`;

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="mx-auto shrink-0 overflow-visible"
      aria-hidden
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.95} />
          <stop offset="100%" stopColor={color} stopOpacity={0.55} />
        </linearGradient>
      </defs>
      <path
        d={d}
        fill={`url(#${gradientId})`}
        stroke="#fff"
        strokeWidth={1.5}
      />
      {/* soft snow cap */}
      <path
        d={`M ${w / 2 - 10} ${peakY + 14} L ${w / 2} ${peakY} L ${w / 2 + 10} ${peakY + 14} Z`}
        fill="#fff"
        opacity={0.55}
      />
      <rect x={2} y={baseY} width={w - 4} height={3} rx={1.5} fill={infographicSolidWash(color, 0.5)} />
    </svg>
  );
}

export function InfographicSequenceMountainUnderlineText({
  config,
  className,
}: InfographicSequenceMountainUnderlineTextProps) {
  const items = config.sequences;
  const uid = useId().replace(/:/g, '');

  const peaks = useMemo(() => {
    const n = Math.max(items.length, 1);
    const values = items.map((item, i) => {
      if (typeof item.value === 'number' && Number.isFinite(item.value)) return item.value;
      return n - i;
    });
    const max = Math.max(...values, 1);
    return items.map((item, index) => {
      const value = values[index]!;
      return {
        item,
        index,
        color: infographicStepColor(index, item.color),
        heightRatio: value / max,
      };
    });
  }, [items]);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <ol className="mx-auto grid max-w-5xl grid-cols-1 gap-3 @sm:grid-cols-2 @lg:grid-cols-3">
        {peaks.map((p) => (
          <li key={`${p.item.label}-${p.index}`} className="min-w-0">
          <InfographicItemTooltip
            label={p.item.label}
            desc={p.item.desc}
            value={p.item.value}
            index={p.index}
            className="block w-full"
          >
          <button
            type="button"
            className="flex min-h-full min-w-0 w-full flex-col rounded-2xl border px-4 py-4 text-center shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
            style={{
              borderColor: `${p.color}40`,
              backgroundColor: infographicSolidWash(p.color, 0.93),
            }}
            aria-label={p.item.desc ? `${p.item.label}. ${p.item.desc}` : p.item.label}
          >
            <PeakGlyph
              color={p.color}
              heightRatio={p.heightRatio}
              gradientId={`${uid}-mtn-${p.index}`}
            />

            <span
              className="mx-auto mt-3 inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-2 text-[11px] font-black text-white"
              style={{ backgroundColor: p.color, fontFamily: CHART_FONT_FAMILY }}
            >
              {formatInfographicStepNumber(p.index)}
            </span>

            <p
              className="mt-2 text-sm font-bold leading-snug text-slate-900 dark:text-slate-50"
              style={{ fontFamily: CHART_FONT_FAMILY }}
            >
              {p.item.label}
            </p>
            <div
              className="mx-auto mt-2 h-1 w-12 rounded-full"
              style={{ backgroundColor: p.color }}
            />
            {p.item.desc ? (
              <p
                className="mt-2 text-[11px] leading-snug text-slate-600 dark:text-slate-400"
                style={{ fontFamily: CHART_FONT_FAMILY }}
              >
                {p.item.desc}
              </p>
            ) : null}
          </button>
          </InfographicItemTooltip>
          </li>
        ))}
      </ol>
      </TooltipProvider>
    </figure>
  );
}
