'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React, { useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicSequenceAscendingStairs3dUnderlineTextProps } from '../types';

export function InfographicSequenceAscendingStairs3dUnderlineText({
  config,
  className,
}: InfographicSequenceAscendingStairs3dUnderlineTextProps) {
  const items = config.sequences;

  const layout = useMemo(() => {
    const n = Math.max(items.length, 1);
    const stepW = 112;
    const stepH = 52;
    // Rise must exceed label FO height so opaque cards do not cascade-overlap.
    const rise = 136;
    const run = 100;
    const labelW = 220;
    const labelH = 108;
    const leftPad = 20;
    const topPad = 28;
    const depth = 14;

    const steps = items.map((item, index) => {
      const color = infographicStepColor(index, item.color);
      // Ascend bottom-left → top-right; index 0 is lowest
      const stepX = leftPad + labelW + 36 + index * run;
      const stepY = topPad + (n - 1 - index) * rise;
      // Keep labels in a fixed left column — no horizontal FO stacking.
      const labelX = leftPad;
      const labelY = stepY + Math.max(0, (stepH + depth - labelH) / 2);
      return { item, index, color, stepX, stepY, labelX, labelY };
    });

    const last = steps[steps.length - 1];
    const width = last ? last.stepX + stepW + depth + 48 : 640;
    const height = topPad + n * rise + 40;

    return { steps, stepW, stepH, depth, labelW, labelH, width, height };
  }, [items]);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <div className="hidden overflow-x-auto @md:block">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="mx-auto h-auto w-full max-w-5xl"
          role="img"
          aria-label={config.title || 'Ascending stairs'}
        >
          {layout.steps.map((s) => {
            const { stepX, stepY, stepW, stepH, depth } = {
              stepX: s.stepX,
              stepY: s.stepY,
              stepW: layout.stepW,
              stepH: layout.stepH,
              depth: layout.depth,
            };
            const face = `M ${stepX} ${stepY + depth}
              L ${stepX + stepW} ${stepY + depth}
              L ${stepX + stepW} ${stepY + depth + stepH}
              L ${stepX} ${stepY + depth + stepH} Z`;
            const side = `M ${stepX + stepW} ${stepY + depth}
              L ${stepX + stepW + depth} ${stepY}
              L ${stepX + stepW + depth} ${stepY + stepH}
              L ${stepX + stepW} ${stepY + depth + stepH} Z`;
            const top = `M ${stepX} ${stepY + depth}
              L ${stepX + depth} ${stepY}
              L ${stepX + stepW + depth} ${stepY}
              L ${stepX + stepW} ${stepY + depth} Z`;

            return (
              <g key={`${s.item.label}-${s.index}`}>
                <line
                  x1={s.labelX + layout.labelW - 4}
                  y1={s.labelY + layout.labelH / 2}
                  x2={stepX - 6}
                  y2={stepY + depth + stepH / 2}
                  stroke={s.color}
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                  opacity={0.55}
                />

                <path d={side} fill={s.color} opacity={0.55} />
                <path d={top} fill={infographicSolidWash(s.color, 0.35)} stroke={s.color} strokeWidth={0.75} />
                <path d={face} fill={s.color} />
                <text
                  x={stepX + stepW / 2}
                  y={stepY + depth + stepH / 2 + 7}
                  textAnchor="middle"
                  fill="#fff"
                  fontSize={22}
                  fontWeight={800}
                  fontFamily={CHART_FONT_FAMILY}
                >
                  {s.index + 1}
                </text>

                <foreignObject
                  x={s.labelX}
                  y={s.labelY}
                  width={layout.labelW}
                  height={layout.labelH}
                >
                  <div className="h-full w-full">
                    <InfographicItemTooltip
                      label={s.item.label}
                      desc={s.item.desc}
                      value={s.item.value}
                      index={s.index}
                      className="block h-full w-full"
                    >
                      <button
                        type="button"
                        className="flex h-full w-full flex-col justify-center rounded-xl px-3 py-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
                        style={{ backgroundColor: infographicSolidWash(s.color, 0.88) }}
                        aria-label={s.item.desc ? `${s.item.label}. ${s.item.desc}` : s.item.label}
                      >
                        <p
                          className="text-sm font-bold leading-snug text-slate-900"
                          style={{ fontFamily: CHART_FONT_FAMILY }}
                        >
                          {s.item.label}
                        </p>
                        <div
                          className="mt-1 h-1 w-14 rounded-full"
                          style={{ backgroundColor: s.color }}
                        />
                        {s.item.desc ? (
                          <p
                            className="mt-1 line-clamp-3 text-[11px] leading-snug text-slate-600"
                            style={{ fontFamily: CHART_FONT_FAMILY }}
                          >
                            {s.item.desc}
                          </p>
                        ) : null}
                      </button>
                    </InfographicItemTooltip>
                  </div>
                </foreignObject>
              </g>
            );
          })}
        </svg>
      </div>

      <ol className="space-y-3 @md:hidden">
        {items.map((item, index) => {
          const color = infographicStepColor(index, item.color);
          return (
            <li
              key={`${item.label}-${index}-m`}
              className="flex items-start gap-3"
              style={{ marginInlineStart: `${index * 12}px` }}
            >
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg font-black text-white shadow-md"
                style={{ backgroundColor: color, fontFamily: CHART_FONT_FAMILY }}
              >
                {index + 1}
              </div>
              <InfographicItemTooltip
                label={item.label}
                desc={item.desc}
                value={item.value}
                index={index}
                className="min-w-0 flex-1"
              >
                <button
                  type="button"
                  className="w-full rounded-md text-start outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
                  aria-label={item.desc ? `${item.label}. ${item.desc}` : item.label}
                >
                  <p
                    className="text-sm font-bold text-slate-900 dark:text-slate-50"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {item.label}
                  </p>
                  <div className="mt-1 h-1 w-14 rounded-full" style={{ backgroundColor: color }} />
                  {item.desc ? (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                  ) : null}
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
