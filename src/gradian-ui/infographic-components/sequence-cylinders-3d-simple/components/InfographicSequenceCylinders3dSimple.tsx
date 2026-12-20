'use client';

import React, { useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { INFOGRAPHIC_STEP_NUMBER_COLOR, infographicStepColor } from '../../shared/palette';
import type { InfographicSequenceCylinders3dSimpleProps } from '../types';

function hexAlpha(hex: string, a: number): string {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  if (full.length !== 6) return `rgba(148,163,184,${a})`;
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return `rgba(148,163,184,${a})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function CylinderGlyph({
  color,
  index,
  heightPx,
}: {
  color: string;
  index: number;
  heightPx: number;
}) {
  const h = Math.max(56, Math.min(heightPx, 140));
  const w = 56;
  const rx = 22;
  const ry = 9;
  const bodyH = h - ry * 2;
  const topY = ry;
  const bottomY = ry + bodyH;

  return (
    <svg
      width={w}
      height={h + 4}
      viewBox={`0 0 ${w} ${h + 4}`}
      className="shrink-0"
      aria-hidden
    >
      <ellipse
        cx={w / 2}
        cy={bottomY}
        rx={rx}
        ry={ry}
        fill={hexAlpha(color, 0.4)}
      />
      <rect
        x={(w - rx * 2) / 2}
        y={topY}
        width={rx * 2}
        height={bodyH}
        fill={hexAlpha(color, 0.32)}
        stroke={hexAlpha(color, 0.5)}
        strokeWidth={1}
      />
      <ellipse
        cx={w / 2}
        cy={topY}
        rx={rx}
        ry={ry}
        fill={hexAlpha(color, 0.55)}
        stroke={color}
        strokeWidth={1.5}
      />
      <text
        x={w / 2}
        y={topY + 1}
        textAnchor="middle"
        dominantBaseline="middle"
        fill={INFOGRAPHIC_STEP_NUMBER_COLOR}
        style={{
          fontFamily: CHART_FONT_FAMILY,
          fontSize: 18,
          fontWeight: 800,
          fontStyle: 'italic',
        }}
      >
        {index + 1}
      </text>
    </svg>
  );
}

export function InfographicSequenceCylinders3dSimple({
  config,
  className,
}: InfographicSequenceCylinders3dSimpleProps) {
  const items = config.sequences.slice(0, 8);

  const layout = useMemo(() => {
    const values = items.map((item, index) => {
      const raw = item.value;
      if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
      return index + 1;
    });
    const max = Math.max(...values, 1);
    return items.map((item, index) => {
      const value = values[index]!;
      const t = value / max;
      return {
        item,
        index,
        color: infographicStepColor(index, item.color),
        heightPx: 64 + t * 72,
      };
    });
  }, [items]);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <ul className="mx-auto grid max-w-5xl grid-cols-1 gap-3 @sm:grid-cols-2 @lg:grid-cols-3">
        {layout.map((entry) => (
          <li key={`${entry.item.label}-${entry.index}`}>
          <InfographicItemTooltip
            label={entry.item.label}
            desc={entry.item.desc}
            value={entry.item.value}
            index={entry.index}
            className="block w-full"
          >
          <button
            type="button"
            className="flex min-w-0 w-full items-end gap-3 rounded-2xl border px-3 py-3 text-start shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
            style={{
              borderColor: `${entry.color}40`,
              backgroundColor: infographicSolidWash(entry.color, 0.92),
            }}
            aria-label={entry.item.desc ? `${entry.item.label}. ${entry.item.desc}` : entry.item.label}
          >
            <CylinderGlyph
              color={entry.color}
              index={entry.index}
              heightPx={entry.heightPx}
            />
            <div className="min-w-0 flex-1 pb-1">
              <p
                className="text-sm font-bold leading-snug text-slate-900 dark:text-slate-50"
                style={{ fontFamily: CHART_FONT_FAMILY }}
              >
                {entry.item.label}
              </p>
              <div
                className="mt-1.5 h-1 w-10 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.item.desc ? (
                <p
                  className="mt-1.5 text-[11px] leading-snug text-slate-600 dark:text-slate-400"
                  style={{ fontFamily: CHART_FONT_FAMILY }}
                >
                  {entry.item.desc}
                </p>
              ) : null}
            </div>
          </button>
          </InfographicItemTooltip>
          </li>
        ))}
      </ul>
      </TooltipProvider>
    </figure>
  );
}
