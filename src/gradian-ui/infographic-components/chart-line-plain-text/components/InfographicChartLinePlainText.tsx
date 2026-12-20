'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React, { useId, useMemo } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { niceInfographicTicks } from '../../shared/nice-ticks';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicChartLinePlainTextProps } from '../types';

const PAD = { top: 28, right: 16, bottom: 36, left: 36 };

export function InfographicChartLinePlainText({
  config,
  className,
}: InfographicChartLinePlainTextProps) {
  const { values } = config;
  const gradId = useId().replace(/:/g, '');
  const areaId = `${gradId}-area`;

  const maxValue = useMemo(
    () => Math.max(...values.map((v) => v.value), 0),
    [values],
  );
  const ticks = useMemo(() => niceInfographicTicks(maxValue, 6), [maxValue]);
  const axisMax = ticks[ticks.length - 1] || 1;

  const width = 640;
  const height = 280;
  const plotW = width - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;

  const points = values.map((row, index) => {
    const x =
      values.length === 1
        ? PAD.left + plotW / 2
        : PAD.left + (index / (values.length - 1)) * plotW;
    const y = PAD.top + plotH - (row.value / axisMax) * plotH;
    const color = infographicStepColor(index, row.color);
    return { x, y, color, row };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? [
          `M ${points[0]!.x.toFixed(1)} ${(PAD.top + plotH).toFixed(1)}`,
          ...points.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`),
          `L ${points[points.length - 1]!.x.toFixed(1)} ${(PAD.top + plotH).toFixed(1)}`,
          'Z',
        ].join(' ')
      : '';

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <div className="w-full min-w-0 overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full"
          role="img"
          aria-label={config.title || 'Line chart'}
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
              {points.map((p, i) => (
                <stop
                  key={i}
                  offset={`${values.length <= 1 ? 0 : (i / (values.length - 1)) * 100}%`}
                  stopColor={p.color}
                />
              ))}
            </linearGradient>
            <linearGradient id={areaId} x1="0%" y1="0%" x2="100%" y2="0%">
              {points.map((p, i) => (
                <stop
                  key={i}
                  offset={`${values.length <= 1 ? 0 : (i / (values.length - 1)) * 100}%`}
                  stopColor={p.color}
                  stopOpacity={0.22}
                />
              ))}
            </linearGradient>
          </defs>

          {ticks.map((tick) => {
            const y = PAD.top + plotH - (tick / axisMax) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  x2={PAD.left + plotW}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-700"
                  strokeWidth={1}
                />
                <text
                  x={PAD.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500"
                  style={{ fontFamily: CHART_FONT_FAMILY, fontSize: 11 }}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {areaPath ? <path d={areaPath} fill={`url(#${areaId})`} /> : null}
          {linePath ? (
            <path
              d={linePath}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {points.map((p, i) => (
            <g key={`${p.row.label}-${i}`}>
              <text
                x={p.x}
                y={p.y - 12}
                textAnchor="middle"
                className="fill-slate-900 dark:fill-slate-50"
                style={{
                  fontFamily: CHART_FONT_FAMILY,
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {p.row.value}
              </text>
              <circle
                cx={p.x}
                cy={p.y}
                r={6}
                fill={p.color}
                stroke="#fff"
                strokeWidth={2}
              />
              <text
                x={p.x}
                y={height - 12}
                textAnchor="middle"
                className="fill-slate-600 dark:fill-slate-300"
                style={{
                  fontFamily: CHART_FONT_FAMILY,
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                {p.row.label}
              </text>
              <foreignObject
                x={p.x - 36}
                y={p.y - 28}
                width={72}
                height={height - p.y + 36}
              >
                <div className="h-full w-full">
                  <InfographicItemTooltip
                    label={p.row.label}
                    desc={p.row.desc}
                    value={p.row.value}
                    index={i}
                    className="block h-full w-full"
                  >
                    <button
                      type="button"
                      className="h-full w-full bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
                      aria-label={`${p.row.label}: ${p.row.value}`}
                    />
                  </InfographicItemTooltip>
                </div>
              </foreignObject>
            </g>
          ))}

          {/* Fallback stop colors if empty */}
          {points.length === 0 ? (
            <text
              x={width / 2}
              y={height / 2}
              textAnchor="middle"
              className="fill-slate-400"
              style={{ fontFamily: CHART_FONT_FAMILY }}
            >
              No data
            </text>
          ) : null}
        </svg>
      </div>
      </TooltipProvider>

    </figure>
  );
}
