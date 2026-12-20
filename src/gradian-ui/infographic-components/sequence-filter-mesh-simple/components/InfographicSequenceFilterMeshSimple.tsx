'use client';

import React, { useMemo } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import { INFOGRAPHIC_STEP_PALETTE, infographicStepColor } from '../../shared/palette';
import type { InfographicSequenceItem } from '../../shared/types';
import type { InfographicSequenceFilterMeshSimpleProps } from '../types';

const VIEW_W = 880;
const VIEW_H = 240;

function Mesh({ x, y, color }: { x: number; y: number; color: string }) {
  const w = 42;
  const h = 78;
  const skew = 14;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <path
        d={`M ${skew} 0 L ${w + skew} 0 L ${w} ${h} L 0 ${h} Z`}
        fill="none"
        stroke={color}
        strokeWidth={1.25}
        opacity={0.85}
      />
      {Array.from({ length: 5 }).map((_, i) => {
        const t = (i + 1) / 6;
        const x1 = skew + w * t;
        const x2 = w * t;
        return (
          <line
            key={`v-${i}`}
            x1={x1}
            y1={0}
            x2={x2}
            y2={h}
            stroke={color}
            strokeWidth={0.9}
            opacity={0.55}
          />
        );
      })}
      {Array.from({ length: 6 }).map((_, i) => {
        const t = (i + 1) / 7;
        const yPos = h * t;
        const xLeft = skew * (1 - t);
        const xRight = w + skew * (1 - t);
        return (
          <line
            key={`h-${i}`}
            x1={xLeft}
            y1={yPos}
            x2={xRight}
            y2={yPos}
            stroke={color}
            strokeWidth={0.9}
            opacity={0.45}
          />
        );
      })}
    </g>
  );
}

function StageTooltipBody({
  item,
  index,
}: {
  item: InfographicSequenceItem;
  index: number;
}) {
  return (
    <div className="flex min-w-[10rem] max-w-xs flex-col gap-1" style={{ fontFamily: CHART_FONT_FAMILY }}>
      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
        {String(index + 1).padStart(2, '0')}
        {item.time ? ` · ${item.time}` : ''}
      </span>
      <span className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-50">
        {item.label}
      </span>
      {typeof item.value === 'number' ? (
        <span className="text-base font-semibold tabular-nums tracking-tight text-slate-900 dark:text-slate-50">
          {item.value}
        </span>
      ) : null}
      {item.desc ? (
        <span className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          {item.desc}
        </span>
      ) : null}
    </div>
  );
}

function StageTooltip({
  item,
  index,
  children,
  side = 'top',
}: {
  item: InfographicSequenceItem;
  index: number;
  children: React.ReactNode;
  side?: 'top' | 'bottom';
}) {
  return (
    <Tooltip delayDuration={160}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} sideOffset={8} className="px-3 py-2.5">
        <StageTooltipBody item={item} index={index} />
      </TooltipContent>
    </Tooltip>
  );
}

export function InfographicSequenceFilterMeshSimple({
  config,
  className,
}: InfographicSequenceFilterMeshSimpleProps) {
  const items = config.sequences;
  const meshes = useMemo(() => {
    const count = Math.max(items.length, 1);
    return items.map((item, index) => {
      const x = 70 + (index / Math.max(count - 1, 1)) * (VIEW_W - 180);
      return { item, index, x, color: infographicStepColor(index, item.color) };
    });
  }, [items]);

  const dots = useMemo(() => {
    const out: Array<{ x: number; y: number; color: string }> = [];
    meshes.forEach((m, stage) => {
      const density = Math.max(2, 14 - stage * 2);
      for (let i = 0; i < density; i++) {
        const seed = (stage + 1) * 17 + i * 13;
        const ox = ((seed * 37) % 70) - 20;
        const oy = 40 + ((seed * 53) % 90);
        out.push({
          x: m.x + ox,
          y: oy,
          color: INFOGRAPHIC_STEP_PALETTE[i % INFOGRAPHIC_STEP_PALETTE.length]!,
        });
      }
    });
    return out;
  }, [meshes]);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
        <div className="hidden @sm:block">
          <div className="relative mx-auto w-full max-w-4xl overflow-x-auto">
            <svg
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              className="mx-auto h-auto w-full"
              aria-hidden
            >
              <path
                d={`M 40 30 L ${VIEW_W - 70} 30 L ${VIEW_W - 20} 110 L ${VIEW_W - 70} 190 L 40 190 Z`}
                fill="#FEF9C3"
                opacity={0.55}
              />
              {dots.map((d, i) => (
                <rect
                  key={i}
                  x={d.x}
                  y={d.y}
                  width={7}
                  height={7}
                  rx={1.5}
                  fill={d.color}
                  transform={`rotate(45 ${d.x + 3.5} ${d.y + 3.5})`}
                  opacity={0.85}
                />
              ))}
              {meshes.map((m) => (
                <g key={m.index}>
                  <text
                    x={m.x + 28}
                    y={24}
                    textAnchor="middle"
                    className="fill-slate-700"
                    style={{
                      fontFamily: CHART_FONT_FAMILY,
                      fontSize: 13,
                      fontWeight: 700,
                    }}
                  >
                    {String(m.index + 1).padStart(2, '0')}
                  </text>
                  <Mesh x={m.x} y={48} color="#94A3B8" />
                </g>
              ))}
            </svg>

            {/* HTML hotspots over each mesh stage for modern tooltips */}
            {meshes.map((m) => (
              <StageTooltip key={`hotspot-${m.index}`} item={m.item} index={m.index}>
                <button
                  type="button"
                  aria-label={m.item.label}
                  className={cn(
                    'absolute -translate-x-1/2 rounded-lg outline-none transition',
                    'hover:bg-slate-900/5 focus-visible:ring-2 focus-visible:ring-slate-400/50',
                    'dark:hover:bg-white/5',
                  )}
                  style={{
                    left: `${((m.x + 28) / VIEW_W) * 100}%`,
                    top: `${(18 / VIEW_H) * 100}%`,
                    width: `${(56 / VIEW_W) * 100}%`,
                    height: `${(120 / VIEW_H) * 100}%`,
                  }}
                />
              </StageTooltip>
            ))}
          </div>

          <div className="mx-auto mt-2 grid max-w-4xl grid-cols-2 gap-3 @sm:grid-cols-3 @lg:grid-cols-6">
            {items.map((item, index) => (
              <StageTooltip
                key={`${item.label}-${index}`}
                item={item}
                index={index}
                side="bottom"
              >
                <button
                  type="button"
                  className="min-w-0 rounded-xl px-1 py-1.5 text-center outline-none transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-slate-400/40 dark:hover:bg-slate-900/60"
                >
                  <p
                    className="text-sm font-bold text-slate-900 dark:text-slate-50"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {item.label}
                  </p>
                  {typeof item.value === 'number' ? (
                    <p
                      className="mt-0.5 text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300"
                      style={{ fontFamily: CHART_FONT_FAMILY }}
                    >
                      {item.value}
                    </p>
                  ) : null}
                  {item.desc ? (
                    <p
                      className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400"
                      style={{ fontFamily: CHART_FONT_FAMILY }}
                    >
                      {item.desc}
                    </p>
                  ) : null}
                </button>
              </StageTooltip>
            ))}
          </div>
        </div>

        <ol className="space-y-2.5 @sm:hidden">
          {items.map((item, index) => (
            <li key={`${item.label}-${index}-m`}>
              <StageTooltip item={item} index={index} side="bottom">
                <button
                  type="button"
                  className="w-full rounded-xl border border-slate-200/80 px-3 py-2.5 text-start outline-none transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-slate-400/40 dark:border-slate-700/70 dark:hover:bg-slate-900/60"
                >
                  <p
                    className="text-xs font-bold text-slate-400"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {String(index + 1).padStart(2, '0')}
                    {item.time ? ` · ${item.time}` : ''}
                  </p>
                  <p
                    className="text-sm font-semibold text-slate-900 dark:text-slate-50"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {item.label}
                  </p>
                  {typeof item.value === 'number' ? (
                    <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {item.value}
                    </p>
                  ) : null}
                  {item.desc ? (
                    <p className="mt-0.5 text-xs text-slate-500">{item.desc}</p>
                  ) : null}
                </button>
              </StageTooltip>
            </li>
          ))}
        </ol>
      </TooltipProvider>
    </figure>
  );
}
